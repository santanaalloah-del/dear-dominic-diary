import { createClient } from "npm:@supabase/supabase-js@2";
import { nextProactiveDeliveryTime } from "../_shared/proactive-followup.ts";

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

async function processDueChatFollowups(admin: any) {
  const now = new Date();
  const nowIso = now.toISOString();
  const staleClaimBefore = new Date(now.getTime() - 15 * 60_000).toISOString();

  // Recover a claim interrupted by a cold start. Processing this path is
  // deterministic and short; it never calls an AI provider.
  const { error: recoveryError } = await admin.from("proactive_events")
    .update({ status: "pending" })
    .eq("event_type", "chat_followup")
    .eq("status", "processing")
    .lt("scheduled_for", staleClaimBefore);
  if (recoveryError) throw recoveryError;

  const { data: dueEvents, error: dueError } = await admin.from("proactive_events")
    .select("id,user_id,scheduled_for,context")
    .eq("event_type", "chat_followup")
    .eq("status", "pending")
    .lte("scheduled_for", nowIso)
    .order("scheduled_for", { ascending: true })
    .limit(5);
  if (dueError) throw dueError;

  let delivered = 0;
  let cancelled = 0;
  let deferred = 0;

  for (const event of dueEvents ?? []) {
    const { data: claimed, error: claimError } = await admin.from("proactive_events")
      .update({ status: "processing" })
      .eq("id", event.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (claimError) {
      console.error("Could not claim Chat follow-up:", event.id, claimError.message);
      deferred++;
      continue;
    }
    if (!claimed) continue;

    try {
      const context = event.context && typeof event.context === "object" ? event.context : {};
      const message = typeof context.message === "string" ? context.message.trim() : "";
      const conversationId = Number(context.conversation_id);
      const sourceUserMessageId = Number(context.source_user_message_id);

      if (!message || message.length > 220 || !Number.isSafeInteger(conversationId) ||
          !Number.isSafeInteger(sourceUserMessageId)) {
        await admin.from("proactive_events").update({
          status: "skipped",
          processed_at: new Date().toISOString(),
          decision_reason: "invalid_same_completion_followup",
        }).eq("id", event.id).eq("status", "processing");
        cancelled++;
        continue;
      }

      // If Alloah has spoken again, the follow-up is stale. Dominic should
      // continue the live conversation instead of sending a delayed duplicate.
      const { data: newerUserMessage, error: newerMessageError } = await admin.from("messages")
        .select("id")
        .eq("conversation_id", conversationId)
        .eq("user_id", event.user_id)
        .eq("role", "user")
        .gt("id", sourceUserMessageId)
        .limit(1)
        .maybeSingle();
      if (newerMessageError) throw newerMessageError;
      if (newerUserMessage) {
        await admin.from("proactive_events").update({
          status: "cancelled",
          processed_at: new Date().toISOString(),
          decision_reason: "conversation_continued_before_followup",
        }).eq("id", event.id).eq("status", "processing");
        cancelled++;
        continue;
      }

      const allowedAt = nextProactiveDeliveryTime(now);
      if (allowedAt.getTime() > now.getTime() + 1_000) {
        await admin.from("proactive_events").update({
          status: "pending",
          scheduled_for: allowedAt.toISOString(),
          decision_reason: "quiet_hours_deferred",
        }).eq("id", event.id).eq("status", "processing");
        deferred++;
        continue;
      }

      const cooldownSince = new Date(now.getTime() - 12 * 60 * 60_000).toISOString();
      const { data: recentFollowup, error: cooldownError } = await admin.from("proactive_events")
        .select("processed_at")
        .eq("user_id", event.user_id)
        .eq("event_type", "chat_followup")
        .eq("status", "sent")
        .gte("processed_at", cooldownSince)
        .neq("id", event.id)
        .order("processed_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (cooldownError) throw cooldownError;
      if (recentFollowup?.processed_at) {
        const nextAllowed = new Date(new Date(recentFollowup.processed_at).getTime() + 12 * 60 * 60_000);
        await admin.from("proactive_events").update({
          status: "pending",
          scheduled_for: nextAllowed.toISOString(),
          decision_reason: "proactive_cooldown_deferred",
        }).eq("id", event.id).eq("status", "processing");
        deferred++;
        continue;
      }

      const { data: conversation, error: conversationError } = await admin.from("conversations")
        .select("id")
        .eq("id", conversationId)
        .eq("user_id", event.user_id)
        .maybeSingle();
      if (conversationError) throw conversationError;
      if (!conversation) {
        await admin.from("proactive_events").update({
          status: "cancelled",
          processed_at: new Date().toISOString(),
          decision_reason: "conversation_not_found",
        }).eq("id", event.id).eq("status", "processing");
        cancelled++;
        continue;
      }

      const eventMarker = { source: "chat-followup", proactive_event_id: event.id };
      const { data: existingMessage, error: existingMessageError } = await admin.from("messages")
        .select("id")
        .eq("user_id", event.user_id)
        .eq("conversation_id", conversationId)
        .contains("attachment_context", eventMarker)
        .limit(1)
        .maybeSingle();
      if (existingMessageError) throw existingMessageError;

      let messageId = existingMessage?.id ?? null;
      if (!messageId) {
        const { data: insertedMessage, error: insertMessageError } = await admin.from("messages").insert({
          user_id: event.user_id,
          conversation_id: conversationId,
          role: "assistant",
          speaker_name: "Dominic",
          content: message,
          attachment_context: {
            ...eventMarker,
            generated_by: "chat-same-completion",
            reason: typeof context.reason === "string" ? context.reason.slice(0, 180) : null,
          },
        }).select("id").single();
        if (insertMessageError) throw insertMessageError;
        messageId = insertedMessage.id;
      }

      const { data: existingOutbox, error: existingOutboxError } = await admin.from("push_outbox")
        .select("id")
        .eq("message_id", messageId)
        .eq("notification_type", "message")
        .limit(1)
        .maybeSingle();
      if (existingOutboxError) throw existingOutboxError;
      if (!existingOutbox) {
        const { error: outboxError } = await admin.from("push_outbox").insert({
          user_id: event.user_id,
          message_id: messageId,
          notification_type: "message",
          title: "Dominic",
          body: message,
          target_route: "chat",
          status: "pending",
          metadata: {
            source: "chat-same-completion",
            proactive_event_id: event.id,
          },
        });
        if (outboxError) throw outboxError;
      }

      const { error: finalizeError } = await admin.from("proactive_events").update({
        status: "sent",
        message_id: messageId,
        processed_at: new Date().toISOString(),
        decision_reason: typeof context.reason === "string" ? context.reason.slice(0, 180) : "contextual_chat_followup",
      }).eq("id", event.id).eq("status", "processing");
      if (finalizeError) throw finalizeError;
      delivered++;
    } catch (error) {
      console.error("Chat follow-up processing failed:", event.id, error);
      await admin.from("proactive_events").update({
        status: "pending",
        scheduled_for: new Date(Date.now() + 10 * 60_000).toISOString(),
        decision_reason: "deterministic_delivery_retry",
      }).eq("id", event.id).eq("status", "processing");
      deferred++;
    }
  }

  return { delivered, cancelled, deferred };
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
      older_pending_messages_not_sent: stale.count ?? 0,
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

  // The active push cron also delivers pre-written Chat follow-ups.
  // This path only reads/writes Supabase and never invokes an AI provider.
  let followupResult = { delivered: 0, cancelled: 0, deferred: 0 };
  try {
    followupResult = await processDueChatFollowups(admin);
  } catch (followupError) {
    console.error("Deterministic Chat follow-up processing failed:", followupError);
  }

  if (!ONESIGNAL_KEY) {
    return json({ ok: false, error: "onesignal_rest_api_key_missing", followups: followupResult }, 503);
  }

  // A previous interrupted invocation may have left a claimed row behind.
  // OneSignal idempotency keys make a retry safe if the provider accepted it.
  const { error: recoveryError } = await admin.from("push_outbox")
    .update({ status: "pending" })
    .eq("status", "processing")
    .eq("notification_type", "message");
  if (recoveryError) {
    console.error("Could not recover interrupted push claims:", recoveryError.message);
    return json({ ok: false, error: "claim_recovery_failed" }, 500);
  }

  const { data: rows, error: rowsError } = await admin.from("push_outbox")
    .select("id,user_id,message_id,title,body,target_route,metadata,created_at")
    .eq("status", "pending")
    .eq("notification_type", "message")
    .gte("created_at", cutoff)
    .order("created_at", { ascending: true })
    .limit(5);

  if (rowsError) {
    console.error("Could not read push outbox:", rowsError.message);
    return json({ ok: false, error: "outbox_read_failed" }, 500);
  }

  let sent = 0;
  let failed = 0;
  let deferred = 0;

  for (const row of rows ?? []) {
    const { data: claimed, error: claimError } = await admin.from("push_outbox")
      .update({ status: "processing", failure_reason: null })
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

    const { data: device, error: deviceError } = await admin.from("push_devices")
      .select("push_token")
      .eq("user_id", row.user_id)
      .eq("platform", "onesignal_web")
      .eq("is_active", true)
      .order("last_seen_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (deviceError || !device?.push_token) {
      await admin.from("push_outbox").update({
        status: "failed",
        failed_at: new Date().toISOString(),
        failure_reason: deviceError ? "device_lookup_failed" : "no_active_onesignal_subscription",
      }).eq("id", row.id).eq("status", "processing");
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
      await admin.from("push_outbox").update({
        status: "pending",
        failure_reason: `onesignal_network_error:${detail.slice(0, 300)}`,
      }).eq("id", row.id).eq("status", "processing");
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

      await admin.from("push_outbox").update({
        status: transient ? "pending" : "failed",
        ...(transient ? {} : { failed_at: new Date().toISOString() }),
        failure_reason: `onesignal_http_${providerResponse.status}:${detail}`,
      }).eq("id", row.id).eq("status", "processing");

      if (transient) {
        deferred++;
        break;
      }
      failed++;
      continue;
    }

    if (!providerPayload?.id) {
      await admin.from("push_outbox").update({
        status: "failed",
        failed_at: new Date().toISOString(),
        failure_reason: "onesignal_accepted_without_notification_id_no_valid_subscription",
      }).eq("id", row.id).eq("status", "processing");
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

  return json({ ok: true, processed: sent + failed + deferred, sent, failed, deferred, followups: followupResult });
});