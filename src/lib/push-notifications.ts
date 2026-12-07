import { supabase } from "@/integrations/supabase/client";

type PushSubscriptionLike = {
  id?: string | null;
  token?: string | null;
  optedIn?: boolean;
  optIn?: () => Promise<void>;
  addEventListener?: (event: "change", listener: (event?: unknown) => void) => void;
  removeEventListener?: (event: "change", listener: (event?: unknown) => void) => void;
};

type OneSignalLike = {
  login?: (externalId: string) => Promise<void>;
  User?: { PushSubscription?: PushSubscriptionLike };
  Notifications?: {
    permission?: boolean;
    permissionNative?: string;
    requestPermission?: () => Promise<boolean | void>;
  };
};

function readSubscriptionId(OneSignal: OneSignalLike) {
  return OneSignal.User?.PushSubscription?.id || null;
}

function waitForSubscriptionId(OneSignal: OneSignalLike, timeoutMs = 30000) {
  return new Promise<string | null>((resolve) => {
    const subscription = OneSignal.User?.PushSubscription;
    const existing = readSubscriptionId(OneSignal);
    if (existing) {
      resolve(existing);
      return;
    }

    let finished = false;
    let timer = 0;

    const finish = (id: string | null) => {
      if (finished) return;
      finished = true;
      if (timer) window.clearInterval(timer);
      subscription?.removeEventListener?.("change", onChange);
      resolve(id);
    };

    const onChange = () => {
      const id = readSubscriptionId(OneSignal);
      if (id) finish(id);
    };

    subscription?.addEventListener?.("change", onChange);

    const started = Date.now();
    timer = window.setInterval(() => {
      const id = readSubscriptionId(OneSignal);
      if (id) {
        finish(id);
        return;
      }
      if (Date.now() - started >= timeoutMs) finish(null);
    }, 250);
  });
}

function waitForSubscriptionOptIn(OneSignal: OneSignalLike, timeoutMs = 10000) {
  return new Promise<boolean>((resolve) => {
    const subscription = OneSignal.User?.PushSubscription;
    if (subscription?.optedIn === true) {
      resolve(true);
      return;
    }

    let finished = false;
    let timer = 0;
    const finish = (optedIn: boolean) => {
      if (finished) return;
      finished = true;
      if (timer) window.clearInterval(timer);
      subscription?.removeEventListener?.("change", onChange);
      resolve(optedIn);
    };
    const onChange = () => {
      if (subscription?.optedIn === true) finish(true);
    };

    subscription?.addEventListener?.("change", onChange);
    const started = Date.now();
    timer = window.setInterval(() => {
      if (subscription?.optedIn === true) {
        finish(true);
      } else if (Date.now() - started >= timeoutMs) {
        finish(false);
      }
    }, 250);
  });
}

function withOneSignal(run: (oneSignal: OneSignalLike) => void | Promise<void>) {
  if (typeof window === "undefined") return;
  const w = window as any;
  w.OneSignalDeferred = w.OneSignalDeferred || [];
  w.OneSignalDeferred.push(run);
}

export async function refreshDiarioPushRegistration(
  userId: string,
  OneSignal: OneSignalLike,
) {
  // Never prompt or opt in during startup. Only inspect a subscription
  // OneSignal already knows about for this browser.
  const subscription = OneSignal.User?.PushSubscription;
  const subscriptionId = readSubscriptionId(OneSignal);
  if (!subscriptionId) return false;

  if (OneSignal.Notifications?.permission === false || subscription?.optedIn === false) {
    const { error } = await supabase
      .from("push_devices")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("platform", "onesignal_web")
      .eq("push_token", subscriptionId);
    if (error) throw error;
    return false;
  }

  if (OneSignal.Notifications?.permission !== true || subscription?.optedIn !== true) return false;
  await OneSignal.login?.(userId);
  await saveDevice(userId, subscriptionId);
  return true;
}

async function saveDevice(userId: string, subscriptionId: string) {
  const now = new Date().toISOString();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`auth: ${authError.message}`);
  if (!authData.user?.id) throw new Error("auth: no signed-in user");
  if (authData.user.id !== userId) throw new Error("auth: session user mismatch");

  const { error } = await supabase.from("push_devices").upsert({
    user_id: userId,
    platform: "onesignal_web",
    push_token: subscriptionId,
    device_name: navigator.userAgent.includes("iPhone") ? "iPhone" : "Web",
    is_active: true,
    last_seen_at: now,
    updated_at: now,
  }, { onConflict: "user_id,push_token" });

  if (error) {
    throw new Error(`push_devices: ${error.code ?? "unknown"} · ${error.message ?? "unknown"} · ${error.details ?? ""} · ${error.hint ?? ""}`);
  }
}

