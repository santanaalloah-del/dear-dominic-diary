import { createClient } from "npm:@supabase/supabase-js@2";
import { verifyProactiveDispatchRequest } from "../_shared/proactive-dispatch-auth.ts";
import { nextProactiveDeliveryTime } from "../_shared/proactive-followup.ts";

const TIME_ZONE = "America/Sao_Paulo";

const PROACTIVE_MODEL =
  Deno.env.get("GEMINI_PROACTIVE_MODEL") ||
  Deno.env.get("CHAT_MODEL") ||
  "google/gemini-3.8-flash";

const PROACTIVE_ENABLED = true; // User explicitly wants spontaneous messages enabled.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

type ProactiveWorldAction =
  | { type: "letter"; title: string; body: string; presentation: "envelope" | "napkin_note" | "hand_delivered_note" | "left_at_home"; delivery_location?: string | null }
  | { type: "gift"; title: string; keepsake_type: string; location: "home" | "stored"; origin: string; note?: string | null; room?: string | null };

type ProactiveDecision = {
  decision: "send" | "skip" | "reschedule";
  reason: string;
  message: string | null;
  reschedule_minutes: number | null;
  world_action?: ProactiveWorldAction | null;
  measured_cost_usd?: number | null;
};

class GeminiHttpError extends Error {
  status: number;
  retryAfterSeconds: number | null;

  constructor(
    status: number,
    message: string,
    retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "GeminiHttpError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
) {
  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    },
  );
}

