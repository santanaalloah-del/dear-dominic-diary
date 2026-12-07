import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const push = readFileSync(
  new URL("../src/lib/push-notifications.ts", import.meta.url),
  "utf8",
);
const root = readFileSync(
  new URL("../src/routes/__root.tsx", import.meta.url),
  "utf8",
);

describe("silent OneSignal device registration refresh", () => {
  test("refreshes only an already-authorized and opted-in subscription", () => {
    const start = push.indexOf("export async function refreshDiarioPushRegistration");
    const end = push.indexOf("async function saveDevice", start);
    const helper = push.slice(start, end);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(helper).toContain("Notifications?.permission !== true");
    expect(helper).toContain("subscription?.optedIn === false");
    expect(helper).toContain(".update({ is_active: false, updated_at: new Date().toISOString() })");
    expect(helper).toContain("readSubscriptionId(OneSignal)");
    expect(helper).toContain("await saveDevice(userId, subscriptionId)");
    expect(helper).not.toContain("requestPermission");
    expect(helper).not.toContain(".optIn");
  });

  test("refreshes after app initialization, login and subscription changes", () => {
    expect(root).toContain("await OneSignal.init({");
    expect(root).toContain("supabase.auth.onAuthStateChange");
    expect(root).toContain('addEventListener?.("change", onSubscriptionChange)');
    expect(root).toContain("await refreshCurrentSession()");
  });

  test("cleans up auth and subscription listeners", () => {
    expect(root).toContain("authSubscription?.unsubscribe()");
    expect(root).toContain('removeEventListener?.("change", onSubscriptionChange)');
  });

  test("only reactivates an existing opted-out subscription after an explicit Enable tap", () => {
    const start = push.indexOf("export async function enableDiarioPush");
    const end = push.indexOf("export async function getDiarioPushStatus", start);
    const enable = push.slice(start, end);
    expect(enable).toContain('existingId && OneSignal.User?.PushSubscription?.optedIn === true');
    expect(enable).toContain("await OneSignal.User?.PushSubscription?.optIn?.()");
    expect(enable).toContain("const optedIn = await waitForSubscriptionOptIn(OneSignal)");
    expect(enable).toContain("if (!subscriptionId || !optedIn)");
    expect(push).toContain("function waitForSubscriptionOptIn");
  });

  test("refreshes status before applying the 30-day stale-registration check", () => {
    const start = push.indexOf("export async function getDiarioPushStatus");
    const end = push.indexOf("const lastSeenAt", start);
    const block = push.slice(start, end);
    expect(block).toContain("refreshDiarioPushRegistration(userId, OneSignal)");
    expect(block).toContain("await new Promise<void>");
  });
});