export async function enableDiarioPush(userId: string) {
  return new Promise<{ enabled: boolean; reason?: string; diagnostic?: string }>((resolve) => {
    withOneSignal(async (OneSignal) => {
      try {
        // On iOS, requesting permission must stay as close as possible to the
        // user's tap. Do it before login/network work can consume user activation.
        if (!OneSignal.Notifications?.permission) {
          await OneSignal.Notifications?.requestPermission?.();
        }
        if (!OneSignal.Notifications?.permission) {
          resolve({ enabled: false, reason: "permission_denied" });
          return;
        }

        await OneSignal.login?.(userId);

        const existingId = readSubscriptionId(OneSignal);
        if (existingId && OneSignal.User?.PushSubscription?.optedIn === true) {
          await saveDevice(userId, existingId);
          resolve({ enabled: true });
          return;
        }

        // A stored subscription ID does not mean the user is still opted in.
        // This path only runs after their explicit tap on the Enable button.
        await OneSignal.User?.PushSubscription?.optIn?.();
        const subscriptionId = await waitForSubscriptionId(OneSignal);
        const optedIn = await waitForSubscriptionOptIn(OneSignal);

        if (!subscriptionId || !optedIn) {
          console.warn("OneSignal permission exists but subscription ID did not arrive.", {
            permission: OneSignal.Notifications?.permission,
            permissionNative: OneSignal.Notifications?.permissionNative,
            optedIn: OneSignal.User?.PushSubscription?.optedIn,
            tokenPresent: Boolean(OneSignal.User?.PushSubscription?.token),
            standalone: window.matchMedia("(display-mode: standalone)").matches,
            origin: window.location.origin,
          });
          const registration = await navigator.serviceWorker?.getRegistration?.("/").catch(() => null);
          const diagnostic = [
            `permission=${String(OneSignal.Notifications?.permission)}`,
            `native=${String(OneSignal.Notifications?.permissionNative ?? "unknown")}`,
            `optedIn=${String(OneSignal.User?.PushSubscription?.optedIn)}`,
            `token=${OneSignal.User?.PushSubscription?.token ? "yes" : "no"}`,
            `worker=${registration?.active ? "active" : registration?.installing ? "installing" : registration?.waiting ? "waiting" : "missing"}`,
            `standalone=${window.matchMedia("(display-mode: standalone)").matches ? "yes" : "no"}`,
            `origin=${window.location.origin}`,
          ].join(" · ");
          resolve({ enabled: false, reason: "subscription_missing", diagnostic });
          return;
        }

        await saveDevice(userId, subscriptionId);
        resolve({ enabled: true });
      } catch (error) {
        console.error("Could not enable Diario notifications:", error);
        const message = error instanceof Error
          ? error.message
          : typeof error === "object" && error
            ? JSON.stringify(error)
            : String(error);
        const registration = await navigator.serviceWorker?.getRegistration?.("/").catch(() => null);
        const diagnostic = [
          `stage=exception`,
          `error=${message || "unknown"}`,
          `permission=${String(OneSignal.Notifications?.permission)}`,
          `native=${String(OneSignal.Notifications?.permissionNative ?? "unknown")}`,
          `subscription=${readSubscriptionId(OneSignal) ? "yes" : "no"}`,
          `token=${OneSignal.User?.PushSubscription?.token ? "yes" : "no"}`,
          `worker=${registration?.active ? "active" : registration?.installing ? "installing" : registration?.waiting ? "waiting" : "missing"}`,
          `standalone=${window.matchMedia("(display-mode: standalone)").matches ? "yes" : "no"}`,
          `origin=${window.location.origin}`,
        ].join(" · ");
        resolve({ enabled: false, reason: "registration_failed", diagnostic });
      }
    });
  });
}

export async function getDiarioPushStatus(userId: string) {
  // Refresh the existing OneSignal subscription before reading the 30-day
  // freshness flag. This is silent: no permission prompt and no opt-in call.
  await new Promise<void>((resolve) => {
    let finished = false;
    const timeout = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      resolve();
    }, 3000);
    withOneSignal(async (OneSignal) => {
      try {
        await refreshDiarioPushRegistration(userId, OneSignal);
      } catch (error) {
        console.warn("Could not refresh the existing push registration:", error);
      } finally {
        if (!finished) {
          finished = true;
          window.clearTimeout(timeout);
          resolve();
        }
      }
    });
  });

  const { data, error } = await supabase
    .from("push_devices")
    .select("id,is_active,last_seen_at")
    .eq("user_id", userId)
    .eq("platform", "onesignal_web")
    .eq("is_active", true)
    .order("last_seen_at", { ascending: false })
    .limit(1);
  if (error) throw error;

  // A stale database row must not permanently disable the user's
  // ability to refresh an iPhone/Web Push subscription.
  const lastSeenAt = data?.[0]?.last_seen_at
    ? Date.parse(data[0].last_seen_at)
    : 0;
  const fresh = lastSeenAt > 0 &&
    Date.now() - lastSeenAt >= 0 &&
    Date.now() - lastSeenAt < 30 * 24 * 60 * 60 * 1000;

  return Boolean(data?.[0]?.is_active && fresh);
}