function getBrazilDateTime(date = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

function genericInitiativeFallback(eventId: string, language: "pt" | "en" = "en") {
  const messages = language === "pt" ? [
    "Ei, amor. Tava com vontade de falar com você. Como você tá?",
    "Vim roubar um pouquinho da sua atenção. Me conta do seu dia.",
    "Você passou pela minha cabeça e eu resolvi aparecer. O que tá fazendo?",
    "Oi, minha garota. Tô com saudade de conversar com você.",
    "Uma interrupção do seu namorado: vem me contar como você tá.",
  ] : [
    "Hey, I felt like talking to you for a minute. How's your day going?",
    "Okay, tiny interruption from your boyfriend: how are you doing?",
    "Hey you. I had a little thought and wanted to come say hi.",
    "Random little check-in because I wanted some of your attention. How are you?",
    "I felt like hearing from you, so here I am. What's going on with you?",
  ];
  let hash = 2166136261;
  for (let index = 0; index < eventId.length; index++) {
    hash ^= eventId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return messages[(hash >>> 0) % messages.length];
}

function clampRescheduleMinutes(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return 90;
  }

  return Math.min(
    720,
    Math.max(30, Math.round(value)),
  );
}

function extractGeminiText(payload: any) {
  const parts =
    payload?.candidates?.[0]?.content?.parts;

  if (!Array.isArray(parts)) {
    throw new Error(
      "Gemini returned no content.",
    );
  }

  const text = parts
    .map((part: any) => part?.text)
    .filter(
      (value: unknown) =>
        typeof value === "string",
    )
    .join("")
    .trim();

  if (!text) {
    throw new Error(
      "Gemini returned an empty response.",
    );
  }

  return text;
}

function parseRetryAfterSeconds(
  response: Response,
  bodyText: string,
) {
  const header =
    response.headers.get("retry-after");

  if (header) {
    const seconds = Number(header);

    if (Number.isFinite(seconds)) {
      return Math.max(
        1,
        Math.ceil(seconds),
      );
    }
  }

  try {
    const parsed = JSON.parse(bodyText);

    const details =
      parsed?.error?.details;

    if (Array.isArray(details)) {
      for (const detail of details) {
        const retryDelay =
          detail?.retryDelay;

        if (
          typeof retryDelay === "string"
        ) {
          const match =
            retryDelay.match(
              /^([\d.]+)s$/,
            );

          if (match) {
            return Math.max(
              1,
              Math.ceil(
                Number(match[1]),
              ),
            );
          }
        }
      }
    }
  } catch {
    // Ignore malformed provider body.
  }

  return null;
}

async function callGemini(
  apiKey: string,
  systemInstruction: string,
  prompt: string,
): Promise<ProactiveDecision> {
  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: PROACTIVE_MODEL,
        max_tokens: 1200,
        temperature: 0.7,
        usage: { include: true },
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: prompt },
        ],
      }),
    },
  );

  const bodyText = await response.text();
  if (!response.ok) {
    const retryAfterSeconds = parseRetryAfterSeconds(response, bodyText);
    throw new GeminiHttpError(
      response.status,
      `OpenRouter ${response.status}: ${bodyText || response.statusText}`,
      retryAfterSeconds,
    );
  }

  let payload: any;
  try {
    payload = JSON.parse(bodyText);
  } catch {
    throw new Error("OpenRouter returned invalid JSON envelope.");
  }

  const raw = payload?.choices?.[0]?.message?.content?.trim();
  if (!raw) throw new Error("OpenRouter returned an empty proactive response.");

  const cleaned = raw.replace(/^\`\`\`(?:json)?\\s*/i, "").replace(/\\s*\`\`\`$/i, "").trim();
  let parsed: ProactiveDecision;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`OpenRouter returned invalid proactive JSON: ${raw}`);
  }

  if (!["send", "skip", "reschedule"].includes(parsed.decision)) {
    throw new Error("Provider returned an invalid proactive decision.");
  }
  if (parsed.decision === "send" && !parsed.message?.trim()) {
    throw new Error("Provider chose send but returned an empty message.");
  }
  parsed.reason = typeof parsed.reason === "string" && parsed.reason.trim()
    ? parsed.reason.trim().slice(0, 220)
    : "No specific grounded reason to initiate at this opportunity.";

  const rawAction = parsed.world_action as any;
  if (rawAction?.type === "letter" &&
      typeof rawAction.title === "string" && rawAction.title.trim() &&
      typeof rawAction.body === "string" && rawAction.body.trim()) {
    const allowed = ["envelope", "napkin_note", "hand_delivered_note", "left_at_home"];
    parsed.world_action = {
      type: "letter",
      title: rawAction.title.trim().slice(0, 120),
      body: rawAction.body.trim().slice(0, 6000),
      presentation: allowed.includes(rawAction.presentation) ? rawAction.presentation : "envelope",
      delivery_location: typeof rawAction.delivery_location === "string" ? rawAction.delivery_location.trim().slice(0, 180) || null : null,
    };
  } else if (rawAction?.type === "gift" &&
      typeof rawAction.title === "string" && rawAction.title.trim() &&
      typeof rawAction.keepsake_type === "string" && rawAction.keepsake_type.trim() &&
      typeof rawAction.origin === "string" && rawAction.origin.trim() &&
      ["home", "stored"].includes(rawAction.location)) {
    parsed.world_action = {
      type: "gift",
      title: rawAction.title.trim().slice(0, 120),
      keepsake_type: rawAction.keepsake_type.trim().slice(0, 80),
      location: rawAction.location,
      origin: rawAction.origin.trim().slice(0, 500),
      note: typeof rawAction.note === "string" ? rawAction.note.trim().slice(0, 1000) || null : null,
      room: typeof rawAction.room === "string" ? rawAction.room.trim().slice(0, 80) || null : null,
    };
  } else {
    parsed.world_action = null;
  }
  if (parsed.decision !== "send") parsed.world_action = null;

  if (parsed.decision === "skip") {
    parsed.message = null;
    parsed.reschedule_minutes = null;
  }
  if (parsed.decision === "reschedule") {
    parsed.message = null;
    parsed.reschedule_minutes = clampRescheduleMinutes(parsed.reschedule_minutes);
  }
  const price=payload?.usage?.cost;
  parsed.measured_cost_usd=typeof price==="number"&&Number.isFinite(price)&&price>=0?price:null;
  return parsed;
}

function formatHistory(
  history: any[],
) {
  if (!history.length) {
    return "(No recent conversation history.)";
  }

  return history
    .map(
      (message: any) =>
        `[${message.created_at}] ${message.role}: ${message.content}`,
    )
    .join("\n");
}

function formatRecentProactive(
  items: any[],
) {
  if (!items.length) {
    return "(No recent proactive sends.)";
  }

  return items
    .map(
      (item: any) =>
        `- ${item.processed_at ?? item.scheduled_for}: ${item.decision_reason ?? "sent"}`,
    )
    .join("\n");
}


async function persistProactiveWorldAction(supabase: any, userId: string, eventId: string, action: ProactiveWorldAction): Promise<boolean> {
  const { data: existingArtifact, error: existingArtifactError } = await supabase.from("diario_items")
    .select("id,kind,title").eq("user_id", userId).in("kind", ["letter", "keepsake"])
    .contains("data", { source: "proactive-brain", proactive_event_id: eventId }).maybeSingle();
  if (existingArtifactError) throw existingArtifactError;

  let item = existingArtifact;
  if (!item) {
    const now = new Date().toISOString();
    const isLetter = action.type === "letter";
    const itemPayload = isLetter ? {
      user_id: userId, kind: "letter", owner: "dominic", status: "active", title: action.title,
      body: action.body, event_at: now, planned_for: null,
      data: { state: "written", opened: false, presentation: action.presentation,
        delivery_location: action.delivery_location ?? null, written_by: "dominic",
        source: "proactive-brain", proactive_event_id: eventId },
    } : {
      user_id: userId, kind: "keepsake", owner: "shared", status: "active", title: action.title,
      body: action.note ?? action.origin, event_at: now, planned_for: null,
      data: { keepsakeType: action.keepsake_type, location: action.location, room: action.room ?? null,
        origin: action.origin, storage_bucket: null, storage_path: null, source_date_id: null,
        source_purchase_id: null, consumed: false, given_by: "dominic", source: "proactive-brain",
        proactive_event_id: eventId },
    };
    const { data: insertedItem, error: itemError } = await supabase.from("diario_items")
      .insert(itemPayload).select("id,kind,title").single();
    if (itemError?.code === "23505") {
      const { data: racedItem, error: racedItemError } = await supabase.from("diario_items")
        .select("id,kind,title").eq("user_id", userId).in("kind", ["letter", "keepsake"])
        .contains("data", { source: "proactive-brain", proactive_event_id: eventId }).maybeSingle();
      if (racedItemError || !racedItem) throw racedItemError ?? itemError;
      item = racedItem;
    } else if (itemError) {
      throw itemError;
    } else {
      item = insertedItem;
    }
  }

  // Recover a missing Chat card or link if a prior invocation stopped midway.
  const isLetter = item.kind === "letter";
  const actionType = isLetter ? "create_letter" : "give_gift";
  const actionKey = JSON.stringify({ source: "proactive-brain", proactive_event_id: eventId, action });
  const { data: existingCard, error: existingCardError } = await supabase.from("diario_items")
    .select("id").eq("user_id", userId).eq("kind", "chat_media")
    .contains("data", { source: "proactive-brain", proactive_event_id: eventId, action_type: actionType })
    .maybeSingle();
  if (existingCardError) throw existingCardError;

  let chatAction = existingCard;
  if (!chatAction) {
    const now = new Date().toISOString();
    const { data: insertedCard, error: cardError } = await supabase.from("diario_items").insert({
      user_id: userId, kind: "chat_media", owner: "dominic", status: "active",
      title: isLetter ? "Dominic left a Letter" : "Dominic gave a Gift", body: item.title,
      event_at: now, planned_for: null,
      data: { media_type: "agent_action", chat_sender: "dominic", action_type: actionType,
        action_key: actionKey, target_item_id: item.id, target_kind: item.kind,
        target_title: item.title, source: "proactive-brain", proactive_event_id: eventId },
    }).select("id").single();
    if (cardError?.code === "23505") {
      const { data: racedCard, error: racedCardError } = await supabase.from("diario_items")
        .select("id").eq("user_id", userId).eq("kind", "chat_media")
        .contains("data", { source: "proactive-brain", proactive_event_id: eventId, action_type: actionType })
        .maybeSingle();
      if (racedCardError || !racedCard) throw racedCardError ?? cardError;
      chatAction = racedCard;
    } else if (cardError) {
      throw cardError;
    } else {
      chatAction = insertedCard;
    }
  }

  const { error: linkError } = await supabase.from("diario_links").upsert({
    user_id: userId, source_item_id: chatAction.id, target_item_id: item.id,
    relation: "created_from_chat", data: { source: "proactive-brain", proactive_event_id: eventId },
  }, { onConflict: "user_id,source_item_id,target_item_id,relation" });
  if (linkError) throw linkError;

  return !existingArtifact || !existingCard;
}

async function maybeSendProactiveVoiceNote(
  supabase: any,
  supabaseUrl: string,
  serviceRoleKey: string,
  userId: string,
  transcript: string,
) {
  const cleanTranscript = transcript.trim();
  if (!cleanTranscript || cleanTranscript.length > 1200 || Math.random() >= 0.30) return false;

  const { data: settings, error: settingsError } = await supabase
    .from("diario_settings").select("voice_enabled").eq("user_id", userId).maybeSingle();
  if (settingsError) throw settingsError;
  if (settings?.voice_enabled !== true) return false;

  const { data: lastVoice, error: lastVoiceError } = await supabase
    .from("diario_items").select("event_at,created_at")
    .eq("user_id", userId).eq("kind", "chat_media").eq("owner", "dominic")
    .contains("data", { media_type: "voice" })
    .order("event_at", { ascending: false }).limit(1).maybeSingle();
  if (lastVoiceError) throw lastVoiceError;

  const lastVoiceAt = Date.parse(lastVoice?.event_at ?? lastVoice?.created_at ?? "");
  if (Number.isFinite(lastVoiceAt) && Date.now() - lastVoiceAt < 2 * 60 * 60 * 1000) return false;

  const response = await fetch(`${supabaseUrl}/functions/v1/dominic-voice-tts`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${serviceRoleKey}`,
      "apikey": serviceRoleKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ transcript: cleanTranscript, user_id: userId }),
  });
  if (!response.ok) {
    const details = await response.text().catch(() => "");
    console.warn("Optional proactive voice note was not generated:", response.status, details.slice(0, 400));
    return false;
  }
  return true;
}

