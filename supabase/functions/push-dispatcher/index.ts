import { createClient } from "npm:@supabase/supabase-js@2";

const APP_ID = Deno.env.get("ONESIGNAL_APP_ID") || "16858aa1-a487-41b1-9ac6-1a97684f240b";
const ONESIGNAL_KEY =
  Deno.env.get("ONESIGNAL_REST_API_KEY") ||
  Deno.env.get("ONESIGNAL_API_KEY") ||
  Deno.env.get("ONESIGNAL_APP_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-push-dispatch-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function stableIdempotencyKey(id: number) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`diario-push-outbox:${id}`),
  );
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32).split("");
  hex[12] = "4";
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const value = hex.join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

function parseClockMinutes(value: string | null | undefined) {
  const match = /^(\\d{2}):(\\d{2})/.exec(String(value ?? ""));
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function isWithinQuietHours(now: Date, startTime: string, endTime: string, timeZone: string) {
  const start = parseClockMinutes(startTime);
  const end = parseClockMinutes(endTime);
  if (start === null || end === null || start === end) return false;
  let current: number;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
    const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
    current = hour * 60 + minute;
  } catch {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
    current = Number(parts.find((part) => part.type === "hour")?.value ?? "0") * 60 +
      Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  }
  return start < end ? current >= start && current < end : current >= start || current < end;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ ok: false, error: "supabase_service_configuration_missing" }, 500);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const dispatchSecret = req.headers.get("x-push-dispatch-secret");
  if (!dispatchSecret) return json({ ok: false, error: "unauthorized" }, 401);

  const { data: authorized, error: authError } = await admin.rpc(
    "verify_push_dispatch_secret",
    { p_secret: dispatchSecret },
  );
  if (authError) {
    console.error("Push dispatcher authorization check failed:", authError.message);
    return json({ ok: false, error: "authorization_check_failed" }, 500);
  }
  if (authorized !== true) return json({ ok: false, error: "unauthorized" }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    // Empty request body is acceptable for the cron runner.
  }

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  if (body.dry_run === true) {
    const [pending, stale, devices] = await Promise.all([
      admin.from("push_outbox").select("id", { count: "exact", head: true })
        .eq("status", "pending").eq("notification_type", "message").gte("created_at", cutoff),
      admin.from("push_outbox").select("id", { count: "exact", head: true })
        .eq("status", "pending").eq("notification_type", "message").lt("created_at", cutoff),
      admin.from("push_devices").select("id", { count: "exact", head: true })
        .eq("is_active", true).eq("platform", "onesignal_web"),
    ]);
    if (pending.error || stale.error || devices.error) {
      return json({ ok: false, error: "preflight_query_failed" }, 500);
    }
    return json({
      ok: true,
      dry_run: true,
      onesignal_key_configured: Boolean(ONESIGNAL_KEY),
      pending_recent_messages: pending.count ?? 0,
      older_pending_messages_included_in_dispatch: stale.count ?? 0,
      active_web_subscriptions: devices.count ?? 0,
    }, ONESIGNAL_KEY ? 200 : 503);
  }

  if (body.test_send === true) {
    if (!ONESIGNAL_KEY) {
      return json({ ok: false, error: "onesignal_rest_api_key_missing" }, 503);
    }
    const { data: devices, error: testDeviceError } = await admin.from("push_devices")
      .select("push_token")
      .eq("platform", "onesignal_web")
      .eq("is_active", true)
      .order("last_seen_at", { ascending: false })
      .limit(1);
    if (testDeviceError) return json({ ok: false, error: "test_device_lookup_failed" }, 500);
    const subscriptionId = devices?.[0]?.push_token;
    if (!subscriptionId) return json({ ok: false, error: "no_active_onesignal_subscription" }, 404);

    const testKey = crypto.randomUUID();
    const testResponse = await fetch("https://api.onesignal.com/notifications?c=push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Key ${ONESIGNAL_KEY}`,
        "Idempotency-Key": testKey,
      },
      body: JSON.stringify({
        app_id: APP_ID,
        include_subscription_ids: [subscriptionId],
        target_channel: "push",
        headings: { en: "Diário · Teste de notificações" },
        contents: { en: "O canal de notificações do Diário está conectado." },
        data: { route: "chat", source: "manual_push_delivery_test" },
        idempotency_key: testKey,
      }),
    });
    const testText = await testResponse.text();
    let testPayload: any = {};
    try { testPayload = testText ? JSON.parse(testText) : {}; } catch { testPayload = {}; }
    if (!testResponse.ok) {
      console.error("OneSignal test delivery failed:", testResponse.status, testText.slice(0, 500));
      return json({ ok: false, error: "onesignal_test_failed", provider_status: testResponse.status }, 502);
    }
    return json({
      ok: true,
      test_sent_to_provider: Boolean(testPayload?.id),
      provider_notification_id: testPayload?.id ?? null,
      recipients: testPayload?.recipients ?? null,
    }, testPayload?.id ? 200 : 502);
  }

  // The active push cron also runs the deterministic daily scheduler.
  // It only creates future opportunities in the database; it does not call an AI model.
  let proactiveSchedule: unknown = null;
  try {
    const scheduleResponse = await fetch(`${supabaseUrl}/functions/v1/proactive-scheduler`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        "x-push-dispatch-secret": dispatchSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ source: "push-dispatcher" }),
    });
    proactiveSchedule = {
      status: scheduleResponse.status,
      body: (await scheduleResponse.text()).slice(0, 800),
    };
  } catch (scheduleError) {
    proactiveSchedule = {
      error: scheduleError instanceof Error ? scheduleError.message : String(scheduleError),
    };
  }

  // The active push cron asks the existing proactive handler to process
  // only prewritten Chat follow-ups. That mode cannot reach any paid AI path.
  let preparedFollowups: unknown = null;
  try {
    const followupResponse = await fetch(`${supabaseUrl}/functions/v1/proactive-brain`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        "x-push-dispatch-secret": dispatchSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ source: "push-dispatcher", only_prepared_followups: true }),
    });
    preparedFollowups = {
      status: followupResponse.status,
      body: (await followupResponse.text()).slice(0, 800),
    };
  } catch (followupError) {
    preparedFollowups = {
      error: followupError instanceof Error ? followupError.message : String(followupError),
    };
  }

  if (!ONESIGNAL_KEY) {
    return json({
      ok: false,
      error: "onesignal_rest_api_key_missing",
      proactive_schedule: proactiveSchedule,
      prepared_followups: preparedFollowups,
    }, 503);
  }

  // Recover only claims old enough to be abandoned. Never reset a row that
  // another dispatcher invocation may still be sending.
  const { data: processingRows, error: recoveryReadError } = await admin.from("push_outbox")
    .select("id,failure_reason,created_at")
    .eq("status", "processing")
    .eq("notification_type", "message");
  if (recoveryReadError) {
    console.error("Could not inspect interrupted push claims:", recoveryReadError.message);
    return json({ ok: false, error: "claim_recovery_read_failed" }, 500);
  }
  const recoveryNow = Date.now();
  for (const processingRow of processingRows ?? []) {
    const marker = typeof processingRow.failure_reason === "string"
      ? processingRow.failure_reason.match(/^processing_started_at:(.+)$/)
      : null;
    const claimedAt = Date.parse(marker?.[1] ?? processingRow.created_at);
    const staleAfterMs = marker ? 20 * 60_000 : 30 * 60_000;
    if (!Number.isFinite(claimedAt) || recoveryNow - claimedAt < staleAfterMs) continue;

    let recoveryQuery = admin.from("push_outbox")
      .update({ status: "pending", failure_reason: "recovered_stale_processing_claim" })
      .eq("id", processingRow.id)
      .eq("status", "processing");
    if (marker) recoveryQuery = recoveryQuery.eq("failure_reason", processingRow.failure_reason);
    const { error: recoveryError } = await recoveryQuery;
    if (recoveryError) {
      console.error("Could not recover stale push claim:", processingRow.id, recoveryError.message);
      return json({ ok: false, error: "claim_recovery_failed" }, 500);
    }
  }

  const { data: rows, error: rowsError } = await admin.from("push_outbox")
    .select("id,user_id,message_id,title,body,target_route,metadata,created_at")
    .eq("status", "pending")
    .eq("notification_type", "message")
    // Deliver older pending rows too; the 24-hour cutoff is diagnostic only.
    .order("created_at", { ascending: true })
    .limit(5);

  if (rowsError) {
    console.error("Could not read push outbox:", rowsError.message);
    return json({ ok: false, error: "outbox_read_failed" }, 500);
  }

  let sent = 0;
  let failed = 0;
  let deferred = 0;
  let cancelled = 0;

  for (const row of rows ?? []) {
    const { data: claimed, error: claimError } = await admin.from("push_outbox")
      .update({ status: "processing", failure_reason: `processing_started_at:${new Date().toISOString()}` })
      .eq("id", row.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (claimError) {
      console.error("Could not claim push row:", row.id, claimError.message);
      deferred++;
      continue;
    }
    if (!claimed) continue;

    const { data: preferences, error: preferencesError } = await admin
      .from("notification_preferences")
      .select("push_enabled,quiet_hours_enabled,quiet_hours_start,quiet_hours_end,time_zone")
      .eq("user_id", row.user_id)
      .maybeSingle();

    if (preferencesError) {
      await admin.from("push_outbox").update({
        status: "pending",
        failure_reason: `notification_preferences_retry:${preferencesError.message.slice(0, 240)}`,
      }).eq("id", row.id).eq("status", "processing");
      deferred++;
      continue;
    }

    if (!preferences?.push_enabled) {
      await admin.from("push_outbox").update({
        status: "cancelled",
        failure_reason: "user_disabled_push_notifications",
      }).eq("id", row.id).eq("status", "processing");
      cancelled++;
      continue;
    }

    if (preferences.quiet_hours_enabled && isWithinQuietHours(
      new Date(),
      preferences.quiet_hours_start,
      preferences.quiet_hours_end,
      preferences.time_zone || "America/Sao_Paulo",
    )) {
      await admin.from("push_outbox").update({
        status: "pending",
        failure_reason: `quiet_hours_deferred:${preferences.quiet_hours_start}-${preferences.quiet_hours_end}`,
      }).eq("id", row.id).eq("status", "processing");
      deferred++;
      continue;
    }

    const { data: device, error: deviceError } = await admin.from("push_devices")
      .select("push_token")
      .eq("user_id", row.user_id)
      .eq("platform", "onesignal_web")
      .eq("is_active", true)
      .order("last_seen_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (deviceError) {
      const { error: retryError } = await admin.from("push_outbox").update({
        status: "pending",
        failure_reason: `device_lookup_retry:${deviceError.message.slice(0, 300)}`,
      }).eq("id", row.id).eq("status", "processing");
      if (retryError) {
        console.error("Could not requeue push after device lookup error:", row.id, retryError.message);
      }
      deferred++;
      break;
    }
    if (!device?.push_token) {
      const { error: noDeviceError } = await admin.from("push_outbox").update({
        status: "failed",
        failed_at: new Date().toISOString(),
        failure_reason: "no_active_onesignal_subscription",
      }).eq("id", row.id).eq("status", "processing");
      if (noDeviceError) {
        console.error("Could not finalize push without active subscription:", row.id, noDeviceError.message);
        deferred++;
        break;
      }
      failed++;
      continue;
    }

    const idempotencyKey = await stableIdempotencyKey(Number(row.id));
    let providerResponse: Response;
    let providerText = "";

    try {
      providerResponse = await fetch("https://api.onesignal.com/notifications?c=push", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Key ${ONESIGNAL_KEY}`,
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          app_id: APP_ID,
          include_subscription_ids: [device.push_token],
          target_channel: "push",
          headings: { en: String(row.title || "Dominic").slice(0, 80) },
          contents: { en: String(row.body || "").slice(0, 180) },
          data: {
            route: String(row.target_route || "chat"),
            message_id: row.message_id,
            outbox_id: row.id,
          },
          idempotency_key: idempotencyKey,
        }),
      });
      providerText = await providerResponse.text();
    } catch (error) {
      const detail = error instanceof Error ? error.message : "network_error";
      const { error: networkRetryError } = await admin.from("push_outbox").update({
        status: "pending",
        failure_reason: `onesignal_network_error:${detail.slice(0, 300)}`,
      }).eq("id", row.id).eq("status", "processing");
      if (networkRetryError) {
        console.error("Could not requeue push after network error:", row.id, networkRetryError.message);
        return json({ ok: false, error: "network_retry_persistence_failed", outbox_id: row.id }, 500);
      }
      deferred++;
      break;
    }

    let providerPayload: any = {};
    try {
      providerPayload = providerText ? JSON.parse(providerText) : {};
    } catch {
      providerPayload = {};
    }

    if (!providerResponse.ok) {
      const detail = providerText.slice(0, 500) || `HTTP ${providerResponse.status}`;
      const transient = providerResponse.status === 401 ||
        providerResponse.status === 403 ||
        providerResponse.status === 429 ||
        providerResponse.status >= 500;

      const { error: providerUpdateError } = await admin.from("push_outbox").update({
        status: transient ? "pending" : "failed",
        ...(transient ? {} : { failed_at: new Date().toISOString() }),
        failure_reason: `onesignal_http_${providerResponse.status}:${detail}`,
      }).eq("id", row.id).eq("status", "processing");
      if (providerUpdateError) {
        console.error("Could not persist OneSignal delivery outcome:", row.id, providerUpdateError.message);
        return json({ ok: false, error: "provider_outcome_persistence_failed", outbox_id: row.id }, 500);
      }

      if (transient) {
        deferred++;
        break;
      }
      failed++;
      continue;
    }

    if (!providerPayload?.id) {
      const { error: invalidAcceptanceError } = await admin.from("push_outbox").update({
        status: "failed",
        failed_at: new Date().toISOString(),
        failure_reason: "onesignal_accepted_without_notification_id_no_valid_subscription",
      }).eq("id", row.id).eq("status", "processing");
      if (invalidAcceptanceError) {
        console.error("Could not persist invalid OneSignal acceptance:", row.id, invalidAcceptanceError.message);
        return json({ ok: false, error: "invalid_acceptance_persistence_failed", outbox_id: row.id }, 500);
      }
      failed++;
      continue;
    }

    const nextMetadata = {
      ...(row.metadata && typeof row.metadata === "object" ? row.metadata : {}),
      push_provider: "onesignal",
      provider_notification_id: providerPayload.id,
    };

    const { error: sentError } = await admin.from("push_outbox").update({
      status: "sent",
      sent_at: new Date().toISOString(),
      failure_reason: null,
      metadata: nextMetadata,
    }).eq("id", row.id).eq("status", "processing");

    if (sentError) {
      console.error("OneSignal accepted notification but outbox update failed:", row.id, sentError.message);
      deferred++;
      break;
    }
    sent++;
  }

  return json({ ok: true, processed: sent + failed + deferred + cancelled, sent, failed, deferred, cancelled, proactive_schedule: proactiveSchedule, prepared_followups: preparedFollowups });
});