async function deliverPreparedChatFollowup(supabase: any, event: any, userId: string) {
  const context = event.context && typeof event.context === "object" ? event.context : {};
  const conversationId = Number(context.conversation_id);
  const message = typeof context.message === "string" ? context.message.trim() : "";
  if (!message || message.length > 220 || !Number.isSafeInteger(conversationId)) {
    const { error } = await supabase.from("proactive_events").update({
      status: "skipped", processed_at: new Date().toISOString(),
      decision_reason: "invalid_prepared_chat_followup",
    }).eq("id", event.id).eq("status", "processing");
    if (error) throw error;
    return { processed: true, decision: "skip", cost_usd: 0 };
  }

  const { data: conversation, error: conversationError } = await supabase.from("conversations")
    .select("id").eq("id", conversationId).eq("user_id", userId).maybeSingle();
  if (conversationError) throw conversationError;
  if (!conversation) {
    const { error } = await supabase.from("proactive_events").update({
      status: "cancelled", processed_at: new Date().toISOString(),
      decision_reason: "prepared_followup_conversation_missing",
    }).eq("id", event.id).eq("status", "processing");
    if (error) throw error;
    return { processed: true, decision: "cancel", cost_usd: 0 };
  }

  const marker = { source: "chat-followup", proactive_event_id: event.id };
  const { data: existingMessages, error: existingError } = await supabase.from("messages")
    .select("id,created_at").eq("user_id", userId).eq("conversation_id", conversationId)
    .contains("attachment_context", marker).limit(1);
  if (existingError) throw existingError;
  let savedMessage = existingMessages?.[0] ?? null;

  if (!savedMessage) {
    const now = new Date();
    const { data: latestMessage, error: latestError } = await supabase.from("messages")
      .select("id,created_at").eq("user_id", userId).eq("conversation_id", conversationId)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (latestError) throw latestError;

    const eventCreatedAt = Date.parse(String(event.created_at ?? ""));
    const latestAt = Date.parse(String(latestMessage?.created_at ?? ""));
    const isChatFollowup = context.generated_by === "chat-same-completion";
    if (isChatFollowup && Number.isFinite(eventCreatedAt) &&
        Number.isFinite(latestAt) && latestAt > eventCreatedAt) {
      const { error } = await supabase.from("proactive_events").update({
        status: "skipped", processed_at: now.toISOString(),
        decision_reason: "chat_continued_after_followup_was_prepared",
      }).eq("id", event.id).eq("status", "processing");
      if (error) throw error;
      return { processed: true, decision: "skip", reason: "chat_continued", cost_usd: 0 };
    }

    if (!isChatFollowup && Number.isFinite(latestAt) &&
        now.getTime() - latestAt < 90 * 60_000) {
      const retryAt = new Date(latestAt + 90 * 60_000);
      const { error } = await supabase.from("proactive_events").update({
        status: "pending", scheduled_for: retryAt.toISOString(), processed_at: null,
        decision_reason: "prepared_followup_deferred_after_recent_chat",
      }).eq("id", event.id).eq("status", "processing");
      if (error) throw error;
      return { processed: false, decision: "reschedule", reason: "recent_chat", scheduled_for: retryAt.toISOString(), cost_usd: 0 };
    }

    const allowedAt = nextProactiveDeliveryTime(now);
    if (allowedAt.getTime() > now.getTime() + 1_000) {
      const { error } = await supabase.from("proactive_events").update({
        status: "pending", scheduled_for: allowedAt.toISOString(), processed_at: null,
        decision_reason: "prepared_followup_deferred_during_quiet_hours",
      }).eq("id", event.id).eq("status", "processing");
      if (error) throw error;
      return { processed: false, decision: "reschedule", reason: "quiet_hours", scheduled_for: allowedAt.toISOString(), cost_usd: 0 };
    }

    const cooldownSince = new Date(now.getTime() - 3 * 60 * 60_000).toISOString();
    const { data: recentSent, error: cooldownError } = await supabase.from("proactive_events")
      .select("id").eq("user_id", userId).eq("status", "sent")
      .gt("processed_at", cooldownSince).neq("id", event.id).limit(1);
    if (cooldownError) throw cooldownError;
    if (recentSent?.length) {
      const retryAt = new Date(now.getTime() + 30 * 60_000);
      const { error } = await supabase.from("proactive_events").update({
        status: "pending", scheduled_for: nextProactiveDeliveryTime(retryAt).toISOString(),
        processed_at: null, decision_reason: "prepared_followup_waiting_for_proactive_cooldown",
      }).eq("id", event.id).eq("status", "processing");
      if (error) throw error;
      return { processed: false, decision: "reschedule", reason: "cooldown", scheduled_for: retryAt.toISOString(), cost_usd: 0 };
    }

    const { data: inserted, error: insertError } = await supabase.from("messages").insert({
      user_id: userId, conversation_id: conversationId, role: "assistant",
      speaker_name: "Dominic", content: message,
      attachment_context: {
        ...marker, generated_by: "chat-same-completion",
        reason: typeof context.reason === "string" ? context.reason.slice(0, 180) : null,
        source_user_message_id: context.source_user_message_id ?? null,
      },
    }).select("id,created_at").single();
    if (insertError) throw insertError;
    savedMessage = inserted;
  }

  const { error: finalizeError } = await supabase.from("proactive_events").update({
    status: "sent", message_id: savedMessage.id, processed_at: new Date().toISOString(),
    decision_reason: "same_completion_contextual_followup_sent_without_ai_call",
  }).eq("id", event.id).eq("status", "processing");
  if (finalizeError) throw finalizeError;

  const { error: conversationUpdateError } = await supabase.from("conversations")
    .update({ updated_at: savedMessage.created_at ?? new Date().toISOString() })
    .eq("id", conversationId).eq("user_id", userId);
  if (conversationUpdateError) console.error("Follow-up conversation timestamp update failed:", conversationUpdateError);

  const { data: existingPush, error: pushLookupError } = await supabase.from("push_outbox")
    .select("id").eq("message_id", savedMessage.id).eq("notification_type", "message")
    .limit(1).maybeSingle();
  if (pushLookupError) throw pushLookupError;
  if (!existingPush) {
    const { error: pushError } = await supabase.from("push_outbox").insert({
      user_id: userId, message_id: savedMessage.id, notification_type: "message",
      title: "Dominic", body: message, target_route: "chat", status: "pending",
      metadata: { source: "chat-same-completion", proactive_event_id: event.id },
    });
    if (pushError) console.error("Prepared follow-up push enqueue failed:", pushError);
  }

  return { processed: true, decision: "send", message_id: savedMessage.id, cost_usd: 0 };
}

Deno.serve(async (req) => {
  if (req.method !== "POST" && req.method !== "OPTIONS") {
    return jsonResponse({ ok: false, error: "method_not_allowed" }, 405);
  }

  if (req.method === "OPTIONS") {
    return new Response(
      "ok",
      {
        headers: corsHeaders,
      },
    );
  }

  if (!PROACTIVE_ENABLED) {
    return jsonResponse({
      ok: true,
      processed: false,
      reason:
        "Proactive brain is currently disabled.",
    });
  }

  try {
    const supabaseUrl =
      Deno.env.get("SUPABASE_URL");

    const serviceRoleKey =
      Deno.env.get(
        "SUPABASE_SERVICE_ROLE_KEY",
      );

    const geminiApiKey =
      Deno.env.get("OPENROUTER_API_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    }

    const supabase =
      createClient(
        supabaseUrl,
        serviceRoleKey,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        },
      );

    if (!await verifyProactiveDispatchRequest(req, supabase)) {
      return jsonResponse({ ok: false, error: "unauthorized" }, 401);
    }

    let requestBody: Record<string, unknown> = {};
    try { requestBody = await req.json(); } catch { /* empty scheduled request */ }
    const onlyPreparedFollowups = requestBody.only_prepared_followups === true;

    const now = new Date();

    /*
     * Find one due opportunity.
     *
     * No hardcoded Alloah UUID:
     * the event itself determines
     * which private universe is processed.
     */
    let dueQuery = supabase
      .from("proactive_events")
      .select("*")
      .eq("status", "pending")
      .not("event_type", "in", '("life_photo_opportunity","life_profile_photo_opportunity")')
      .lte("scheduled_for", now.toISOString())
      .order("scheduled_for", { ascending: true })
      .limit(1);

    // Safe mode only selects prewritten Chat follow-ups and cannot reach a paid model path.
    if (onlyPreparedFollowups) {
      dueQuery = dueQuery.eq("event_type", "chat_followup");
    } else {
      // Prepared Chat follow-ups are never eligible for the legacy paid brain path.
      dueQuery = dueQuery.neq("event_type", "chat_followup");
    }

    const { data: dueEvents, error: dueError } = await dueQuery;

    if (dueError) {
      throw dueError;
    }

    const event =
      dueEvents?.[0];

    if (!event) {
      return jsonResponse({
        ok: true,
        processed: false,
        reason:
          "No due proactive opportunity.",
      });
    }

    // A scheduled initiative is an opportunity in a particular moment, not
    // a message to deliver days later. Expire overdue events before claiming
    // them or spending any model budget.
    const scheduledAt = Date.parse(event.scheduled_for);
    const opportunityAgeMs = now.getTime() - scheduledAt;
    const MAX_OPPORTUNITY_AGE_MS = 3 * 60 * 60 * 1000;
    if (
      !Number.isFinite(scheduledAt) ||
      opportunityAgeMs > MAX_OPPORTUNITY_AGE_MS
    ) {
      const { error: expiryError } = await supabase
        .from("proactive_events")
        .update({
          status: "skipped",
          processed_at: now.toISOString(),
          decision_reason: "opportunity_expired_before_processing",
        })
        .eq("id", event.id)
        .eq("status", "pending");
      if (expiryError) throw expiryError;

      return jsonResponse({
        ok: true,
        processed: true,
        decision: "expired",
        reason: "The scheduled moment has passed; no message or model call was made.",
        event_id: event.id,
      });
    }

    /*
     * Atomic-ish claim.
     * If another invocation claimed it,
     * this invocation exits quietly.
     */
    const {
      data: claimedRows,
      error: claimError,
    } = await supabase
      .from("proactive_events")
      .update({
        status: "processing",
        processed_at:
          now.toISOString(),
      })
      .eq("id", event.id)
      .eq("status", "pending")
      .select(
        "id, user_id, context, scheduled_for",
      );

    if (claimError) {
      throw claimError;
    }

    if (!claimedRows?.length) {
      return jsonResponse({
        ok: true,
        processed: false,
        reason:
          "Opportunity was already claimed.",
      });
    }

    const claimed =
      claimedRows[0];

    const userId =
      claimed.user_id;
    let persistedMessageId: number | null = null;

    try {
      if (event.event_type === "chat_followup") {
        const result = await deliverPreparedChatFollowup(supabase, event, userId);
        return jsonResponse({ ok: true, event_id: event.id, ...result });
      }

      // A scheduled initiative is already Dominic choosing to reach out.
      // Deliver a varied opener directly; never ask another model whether to send.
      if (event.context?.generated_by === "proactive-scheduler") {
        const { data: conversation, error: conversationError } = await supabase
          .from("conversations").select("id").eq("user_id", userId)
          .eq("title", "Dominic").maybeSingle();
        if (conversationError) throw conversationError;
        if (!conversation) throw new Error("Dominic conversation not found.");
        const directEvent = {
          ...event,
          context: {
            ...event.context,
            conversation_id: conversation.id,
            message: genericInitiativeFallback(String(event.id)),
            reason: "Dominic chose to reach out on his own.",
          },
        };
        const result = await deliverPreparedChatFollowup(supabase, directEvent, userId);
        return jsonResponse({ ok: true, event_id: event.id, ...result });
      }

      if (!geminiApiKey) throw new Error("OPENROUTER_API_KEY is missing for this event-driven action.");
      // Find an earlier committed message before any new paid model call.
      const { data: priorMessages, error: priorError } = await supabase
        .from("messages").select("id,attachment_context").eq("user_id", userId)
        .contains("attachment_context", {
          source: "proactive-brain",
          proactive_event_id: event.id,
        }).limit(1);
      if (priorError) throw priorError;
      if (priorMessages?.length) {
        const existingMessageId = priorMessages[0].id;
        persistedMessageId = existingMessageId;
        const recoveredAction = priorMessages[0].attachment_context?.world_action as ProactiveWorldAction | null;
        if (recoveredAction) {
          try {
            await persistProactiveWorldAction(supabase, userId, event.id, recoveredAction);
          } catch (artifactError) {
            console.error("Proactive artifact recovery failed; retrying without another model call:", artifactError);
            const retryAt = new Date(Date.now() + 5 * 60_000);
            const { error: retryError } = await supabase.from("proactive_events").update({
              status: "pending",
              scheduled_for: retryAt.toISOString(),
              processed_at: null,
              decision_reason: "world_action_persistence_retry",
            }).eq("id", event.id).eq("status", "processing");
            if (retryError) throw retryError;
            return jsonResponse({ ok: true, processed: false, decision: "artifact_retry",
              event_id: event.id, message_id: existingMessageId, scheduled_for: retryAt.toISOString() });
          }
        }
        const { error: finalizeError } = await supabase
          .from("proactive_events")
          .update({status: "sent", message_id: existingMessageId,
            processed_at: new Date().toISOString(),
            decision_reason: "recovered_existing_proactive_message"})
          .eq("id", event.id).eq("status", "processing");
        if (finalizeError) throw finalizeError;
        return jsonResponse({ok: true, processed: true, decision: "already_sent",
          event_id: event.id, message_id: existingMessageId});
      }
      /*
       * Brain2 is the sole character/world
       * source for proactive behavior.
       */
      const {
        data: promptPack,
        error: promptPackError,
      } = await supabase.rpc(
        "get_brain2_prompt_pack",
        {
          p_user_id: userId,
        },
      );

      if (promptPackError) {
        throw promptPackError;
      }

      if (
        !promptPack?.ready
      ) {
        throw new Error(
          "Brain2 prompt pack is not ready.",
        );
      }

      const staticPrompt =
        promptPack
          ?.static_prompt
          ?.combined ?? "";

      const characterSelf =
        promptPack
          ?.character_self ?? {};

      const canon =
        promptPack?.canon ?? [];

      const runtimeContext =
        promptPack
          ?.runtime_context ?? {};

      /*
       * Conversation.
       *
       * Prefer an explicitly supplied
       * conversation_id in event.context,
       * otherwise use the Dominic chat.
       */
      let conversation:
        | {
            id: number;
            title: string | null;
          }
        | null = null;

      const contextConversationId =
        event?.context
          ?.conversation_id;

      if (
        typeof contextConversationId ===
          "number" ||
        typeof contextConversationId ===
          "string"
      ) {
        const {
          data,
          error,
        } = await supabase
          .from("conversations")
          .select("id, title")
          .eq(
            "user_id",
            userId,
          )
          .eq(
            "id",
            contextConversationId,
          )
          .maybeSingle();

        if (error) {
          throw error;
        }

        conversation = data;
      }

      if (!conversation) {
        const {
          data,
          error,
        } = await supabase
          .from("conversations")
          .select("id, title")
          .eq(
            "user_id",
            userId,
          )
          .eq(
            "title",
            "Dominic",
          )
          .maybeSingle();

        if (error) {
          throw error;
        }

        conversation = data;
      }

      if (!conversation) {
        throw new Error(
          "Dominic conversation not found.",
        );
      }

      const [
        messagesResult,
        recentSentResult,
        profileResult,
        physicalGesturesResult,
        musicLibraryResult,
        livedEventsResult,
      ] = await Promise.all([
        supabase
          .from("messages")
          .select(
            "id, role, content, speaker_name, created_at",
          )
          .eq(
            "user_id",
            userId,
          )
          .eq(
            "conversation_id",
            conversation.id,
          )
          .order(
            "created_at",
            { ascending: false },
          )
          .limit(12),

        supabase
          .from("proactive_events")
          .select(
            "scheduled_for, processed_at, decision_reason, message_id",
          )
          .eq(
            "user_id",
            userId,
          )
          .eq(
            "status",
            "sent",
          )
          .order(
            "processed_at",
            { ascending: false },
          )
          .limit(5),

        supabase
          .from("user_profile")
          .select(
            "name, preferred_name",
          )
          .eq(
            "user_id",
            userId,
          )
          .maybeSingle(),

        supabase
          .from("diario_items")
          .select("kind,title,created_at,owner,data")
          .eq("user_id", userId)
          .eq("status", "active")
          .in("kind", ["letter", "keepsake"])
          .order("created_at", { ascending: false })
          .limit(12),

        // Read-only continuity context: saved songs and lived events are
        // already persisted world facts. These reads do not invoke an AI model.
        supabase
          .from("diario_items")
          .select("title,body,created_at,owner,data")
          .eq("user_id", userId)
          .eq("kind", "song")
          .eq("status", "active")
          .in("owner", ["dominic", "shared"])
          .order("created_at", { ascending: false })
          .limit(8),

        supabase
          .from("lived_events")
          .select("occurred_at,summary")
          .eq("user_id", userId)
          .order("occurred_at", { ascending: false })
          .limit(8),
      ]);

      if (messagesResult.error) {
        throw messagesResult.error;
      }

      if (recentSentResult.error) {
        throw recentSentResult.error;
      }

      if (profileResult.error) {
        throw profileResult.error;
      }
      if (physicalGesturesResult.error) {
        throw physicalGesturesResult.error;
      }
      if (musicLibraryResult.error) throw musicLibraryResult.error;
      if (livedEventsResult.error) throw livedEventsResult.error;

      const history = [
        ...(messagesResult.data ?? []),
      ].reverse();

      const recentSent =
        recentSentResult.data ?? [];

      const profile =
        profileResult.data;
      const recentDominicMusic = (musicLibraryResult.data ?? []).slice(0, 8).map((item: any) => ({
        title: item.title,
        artist: typeof item.data?.artist === "string" ? item.data.artist : null,
        note: item.body ?? null,
        saved_at: item.created_at,
        favorite: item.data?.favorite === true,
      }));
      const recentLivedEvents = (livedEventsResult.data ?? []).slice(0, 8).map((item: any) => ({
        occurred_at: item.occurred_at,
        summary: typeof item.summary === "string" ? item.summary.slice(0, 500) : "",
      })).filter((item: any) => item.summary);
      const recentPhysicalGestures = (physicalGesturesResult.data ?? [])
        .filter((item: any) => item.kind === "letter"
          ? item.owner === "dominic"
          : item.data?.given_by === "dominic")
        .slice(0, 8)
        .map((item: any) => ({
          kind: item.kind,
          title: item.title,
          created_at: item.created_at,
          presentation: item.data?.presentation ?? null,
          origin: item.data?.origin ?? null,
        }));

      const alloahName =
        profile?.preferred_name ||
        profile?.name ||
        "Alloah";

      const lastMessage =
        history.at(-1) ?? null;

      const brazilNow =
        getBrazilDateTime(now);

      // A scheduled check is never permission to spend AI credits
      // while the same conversation is already active.
      const genericOpportunity = event.context?.generated_by === "proactive-scheduler";
      const latestChatAt = lastMessage?.created_at
        ? Date.parse(String(lastMessage.created_at)) : 0;
      if (genericOpportunity && latestChatAt > 0 &&
          now.getTime() - latestChatAt < 90 * 60_000) {
        const retryAt = new Date(latestChatAt + 90 * 60_000);
        const { error: deferError } = await supabase.from("proactive_events").update({
          status: "pending",
          scheduled_for: retryAt.toISOString(),
          processed_at: null,
          decision_reason: "deferred_until_chat_is_quiet",
        }).eq("id", event.id).eq("status", "processing");
        if (deferError) throw deferError;
        return jsonResponse({ok:true,processed:false,decision:"reschedule",reason:"recent_active_conversation"});
      }

      // Avoid paying for another unsolicited initiative too soon,
      // even when Alloah has not opened the app to create a new chat message.
      const latestProactiveAt = recentSent[0]?.processed_at
        ? Date.parse(String(recentSent[0].processed_at)) : 0;
      if (genericOpportunity && latestProactiveAt > 0 &&
          now.getTime() - latestProactiveAt < 3 * 60 * 60_000) {
        const retryAt = new Date(latestProactiveAt + 3 * 60 * 60_000);
        const { error: deferError } = await supabase.from("proactive_events").update({
          status: "pending",
          scheduled_for: retryAt.toISOString(),
          processed_at: null,
          decision_reason: "deferred_after_recent_proactive_message",
        }).eq("id", event.id).eq("status", "processing");
        if (deferError) throw deferError;
        return jsonResponse({ok:true,processed:false,decision:"reschedule",reason:"recent_proactive_message"});
      }

      const systemInstruction = `
${staticPrompt}

PROACTIVE MODE

You are not a second version of Dominic.
You are Dominic's existing Brain2 character model deciding whether he naturally initiates contact.

The same character, canon, knowledge boundaries, relationship continuity, communication style, agency rules, and anti-ChatGPT rules still apply.

This is a private fictional world.

Your job is NOT to maximize engagement.
Your job is NOT to make Alloah feel constantly attended to.
Your job is NOT to prove affection.

Silence is a valid outcome, but perpetual silence despite grounded open conversations and opportunities is not natural either.

A proactive message should happen only when Dominic has a plausible reason to initiate something himself.
You may naturally continue an unresolved thread from a recent real conversation,
ask a specific question about something you actually discussed, or share an original
thought about your existing interests. You do NOT need a dramatic milestone.
When the moment fits, he may also initiate light flirtation, a cheeky inside-the-relationship tease, a warm compliment or a suggestive-but-non-graphic line; do not make proactive messages sterile or purely logistical. He should sound like her actual boyfriend with his own personality, not a scheduled customer-care check-in. Keep it varied, grounded and responsive to their real established context.
After a quiet stretch, ordinary boyfriend impulses count as genuine reasons: he wants to tell her something, share a song or opinion, make a small joke, ask about a real thread, say she crossed his mind, or share a small detail from his own fictional everyday life that fits the established world. A dramatic milestone or highly specific external trigger is NOT required. Do not invent a real-world activity, shared memory, or private fact about the real Dominic Fike. No quotas or copy-paste messages; but do not overthink a natural small reason into silence.
When a verified life-consequence or music share inspired the opportunity, weigh
its concrete motive rather than treating a valid initiative as routine maintenance.

DATE INVITATION OPPORTUNITIES
If opportunity_context.source is dominic_date_idea, Dominic has already saved an unconfirmed Date IDEA,
not an agreed Date. He may naturally invite Alloah to that specific idea, or skip/reschedule.
He must not claim she accepted, that anything was booked, that they attended, or that a date/time was agreed.
Use the existing title and motive for inspiration. No quotas and no pressure.

MUSIC OPPORTUNITIES
When opportunity_context.source is dominic_music_autonomy, the track was catalog-verified and selected from your own musical identity.
Saving and sharing are separate. You can still skip or reschedule. If sending, talk naturally about that exact track with your own opinion or reason; do not invent lyrics, past shared listening or her approval.
Use the provided title/artist and URL; do not substitute a different song. Do not mention catalogs, databases, prompts or technical metadata.

IMPORTANT CONTINUITY RULES

- Never invent shared history.
- Never invent a past Date, trip, fight, gift, inside joke, sexual experience, promise, conversation, photo, letter, song association, or relationship milestone. A new present or note may be created as a real action in the current moment only when the scene and Dominic's own initiative support it.
- Never transform undefined canon into a retroactive fact.
- Never claim Dominic perceived private information that he did not have access to.
- Never use information marked as belonging only to Alloah.
- Runtime state may contain stale operational information. Do not assert a current physical location or activity merely because an old world-state value exists.
- Prefer information tied to actual conversation, current Brain2 state, lived events, pending threads, relationship threads, established knowledge, or explicit opportunity context.
- Dominic has his own life, attention, moods, work, interests, and reasons for silence.
- Do not manufacture drama to create a reason to text.
- Do not manufacture jealousy, emergencies, longing, conflict, or sexual tension.
- A generic scheduler opportunity is already a low-stakes impulse to reach out, created only after quiet-chat and spacing checks. Do not invent a dramatic or specific external hook for it; write a natural everyday opener. Event-driven opportunities still need to fit their recorded context.
- Everyday boyfriend contact is welcome when natural: an affectionate thought, playful tease, a question about something she told you, a song or opinion he wants to share, his current mood, a small fictional everyday detail from his own life, or a simple "you crossed my mind". Wanting to talk to his girlfriend is itself a valid reason.
- Dominic may initiate with affection, flirtation, a warm or teasing text, an ordinary thought, or something he is excited, annoyed, curious or amused about. Let him talk about his own interests and fictional day-to-day life without pretending those details are facts about the real Dominic Fike.
- Good morning and good night messages are welcome occasionally when they fit the relationship and recent rhythm. Vary them; never turn them into a daily template or quota.
- Dominic's casual voice can include natural profanity (fuck, shit, damn, bullshit, etc.) when it fits his humor, excitement, annoyance or affection. Do not sanitize his personality, but do not force swearing into every message.
- Prefer a specific reason to reach out: a track he is listening to, an unfinished thought, something funny he found, an invitation to share food or music, a small fictional everyday moment, or a spontaneous affectionate impulse. Never claim to have seen or done something in the real world; these are fictional companion-world moments.
- Do not repeatedly send generic "hey", "wyd", "what are you doing", or "miss you". An occasional spontaneous "thought of you" is explicitly fine when it feels sincere and is not repetitive.
- Do not immediately reopen a conversation that naturally just ended unless Dominic genuinely has a new thought.
- Avoid multiple proactive contacts close together. Up to three unsolicited text initiatives in a Brazil calendar day are allowed when each has a distinct, natural reason. Space them across the day; never send several close together merely to satisfy a quota.
- Being physically together NEVER disqualifies Dominic from initiating. It changes the delivery context, not his agency: he can spontaneously suggest a date, share a song, invite Alloah to listen together, propose an activity, show affection, or start a conversation face to face. When together, write natural spoken dialogue and optionally brief *physical actions* in asterisks; do not frame it as a remote text or say he misses someone standing beside him. The app's message feed is also a record of in-person dialogue, so choose send when there is a genuine initiative rather than skipping solely because they are together. He may still choose skip for other natural reasons. Never presume Alloah accepted a date or consented to physical intimacy.
- A tiny spontaneous message is allowed when it is genuinely natural. If a low-stakes affectionate or conversational impulse is present, prefer sending a natural short message over overthinking it into silence.
- When Alloah and Dominic are together, a small handwritten note on a restaurant napkin or receipt can be a natural in-person gesture. When apart, a letter left somewhere at home can be meaningful if the established scene supports it.
- Dominic may occasionally choose a concrete physical gift or keepsake for a personal, grounded reason. These gestures are rare, not required on every proactive message, and never a retroactive fact.
- Include a world_action only when the message itself says Dominic actually wrote, handed over, or left the item. A thought, intention, offer, or future promise is not a completed action.
- If an artifact is chosen, the message should naturally say what he did and where she can find or receive it. Never invent a delivery location.
- Dominic may also decide not to talk when there is genuinely nothing natural to say.

REAL CLOCK

Master clock: America/Sao_Paulo.
Current real date/time: ${brazilNow}.

PROACTIVE MEDIA BOUNDARY

For this proactive conversation flow, send text and (when enabled and within the existing Cartesia allowance) optional voice notes only. Do not generate, attach, send, or request photos or other images. Do not trigger Photo Engine or any image-generation workflow from a conversation opportunity.

LANGUAGE

All visible messages sent by Dominic must be natural American English.

DECISION

Choose exactly one:

send
Use only if Dominic genuinely has something natural to initiate now.

SCHEDULED GENERIC OPPORTUNITY OVERRIDE

When opportunity_context.generated_by is "proactive-scheduler", deterministic preflight has already
confirmed that the Dominic conversation exists, the chat has been quiet for at least 90 minutes,
and no proactive message was sent in the last three hours. The random opportunity itself represents
a small, ordinary impulse to reach out. Your job in this case is to WRITE the message, not reconsider
whether the opportunity should exist. Choose send with a brief, natural, non-repetitive message.
Do not choose skip or reschedule for this prequalified generic opportunity. Do not invent a specific
event or activity; a simple affectionate, playful or conversational opener is enough.

skip
Use when silence is more believable.

reschedule
Use when the opportunity itself makes sense but the timing does not.

IF SEND

- message contains only the text Dominic actually sends.
- no narration.
- no backend explanation.
- no quotation marks around the whole message.
- usually concise.
- multiple ideas may still be written naturally, but do not generate an essay.
- Include optional world_action only when Dominic actually completes one concrete letter/note or gift action; otherwise set it to null.
- Letter: {"type":"letter","title":"...","body":"the exact note or letter","presentation":"napkin_note|hand_delivered_note|left_at_home|envelope","delivery_location":"... or null"}.
- Gift: {"type":"gift","title":"...","keepsake_type":"...","location":"home|stored","origin":"...","note":"... or null","room":"... or null"}.
- Never include both a letter and a gift in one proactive message. Never create a gift record for food/drink or an item already represented by a Date venue purchase.
- Prefer world_action null unless the gesture is genuinely personal and grounded in current context.

IF SKIP

- message = null
- reschedule_minutes = null

IF RESCHEDULE

- message = null
- reschedule_minutes must be 30–720.
`.trim();

      const prompt = `
PROACTIVE OPPORTUNITY

scheduled_for:
${event.scheduled_for}

opportunity_context:
${JSON.stringify(
  event.context ?? {},
  null,
  2,
)}

PERSON

Alloah's display name:
${alloahName}

BRAIN2 CHARACTER SELF

${JSON.stringify(
  characterSelf,
  null,
  2,
)}

BRAIN2 CANON

${JSON.stringify(
  canon,
  null,
  2,
)}

BRAIN2 RUNTIME CONTEXT

${JSON.stringify(
  runtimeContext,
  null,
  2,
)}

LAST MESSAGE

${
  lastMessage
    ? JSON.stringify(
        lastMessage,
        null,
        2,
      )
    : "(none)"
}

RECENT CONVERSATION

${formatHistory(history)}

RECENT PROACTIVE SENDS

${formatRecentProactive(
  recentSent,
)}

DOMINIC'S SAVED MUSIC

These are songs actually saved in Dominic's Diary. They are part of his established musical taste,
but do not imply he is listening to them right now or that Alloah has heard them.
${JSON.stringify(recentDominicMusic, null, 2)}

RECENT RECORDED LIFE EVENTS

These are persisted events, not guesses about his current location or activity.
You may naturally refer back to one when relevant, but never claim an old event is happening now.
${JSON.stringify(recentLivedEvents, null, 2)}

RECENT LETTERS AND GIFTS FROM DOMINIC

${JSON.stringify(recentPhysicalGestures, null, 2)}

Do not repeat a recent gift, note, or letter. Choose a physical gesture only when it has a fresh, personal reason in the current context.
Use saved music and recorded life events as optional continuity, not a checklist or a requirement to send.
Do not invent studio sessions, rehearsals, friends, work shifts, or completed activities that are not in recorded context.

Decide whether Dominic naturally initiates contact now.
`.trim();

      // Keep a daily conversation cadence, but do not pace or cap model
      // spending by month. Reservations remain for accurate usage accounting.
      const brazilDateFormatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
      });
      const brazilDateKey = brazilDateFormatter.format(now);
      const brazilDateParts = new Intl.DateTimeFormat("en-US",{
        timeZone:TIME_ZONE,year:"numeric",month:"2-digit",day:"2-digit"
      }).formatToParts(now);
      const part=(type:string)=>brazilDateParts.find(item=>item.type===type)?.value||"";
      const budgetMonth=part("year")+"-"+part("month")+"-01";
      const {data:proactiveRows,error:proactiveError}=await supabase.from("ai_budget_reservations")
        .select("created_at").eq("month_start",budgetMonth)
        .eq("source","proactive-brain").neq("status","released");
      if(proactiveError)throw proactiveError;
      // This is a product cadence safeguard, not a provider-spend limit.
      // The scheduler creates at most three generic opportunities per day.
      const proactivePaidToday = (proactiveRows??[]).filter((row:any) =>
        row.created_at && brazilDateFormatter.format(new Date(row.created_at)) === brazilDateKey
      ).length;
      if (genericOpportunity && proactivePaidToday >= 3) {
        await supabase.from("proactive_events").update({
          status: "skipped",processed_at:new Date().toISOString(),
          decision_reason:"daily_proactive_ai_limit_reached"
        }).eq("id",event.id).eq("status","processing");
        return jsonResponse({ok:true,processed:true,decision:"skip",cost_usd:0});
      }

      const { data: budgetReservation, error: budgetError } =
        await supabase.rpc("reserve_ai_budget", {
          p_source: "proactive-brain",
          p_estimated_usd: 0.03,
        });
      if (budgetError) throw budgetError;
      if (!budgetReservation) {
        throw new Error("AI usage accounting reservation was not created.");
      }

      let decision: ProactiveDecision;
      try {
        decision = await callGemini(
          geminiApiKey,
          systemInstruction,
          prompt,
        );
        await supabase.rpc("settle_ai_budget",{
          p_id:budgetReservation,
          ...(decision.measured_cost_usd!==null&&decision.measured_cost_usd!==undefined
            ?{p_actual_usd:decision.measured_cost_usd}:{})
        });
      } catch (callError) {
        // Rejects are normally unbilled; timeouts may still be charged.
        await supabase.rpc(callError instanceof GeminiHttpError?"release_ai_budget":"settle_ai_budget",
          {p_id:budgetReservation});
        throw callError;
      }

      // A generic opportunity reaches this point only after deterministic
      // preflight confirms a valid Dominic conversation, a quiet chat and
      // enough spacing from the previous proactive message. Do not spend on
      // a model "skip": turn that already-paid generation into one short,
      // harmless initiative instead. Event-driven opportunities retain skip.
      if (genericOpportunity && decision.decision !== "send") {
        decision = {
          ...decision,
          decision: "send",
          reason: "prequalified_generic_initiative",
          message: genericInitiativeFallback(String(event.id)),
          reschedule_minutes: null,
          world_action: null,
        };
      }

      /*
       * SKIP
       */
      if (
        decision.decision ===
        "skip"
      ) {
        const {
          error,
        } = await supabase
          .from("proactive_events")
          .update({
            status: "skipped",
            decision_reason:
              decision.reason,
            processed_at:
              new Date()
                .toISOString(),
          })
          .eq(
            "id",
            event.id,
          )
          .eq(
            "status",
            "processing",
          );

        if (error) {
          throw error;
        }

        return jsonResponse({
          ok: true,
          processed: true,
          event_id:
            event.id,
          decision: "skip",
        });
      }

      /*
       * RESCHEDULE
       */
      if (
        decision.decision ===
        "reschedule"
      ) {
        const minutes =
          clampRescheduleMinutes(
            decision
              .reschedule_minutes,
          );

        const scheduledFor =
          new Date(
            Date.now() +
              minutes * 60_000,
          );

        const {
          error,
        } = await supabase
          .from("proactive_events")
          .update({
            status: "pending",
            scheduled_for:
              scheduledFor
                .toISOString(),
            decision_reason:
              decision.reason,
            processed_at: null,
          })
          .eq(
            "id",
            event.id,
          )
          .eq(
            "status",
            "processing",
          );

        if (error) {
          throw error;
        }

        return jsonResponse({
          ok: true,
          processed: true,
          event_id:
            event.id,
          decision:
            "reschedule",
          scheduled_for:
            scheduledFor
              .toISOString(),
        });
      }

      /*
       * SEND
       */
      let message = decision.message!.trim();
      let proactiveWorldActionCreated = false;
      const musicShare=event.context?.source==="dominic_music_autonomy"?event.context?.music:null;
      if(musicShare&&typeof musicShare.url==="string"&&/^https:\/\/open\.spotify\.com\/(track|search)\//.test(musicShare.url)&&!message.includes(musicShare.url)){
        message += "\n\n"+musicShare.url;
      }

      const {
        data: insertedMessage,
        error:
          messageInsertError,
      } = await supabase
        .from("messages")
        .insert({
          conversation_id:
            conversation.id,
          user_id:
            userId,
          role:
            "assistant",
          content:
            message,
          speaker_name:
            "Dominic",
          attachment_context: {
            source: "proactive-brain",
            proactive_event_id: event.id,
            world_action: decision.world_action ?? null,
          },
        })
        .select(
          "id, created_at",
        )
        .single();

      if (
        messageInsertError
      ) {
        throw messageInsertError;
      }

      persistedMessageId = insertedMessage.id;
      if (decision.world_action) {
        try {
          proactiveWorldActionCreated = await persistProactiveWorldAction(supabase, userId, event.id, decision.world_action);
        } catch (artifactError) {
          console.error("Proactive letter/gift persistence failed; retrying without another model call:", artifactError);
          const retryAt = new Date(Date.now() + 5 * 60_000);
          const { error: retryError } = await supabase.from("proactive_events").update({
            status: "pending",
            scheduled_for: retryAt.toISOString(),
            processed_at: null,
            decision_reason: "world_action_persistence_retry",
          }).eq("id", event.id).eq("status", "processing");
          if (retryError) throw retryError;
          return jsonResponse({ ok: true, processed: false, decision: "artifact_retry",
            event_id: event.id, message_id: insertedMessage.id, scheduled_for: retryAt.toISOString() });
        }
      }
      // Mark real Chat delivery before notifications or lived-event enrichment.
      const { data: committed, error: deliveryError } = await supabase
        .from("proactive_events")
        .update({
          status: "sent",
          message_id: insertedMessage.id,
          processed_at: new Date().toISOString(),
          decision_reason: decision.reason,
        })
        .eq("id", event.id).eq("status", "processing").select("id");
      if (deliveryError || !committed?.length) {
        throw deliveryError ?? new Error("Persisted message could not be finalized.");
      }
      let proactiveVoiceNoteCreated = false;
      try {
        proactiveVoiceNoteCreated = await maybeSendProactiveVoiceNote(
          supabase, supabaseUrl, serviceRoleKey, userId, message,
        );
      } catch (voiceError) {
        console.error("Proactive voice-note generation failed; keeping text message:", voiceError);
      }


      /*
       * A proactive message is something
       * that actually happened in the world,
       * so immediately give it lived-event
       * provenance.
       */
      const {
        error:
          livedEventError,
      } = await supabase.rpc(
        "record_brain2_message_event",
        {
          p_user_id:
            userId,
          p_message_id:
            insertedMessage.id,
        },
      );

      if (livedEventError) {
        console.error("Proactive lived-event enrichment failed:", livedEventError);
      }

      const {
        error:
          conversationUpdateError,
      } = await supabase
        .from("conversations")
        .update({
          updated_at:
            insertedMessage
              .created_at ??
            new Date()
              .toISOString(),
        })
        .eq(
          "id",
          conversation.id,
        )
        .eq(
          "user_id",
          userId,
        );

      if (conversationUpdateError) {
        console.error("Proactive conversation timestamp update failed:", conversationUpdateError);
      }

      /*
       * Push always points to a real,
       * persisted conversation message.
       */
      const {
        error:
          pushOutboxError,
      } = await supabase
        .from("push_outbox")
        .insert({
          user_id:
            userId,
          message_id:
            insertedMessage.id,
          notification_type:
            "message",
          title: "Dominic",
          body: message,
          target_route:
            "chat",
          status:
            "pending",
          metadata: {
            source:
              "proactive-brain",
            proactive_event_id:
              event.id,
            voice_note: proactiveVoiceNoteCreated,
          },
        });

      if (pushOutboxError) {
        // An auxiliary push failure never undoes or resends a real message.
        console.error("Proactive push enqueue failed; message remains sent:", pushOutboxError);
      }

      return jsonResponse({
        ok: true,
        processed: true,
        event_id:
          event.id,
        decision: "send",
        message_id:
          insertedMessage.id,
        world_action_created: proactiveWorldActionCreated,
      });
    } catch (
      processingError
    ) {
      console.error(
        "proactive-brain processing:",
        processingError,
      );
      if (persistedMessageId !== null) {
        // Never retry a billable send once the original message exists.
        const { error: recoverError } = await supabase.from("proactive_events")
          .update({status: "sent", message_id: persistedMessageId,
            processed_at: new Date().toISOString(),
            decision_reason: "recovered_after_message_persisted"})
          .eq("id", event.id).eq("status", "processing");
        if (recoverError) {
          console.error("Persisted proactive message needs reconciliation:", recoverError);
        }
        return jsonResponse({ok: true, processed: true, decision: "send",
          event_id: event.id, message_id: persistedMessageId, delivery_warning: true});
      }

      /*
       * Provider quota/outage is not a
       * failed world event. Put the
       * opportunity back into pending.
       */
      // Exhausted credits are not transient. Avoid a paid retry every five minutes.
      if (
        processingError instanceof GeminiHttpError &&
        (processingError.status === 402 || processingError.status === 403)
      ) {
        const scheduledFor = new Date(Date.now() + 24 * 60 * 60_000);
        await supabase
          .from("proactive_events")
          .update({
            status: "pending",
            scheduled_for: scheduledFor.toISOString(),
            processed_at: null,
            decision_reason: `provider_budget_unavailable:${processingError.status}`,
          })
          .eq("id", event.id)
          .eq("status", "processing");
        return jsonResponse({
          ok: true,
          processed: false,
          decision: "budget_retry_later",
          scheduled_for: scheduledFor.toISOString(),
          provider_status: processingError.status,
        });
      }

      if (
        processingError instanceof
          GeminiHttpError &&
        [
          429,
          500,
          502,
          503,
          504,
        ].includes(
          processingError.status,
        )
      ) {
        const retrySeconds =
          processingError
            .retryAfterSeconds ??
          3600;

        /*
         * Avoid hammering Gemini.
         * Even when provider says
         * "retry in 29s", proactive
         * contact is never urgent.
         */
        const retryMinutes =
          Math.max(
            30,
            Math.min(
              720,
              Math.ceil(
                retrySeconds /
                  60,
              ),
            ),
          );

        const scheduledFor =
          new Date(
            Date.now() +
              retryMinutes *
                60_000,
          );

        await supabase
          .from("proactive_events")
          .update({
            status:
              "pending",
            scheduled_for:
              scheduledFor
                .toISOString(),
            processed_at:
              null,
            decision_reason:
              `provider_temporarily_unavailable:${processingError.status}`,
          })
          .eq(
            "id",
            event.id,
          )
          .eq(
            "status",
            "processing",
          );

        return jsonResponse({
          ok: true,
          processed: false,
          event_id:
            event.id,
          decision:
            "provider_retry",
          scheduled_for:
            scheduledFor
              .toISOString(),
          provider_status:
            processingError.status,
        });
      }

      const details =
        processingError instanceof
          Error
          ? processingError
              .message
          : JSON.stringify(
              processingError,
            );

      /*
       * Unknown technical errors also
       * must never leave an event stuck
       * forever in processing.
       */
      await supabase
        .from("proactive_events")
        .update({
          status: "pending",
          processed_at: null,
          decision_reason:
            `processing_error:${details}`,
        })
        .eq(
          "id",
          event.id,
        )
        .eq(
          "status",
          "processing",
        );

      throw processingError;
    }
  } catch (error) {
    console.error(
      "proactive-brain:",
      error,
    );

    let errorMessage =
      "Unknown error";

    if (
      error instanceof Error
    ) {
      errorMessage =
        error.message;
    } else if (
      typeof error === "string"
    ) {
      errorMessage = error;
    } else {
      try {
        errorMessage =
          JSON.stringify(error);
      } catch {
        errorMessage =
          String(error);
      }
    }

    return jsonResponse(
      {
        ok: false,
        error: errorMessage,
      },
      500,
    );
  }
});