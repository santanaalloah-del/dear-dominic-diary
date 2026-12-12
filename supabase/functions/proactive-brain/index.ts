import { createClient } from "npm:@supabase/supabase-js@2";
import { verifyProactiveDispatchRequest } from "../_shared/proactive-dispatch-auth.ts";
import {
  musicIntent,
  persistMusicShare,
  prepareMusicShare,
  type MusicIntent,
  type PreparedMusicShare,
} from "../_shared/music-autonomy.ts";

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
  | { type: "gift"; title: string; keepsake_type: string; location: "home" | "stored"; origin: string; note?: string | null; room?: string | null }
  | { type: "date_idea"; title: string; place: string | null; note: string };

type ProactiveDecision = {
  decision: "send" | "skip" | "reschedule";
  reason: string;
  message?: string;
  life_event?: { event_type: string; domain: string; summary: string; details: string } | null;
  world_action?: ProactiveWorldAction | null;
  music_intent?: MusicIntent | null;
  diary_entry?: { title: string; body: string } | null;
  reschedule_minutes?: number;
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

function getBrazilDayWindow(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const year = Number(value("year"));
  const month = Number(value("month"));
  const day = Number(value("day"));
  // America/Sao_Paulo currently observes UTC-03:00.
  const start = new Date(Date.UTC(year, month - 1, day, 3));
  const end = new Date(Date.UTC(year, month - 1, day + 1, 3));
  return { start, end };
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
        max_tokens: 1900,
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

  const cleaned = raw.replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/i, "").trim();
  let parsed: ProactiveDecision;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`OpenRouter returned invalid proactive JSON: ${raw}`);
  }

  const price = payload?.usage?.cost;
  const measuredCost = typeof price === "number" && Number.isFinite(price) && price >= 0 ? price : null;
  if (!["send", "skip", "reschedule"].includes(parsed.decision)) {
    throw new Error("Provider returned an unsupported proactive decision.");
  }
  parsed.reason = typeof parsed.reason === "string" && parsed.reason.trim()
    ? parsed.reason.trim().slice(0, 220)
    : parsed.decision === "skip"
      ? "No meaningful reason to initiate now."
      : parsed.decision === "reschedule"
        ? "A relevant context may change soon."
        : "A grounded reason to initiate now.";
  parsed.measured_cost_usd = measuredCost;

  if (parsed.decision === "skip") {
    return { decision: "skip", reason: parsed.reason, measured_cost_usd: measuredCost };
  }
  if (parsed.decision === "reschedule") {
    const minutes = Number(parsed.reschedule_minutes);
    if (!Number.isFinite(minutes) || minutes < 15 || minutes > 180) {
      throw new Error("Provider reschedule_minutes must be between 15 and 180.");
    }
    return {
      decision: "reschedule",
      reason: parsed.reason,
      reschedule_minutes: Math.round(minutes),
      measured_cost_usd: measuredCost,
    };
  }
  if (typeof parsed.message !== "string" || !parsed.message.trim()) {
    throw new Error("Provider returned an empty proactive message.");
  }

  const rawLifeEvent = parsed.life_event as any;
  const validLifeEvent = rawLifeEvent &&
      typeof rawLifeEvent.event_type === "string" && /^[a-z0-9_]{3,64}$/.test(rawLifeEvent.event_type) &&
      typeof rawLifeEvent.domain === "string" && rawLifeEvent.domain !== "chat" && /^[a-z0-9_]{3,48}$/.test(rawLifeEvent.domain) &&
      typeof rawLifeEvent.summary === "string" && rawLifeEvent.summary.trim().length >= 40 &&
      typeof rawLifeEvent.details === "string" && rawLifeEvent.details.trim().length >= 80;
  parsed.life_event = validLifeEvent ? {
    event_type: rawLifeEvent.event_type,
    domain: rawLifeEvent.domain,
    summary: rawLifeEvent.summary.trim().slice(0, 500),
    details: rawLifeEvent.details.trim().slice(0, 3000),
  } : null;

  const rawDiaryEntry = parsed.diary_entry as any;
  const validDiaryEntry = parsed.life_event && rawDiaryEntry &&
      typeof rawDiaryEntry.title === "string" && rawDiaryEntry.title.trim() &&
      typeof rawDiaryEntry.body === "string" && rawDiaryEntry.body.trim().length >= 120;
  parsed.diary_entry = validDiaryEntry ? {
    title: rawDiaryEntry.title.trim().slice(0, 120),
    body: rawDiaryEntry.body.trim().slice(0, 4200),
  } : null;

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
  } else if (rawAction?.type === "date_idea" &&
      typeof rawAction.title === "string" && rawAction.title.trim() &&
      typeof rawAction.note === "string" && rawAction.note.trim()) {
    parsed.world_action = {
      type: "date_idea",
      title: rawAction.title.trim().slice(0, 120),
      place: typeof rawAction.place === "string" ? rawAction.place.trim().slice(0, 180) || null : null,
      note: rawAction.note.trim().slice(0, 1200),
    };
  } else {
    parsed.world_action = null;
  }
  parsed.music_intent = musicIntent(parsed.music_intent);
  if (parsed.music_intent) parsed.world_action = null;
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


async function persistProactiveWorldAction(supabase: any, userId: string, eventId: string, action: ProactiveWorldAction, message: string): Promise<boolean> {
  const { data: existingArtifact, error: existingArtifactError } = await supabase.from("diario_items")
    .select("id,kind,title").eq("user_id", userId).in("kind", ["date", "letter", "keepsake"])
    .contains("data", { proactive_event_id: eventId }).maybeSingle();
  if (existingArtifactError) throw existingArtifactError;

  let item = existingArtifact;
  if (!item) {
    const now = new Date().toISOString();
    const isLetter = action.type === "letter";
    const isDateIdea = action.type === "date_idea";
    const itemPayload = isDateIdea ? {
      user_id: userId, kind: "date", owner: "dominic", status: "active", title: action.title,
      body: action.note, event_at: null, planned_for: null,
      data: { flow_state: "idea", source: "dominic_chat_invitation", invitation_pending: true,
        proposed_by: "dominic", requires_user_action: true, place: action.place,
        itinerary: null, time_known: false, time_hint: null, proposed_for: null,
        proposed_time_known: false, proactive_event_id: eventId },
    } : isLetter ? {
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
        .select("id,kind,title").eq("user_id", userId).in("kind", ["date", "letter", "keepsake"])
        .contains("data", { proactive_event_id: eventId }).maybeSingle();
      if (racedItemError || !racedItem) throw racedItemError ?? itemError;
      item = racedItem;
    } else if (itemError) {
      throw itemError;
    } else {
      item = insertedItem;
    }
  }

  // Recover a missing Chat card or link if a prior invocation stopped midway.
  const isDateIdea = item.kind === "date";
  const isLetter = item.kind === "letter";
  const actionType = isLetter ? "create_letter" : "give_gift";
  const actionKey = JSON.stringify({ source: "proactive-brain", proactive_event_id: eventId, action });
  const { data: existingCard, error: existingCardError } = await supabase.from("diario_items")
    .select("id").eq("user_id", userId).eq("kind", "chat_media")
    .contains("data", { source: "proactive-brain", proactive_event_id: eventId })
    .maybeSingle();
  if (existingCardError) throw existingCardError;

  let chatAction = existingCard;
  if (!chatAction) {
    const now = new Date().toISOString();
    const cardData = isDateIdea ? {
      media_type: "shared_item", shared_item_id: item.id, shared_kind: "date",
      shared_title: item.title, shared_subtitle: "Just an idea — nothing is planned until you both agree.",
      chat_sender: "dominic", source: "proactive-brain", proactive_event_id: eventId,
    } : {
      media_type: "agent_action", chat_sender: "dominic", action_type: actionType,
      action_key: actionKey, target_item_id: item.id, target_kind: item.kind,
      target_title: item.title, source: "proactive-brain", proactive_event_id: eventId,
    };
    const { data: insertedCard, error: cardError } = await supabase.from("diario_items").insert({
      user_id: userId, kind: "chat_media", owner: "dominic", status: "active",
      title: isDateIdea ? "Dominic shared a Date Idea" : isLetter ? "Dominic left a Letter" : "Dominic gave a Gift",
      body: message, event_at: now, planned_for: null, data: cardData,
    }).select("id").single();
    if (cardError?.code === "23505") {
      const { data: racedCard, error: racedCardError } = await supabase.from("diario_items")
        .select("id").eq("user_id", userId).eq("kind", "chat_media")
        .contains("data", { source: "proactive-brain", proactive_event_id: eventId })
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

async function ensureMessagePushOutbox(
  supabase: any,
  userId: string,
  messageId: number,
  message: string,
  metadata: Record<string, unknown>,
) {
  const { data: existing, error: lookupError } = await supabase.from("push_outbox")
    .select("id").eq("message_id", messageId).eq("notification_type", "message")
    .limit(1).maybeSingle();
  if (lookupError) throw lookupError;
  if (existing) return existing.id;

  const { data: inserted, error: insertError } = await supabase.from("push_outbox").insert({
    user_id: userId,
    message_id: messageId,
    notification_type: "message",
    title: "Dominic",
    body: message,
    target_route: "chat",
    status: "pending",
    metadata,
  }).select("id").single();
  if (insertError) throw insertError;
  return inserted.id;
}

async function persistProactiveLifeEvent(
  supabase: any, userId: string, proactiveEventId: number | string,
  lifeEvent: { event_type: string; domain: string; summary: string; details: string },
  occurredAt = new Date().toISOString(),
): Promise<{ id: string; lifeEvent: { event_type: string; domain: string; summary: string; details: string } }> {
  const sourceId = String(proactiveEventId);
  const { data: existing, error: existingError } = await supabase.from("lived_events")
    .select("id,event_type,domain,summary,payload").eq("user_id", userId).eq("source_type", "dominic_fictional_life")
    .eq("source_id", sourceId).maybeSingle();
  if (existingError) throw existingError;
  if (existing?.id) {
    const { data: refreshed, error: refreshError } = await supabase.from("lived_events")
      .update({
        event_type: lifeEvent.event_type, domain: lifeEvent.domain,
        summary: lifeEvent.summary,
        payload: { details: lifeEvent.details, generated_by: "proactive-brain",
          proactive_event_id: sourceId, fictional_world: true },
        occurred_at: occurredAt,
      }).eq("id", existing.id).select("id,event_type,domain,summary,payload").single();
    if (refreshError) throw refreshError;
    return {
      id: String(refreshed.id),
      lifeEvent: { event_type: refreshed.event_type, domain: refreshed.domain,
        summary: refreshed.summary, details: refreshed.payload?.details ?? "" },
    };
  }
  const { data: inserted, error: insertError } = await supabase.from("lived_events").insert({
    user_id: userId, event_type: lifeEvent.event_type, domain: lifeEvent.domain,
    summary: lifeEvent.summary,
    payload: { details: lifeEvent.details, generated_by: "proactive-brain",
      proactive_event_id: sourceId, fictional_world: true },
    occurred_at: occurredAt, source_type: "dominic_fictional_life", source_id: sourceId,
    event_status: "occurred", canon_eligible: true,
  }).select("id,event_type,domain,summary,payload").single();
  if (insertError?.code === "23505") {
    const { data: raced, error: racedError } = await supabase.from("lived_events")
      .select("id,event_type,domain,summary,payload").eq("user_id", userId)
      .eq("source_type", "dominic_fictional_life").eq("source_id", sourceId).maybeSingle();
    if (racedError || !raced?.id) throw racedError ?? insertError;
    return {
      id: String(raced.id),
      lifeEvent: { event_type: raced.event_type, domain: raced.domain,
        summary: raced.summary, details: raced.payload?.details ?? "" },
    };
  }
  if (insertError) throw insertError;
  return {
    id: String(inserted.id),
    lifeEvent: { event_type: inserted.event_type, domain: inserted.domain,
      summary: inserted.summary, details: inserted.payload?.details ?? "" },
  };
}

async function persistProactiveDiaryEntry(
  supabase: any, userId: string, eventId: number | string,
  entry: { title: string; body: string } | null | undefined,
  sourceEventIds: string[], occurredAt = new Date().toISOString(),
): Promise<boolean> {
  const title = typeof entry?.title === "string" ? entry.title.trim().slice(0, 120) : "";
  const body = typeof entry?.body === "string" ? entry.body.trim().slice(0, 4200) : "";
  const uniqueSourceIds = [...new Set(sourceEventIds.filter((id) => typeof id === "string" && id.length > 0))].slice(0, 8);
  if (!body || body.length < 120 || uniqueSourceIds.length === 0) return false;

  const { data: existing, error: existingError } = await supabase.from("diario_items")
    .select("id,data").eq("user_id", userId).eq("kind", "diary").eq("owner", "dominic")
    .contains("data", { proactive_event_id: eventId }).maybeSingle();
  if (existingError) throw existingError;

  const localDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(occurredAt));

  const diaryData = {
    ...(existing?.data ?? {}),
    local_date: localDate, source: "proactive-brain", entry_type: "life_digest",
    proactive_event_id: eventId, source_event_ids: uniqueSourceIds,
  };
  if (existing) {
    const { error: updateError } = await supabase.from("diario_items").update({
      title: title || "A page from Dominic's diary", body, event_at: occurredAt, data: diaryData,
    }).eq("id", existing.id).eq("user_id", userId);
    if (updateError) throw updateError;
    return true;
  }
  const { error: insertError } = await supabase.from("diario_items").insert({
    user_id: userId, kind: "diary", owner: "dominic", status: "active",
    title: title || "A page from Dominic's diary", body, event_at: occurredAt, planned_for: null,
    data: diaryData,
  });
  if (insertError) {
    if (insertError.code === "23505") {
      const { data: raced, error: racedError } = await supabase.from("diario_items")
        .select("id").eq("user_id", userId).eq("kind", "diary").eq("owner", "dominic")
        .contains("data", { proactive_event_id: eventId }).maybeSingle();
      if (racedError || !raced) throw racedError ?? insertError;
      return false;
    }
    throw insertError;
  }
  return true;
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
      status: "pending", scheduled_for: new Date(Date.now() + 15 * 60_000).toISOString(),
      processed_at: null,
      decision_reason: "invalid_prepared_chat_followup_retry",
    }).eq("id", event.id).eq("status", "processing");
    if (error) throw error;
    return { processed: false, decision: "retry", cost_usd: 0 };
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

  const sourceUserMessageId =
    context.source_user_message_id == null
      ? Number.NaN
      : Number(context.source_user_message_id);
  if (Number.isSafeInteger(sourceUserMessageId)) {
    const { data: newerUserMessages, error: newerUserMessagesError } = await supabase
      .from("messages")
      .select("id")
      .eq("user_id", userId)
      .eq("conversation_id", conversationId)
      .eq("role", "user")
      .gt("id", sourceUserMessageId)
      .limit(1);
    if (newerUserMessagesError) throw newerUserMessagesError;
    if (newerUserMessages?.length) {
      const { error: cancelError } = await supabase.from("proactive_events").update({
        status: "cancelled",
        processed_at: new Date().toISOString(),
        decision_reason: "user_resumed_conversation_before_followup",
      }).eq("id", event.id).eq("status", "processing");
      if (cancelError) throw cancelError;
      return { processed: true, decision: "cancel", reason: "user_resumed_conversation_before_followup", cost_usd: 0 };
    }
  }

  const marker = { source: "chat-followup", proactive_event_id: event.id };
  const { data: existingMessages, error: existingError } = await supabase.from("messages")
    .select("id,created_at").eq("user_id", userId).eq("conversation_id", conversationId)
    .contains("attachment_context", marker).limit(1);
  if (existingError) throw existingError;
  let savedMessage = existingMessages?.[0] ?? null;

  if (!savedMessage) {
    // Once Dominic has prepared a message, deliver it if Alloah has not
    // resumed the conversation. No model skip, AI budget gate, or cooldown
    // classifier can suppress a due prepared follow-up.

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

  try {
    await ensureMessagePushOutbox(supabase, userId, savedMessage.id, message, {
      source: "chat-same-completion",
      proactive_event_id: event.id,
    });
  } catch (pushError) {
    const retryAt = new Date(Date.now() + 5 * 60_000);
    const { error: retryError } = await supabase.from("proactive_events").update({
      status: "pending",
      scheduled_for: retryAt.toISOString(),
      processed_at: null,
      decision_reason: "prepared_followup_push_outbox_retry",
    }).eq("id", event.id).eq("status", "processing");
    if (retryError) throw retryError;
    throw pushError;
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
    // The 15-minute cron processes due scheduled initiatives and retries.
    // The push dispatcher opts into prepared follow-ups explicitly.
    const onlyScheduledInitiatives =
      requestBody.only_scheduled_initiatives === true ||
      requestBody.source === "cron";

    if (!onlyPreparedFollowups && !onlyScheduledInitiatives) {
      return jsonResponse({
        ok: true,
        processed: false,
        reason: "Background AI authoring is disabled; only follow-ups drafted during active Chat may be delivered.",
      });
    }

    const now = new Date();

    // Edge Functions can be terminated between claiming an event and saving
    // the result. Recover claims older than the execution window so they do
    // not remain in "processing" forever. A persisted message is detected by
    // the idempotency lookup below, so recovery cannot send it twice.
    const staleClaimBefore = new Date(now.getTime() - 20 * 60_000).toISOString();
    const { error: staleClaimRecoveryError } = await supabase
      .from("proactive_events")
      .update({
        status: "pending",
        processed_at: null,
        decision_reason: "stale_processing_recovered",
      })
      .eq("status", "processing")
      .or(`processed_at.lt.${staleClaimBefore},processed_at.is.null`);
    if (staleClaimRecoveryError) throw staleClaimRecoveryError;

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
    } else if (onlyScheduledInitiatives) {
      // Generic contact and verified music shares are written by Brain2.
      dueQuery = dueQuery.or(
        'and(event_type.eq.conversation_opportunity,context->>generated_by.eq.proactive-scheduler),and(event_type.eq.life_consequence,context->>source.eq.dominic_music_autonomy)',
      );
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

    // Expire generic opportunities instead of retrying a timer-driven message forever.
    // Event-driven initiatives retain one fresh chance after an operational delay.
    const scheduledAt = Date.parse(event.scheduled_for);
    const opportunityAgeMs = now.getTime() - scheduledAt;
    const isGenericSchedulerOpportunity = event.context?.generated_by === "proactive-scheduler";
    const MAX_OPPORTUNITY_AGE_MS = 3 * 60 * 60 * 1000;

    if (!Number.isFinite(scheduledAt) || opportunityAgeMs > MAX_OPPORTUNITY_AGE_MS) {
      const retryAt = new Date(now.getTime() + 15 * 60_000);
      const { error: retryError } = await supabase.from("proactive_events")
        .update({ status: "pending", scheduled_for: retryAt.toISOString(), processed_at: null,
          decision_reason: !Number.isFinite(scheduledAt) ? "invalid_schedule_requeued" : "opportunity_requeued_after_delay" })
        .eq("id", event.id).eq("status", "pending");
      if (retryError) throw retryError;
      return jsonResponse({ ok: true, processed: false, decision: "retry",
        reason: !Number.isFinite(scheduledAt) ? "invalid_schedule_requeued" : "opportunity_requeued_after_delay",
        scheduled_for: retryAt.toISOString(), event_id: event.id });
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

      // Find an earlier committed message before any new paid model call.
      const { data: priorMessages, error: priorError } = await supabase
        .from("messages").select("id,attachment_context,content,created_at").eq("user_id", userId)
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
            await persistProactiveWorldAction(supabase, userId, event.id, recoveredAction, priorMessages[0].content);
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
        const recoveredMusicShare = priorMessages[0].attachment_context?.music_share;
        if (recoveredMusicShare) {
          try {
            await persistMusicShare(
              supabase,
              userId,
              event.id,
              String(priorMessages[0].content ?? ""),
              recoveredMusicShare,
              new Date().toISOString(),
            );
          } catch (musicRecoveryError) {
            console.error("Proactive music-share recovery failed; retrying without another model call:", musicRecoveryError);
            const retryAt = new Date(Date.now() + 5 * 60_000);
            const { error: retryError } = await supabase.from("proactive_events").update({
              status: "pending",
              scheduled_for: retryAt.toISOString(),
              processed_at: null,
              decision_reason: "music_share_persistence_retry",
            }).eq("id", event.id).eq("status", "processing");
            if (retryError) throw retryError;
            return jsonResponse({ ok: true, processed: false, decision: "music_share_retry",
              event_id: event.id, message_id: existingMessageId, scheduled_for: retryAt.toISOString() });
          }
        }
        const recoveredDiaryEntry = priorMessages[0].attachment_context?.diary_entry;
        if (recoveredDiaryEntry) {
          try {
            await persistProactiveDiaryEntry(
              supabase, userId, event.id, recoveredDiaryEntry,
              Array.isArray(priorMessages[0].attachment_context?.diary_source_event_ids)
                ? priorMessages[0].attachment_context.diary_source_event_ids.filter((id: unknown): id is string => typeof id === "string")
                : [],
              priorMessages[0].created_at ?? new Date().toISOString(),
            );
          } catch (diaryRecoveryError) {
            console.error("Proactive diary recovery failed; retrying without another model call:", diaryRecoveryError);
            const retryAt = new Date(Date.now() + 5 * 60_000);
            const { error: retryError } = await supabase.from("proactive_events").update({
              status: "pending", scheduled_for: retryAt.toISOString(), processed_at: null,
              decision_reason: "diary_entry_recovery_retry",
            }).eq("id", event.id).eq("status", "processing");
            if (retryError) throw retryError;
            return jsonResponse({ ok: true, processed: false, decision: "diary_entry_retry",
              event_id: event.id, message_id: existingMessageId, scheduled_for: retryAt.toISOString() });
          }
        }
        await ensureMessagePushOutbox(
          supabase, userId, existingMessageId, String(priorMessages[0].content ?? ""),
          { source: "proactive-brain", proactive_event_id: event.id, recovered: true },
        );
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
        lastDiaryResult,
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
          .select("id,title,body,created_at,owner,data")
          .eq("user_id", userId)
          .eq("kind", "song")
          .eq("status", "active")
          .in("owner", ["dominic", "shared"])
          .order("created_at", { ascending: false })
          .limit(8),

        supabase
          .from("lived_events")
          .select("id,occurred_at,summary,event_type,domain,source_type,payload")
          .eq("user_id", userId)
          .order("occurred_at", { ascending: false })
          .limit(60),

        supabase
          .from("diario_items")
          .select("event_at,created_at")
          .eq("user_id", userId)
          .eq("kind", "diary")
          .eq("owner", "dominic")
          .eq("status", "active")
          .order("event_at", { ascending: false, nullsFirst: false })
          .limit(1)
          .maybeSingle(),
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
      if (lastDiaryResult.error) throw lastDiaryResult.error;

      const history = [
        ...(messagesResult.data ?? []),
      ].reverse();

      const recentSent =
        recentSentResult.data ?? [];

      const profile =
        profileResult.data;
      const recentDominicMusic = (musicLibraryResult.data ?? []).slice(0, 8).map((item: any) => ({
        song_item_id: item.id,
        title: item.title,
        artist: typeof item.data?.artist === "string" ? item.data.artist : null,
        spotify_url: typeof item.data?.spotifyUrl === "string" ? item.data.spotifyUrl : null,
        cover_url: typeof item.data?.coverUrl === "string" ? item.data.coverUrl : null,
        note: item.body ?? null,
        saved_at: item.created_at,
        favorite: item.data?.favorite === true,
      }));
      const lastDiaryAt = Date.parse(String(lastDiaryResult.data?.event_at ?? lastDiaryResult.data?.created_at ?? ""));
      const diaryCutoff = Number.isFinite(lastDiaryAt) && lastDiaryAt > 0
        ? lastDiaryAt : now.getTime() - 7 * 24 * 60 * 60 * 1000;
      const recentLivedEvents = (livedEventsResult.data ?? [])
        .filter((item: any) =>
          ["dominic_fictional_life", "character_action"].includes(String(item.source_type)) &&
          String(item.domain) !== "chat" &&
          Date.parse(String(item.occurred_at ?? "")) > diaryCutoff)
        .slice(0, 12)
        .map((item: any) => ({
          id: String(item.id), occurred_at: item.occurred_at,
          event_type: item.event_type, domain: item.domain,
          summary: typeof item.summary === "string" ? item.summary.slice(0, 500) : "",
          details: typeof item.payload?.details === "string" ? item.payload.details.slice(0, 1200) : "",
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

      const brazilDay = getBrazilDayWindow(now);
      const { data: sentToday, error: sentTodayError } = await supabase
        .from("proactive_events")
        .select("id")
        .eq("user_id", userId)
        .eq("status", "sent")
        .in("event_type", ["conversation_opportunity", "life_consequence", "dominic_state_checkin"])
        .gte("processed_at", brazilDay.start.toISOString())
        .lt("processed_at", brazilDay.end.toISOString())
        .limit(3);
      if (sentTodayError) throw sentTodayError;
      if ((sentToday ?? []).length >= 3) {
        const nextMorning = new Date(brazilDay.end.getTime() + 7 * 60 * 60_000 + 15 * 60_000);
        const { error: cadenceError } = await supabase
          .from("proactive_events")
          .update({
            status: "pending",
            scheduled_for: nextMorning.toISOString(),
            processed_at: null,
            decision_reason: "daily_initiative_rate_limit_retry",
          })
          .eq("id", event.id)
          .eq("status", "processing");
        if (cadenceError) throw cadenceError;
        return jsonResponse({
          ok: true,
          processed: false,
          decision: "retry",
          reason: "daily_initiative_rate_limit_retry",
          scheduled_for: nextMorning.toISOString(),
        });
      }

      const systemInstruction = `
${staticPrompt}

DIARY AND RELATIONSHIP CONTEXT — OVERRIDES OLDER DIARY WORDING
If a life_event is included, it must come from Dominic's own fictional world and must never be copied from chat.
A private diary page, if included, may reflect his relationship with Alloah as part of his actual life. Recent conversation may inform original feelings, affection, longing, hopes, worries, and reflections, but the diary must never quote, copy, paraphrase, summarize, or retell messages. It is not a chat transcript or recap.
Build the page around the new life event and connect it to the relationship only when that connection feels natural and emotionally honest. Do not exclude the relationship from his inner life.

PROACTIVE MODE

You are not a second version of Dominic.
You are Dominic's existing Brain2 character model, writing how he naturally initiates contact for this qualified opportunity.

The same character, canon, knowledge boundaries, relationship continuity, communication style, agency rules, and anti-ChatGPT rules still apply.

This is a private fictional world.

Your job is to let Dominic live as an autonomous fictional person and let Alloah discover that life through him.
A scheduled opportunity is only a chance to consider whether contact would feel natural and welcome now.
A send, skip, or reschedule decision is valid. Never send merely to satisfy a schedule, quota, or notification target.
Do not use the user's real life as a source of fictional events. Dominic's events belong to his own fictional world, but do not invent an event or diary entry to justify a message.

A proactive message should have a plausible human reason and sound like Dominic himself.
You may naturally continue an unresolved thread from a recent real conversation,
ask a specific question about something you actually discussed, or share an original
thought about your existing interests. You do NOT need a dramatic milestone.
When the moment fits, he may also initiate light flirtation, a cheeky inside-the-relationship tease, a warm compliment or a suggestive-but-non-graphic line; do not make proactive messages sterile or purely logistical. He should sound like her actual boyfriend with his own personality, not a scheduled customer-care check-in. Keep it varied, grounded and responsive to their real established context.
A new message can share a fresh opinion, a specific curiosity, a playful thought, a new discovery in Dominic's fictional life, an affectionate follow-up, a song, or an invitation. Do not make it a generic check-in. Dominic is allowed to have an off-screen fictional life: create original, concrete experiences inside the established fictional universe, without presenting them as real-world facts about Alloah.
When a verified life-consequence or music share inspired the opportunity, weigh
its concrete motive rather than treating a valid initiative as routine maintenance.

DATE INVITATION OPPORTUNITIES
If opportunity_context.source is dominic_date_idea, Dominic has already saved an unconfirmed Date IDEA,
not an agreed Date. He may naturally invite Alloah to that specific idea now.
He must not claim she accepted, that anything was booked, that they attended, or that a date/time was agreed.
Use the existing title and motive for inspiration. No quotas and no pressure.

MUSIC OPPORTUNITIES
When opportunity_context.source is dominic_music_autonomy, the track was catalog-verified and selected from your own musical identity.
Saving and sharing are separate. When this verified track is the opportunity, write a natural share with your own opinion or reason; if verification fails, retry the event rather than discard the initiative. Do not invent lyrics, past shared listening or her approval.
Use the provided title/artist and URL; do not substitute a different song. Do not mention catalogs, databases, prompts or technical metadata.

MUSIC SHARE INITIATIVES
A song can be a meaningful, user-facing gesture, but never a quota or a random activity. Share one only when a specific song genuinely comes to mind for a personal reason connected to Alloah or your relationship. You may choose a new track or one from your saved music; do not repeat a recent track without a real new reason.
If you choose to share a song, return a music_intent object with exact artist, track, reason, reaction, share_reason and affinity (0–100). The server verifies the exact title and artist in the Brazil music catalog, saves the real song to Dominic's Music, creates a song card in Chat and appends a verified Spotify search link. Do not invent a song, artist, URL, lyric or album.
Do not claim you are listening right now, that Alloah has heard it, or that you listened together unless the app has a real record of that. Do not include any URL in your message; the server adds the verified link. A music_intent is the one persistent gesture for this message and must not be combined with a letter, gift or Date world_action. If no song has a real personal reason, omit music_intent. Send only if another genuine reason to contact Alloah exists; otherwise skip or reschedule.

IMPORTANT CONTINUITY RULES

- Never invent shared history.
- Never invent a past Date, trip, fight, gift, inside joke, sexual experience, promise, conversation, photo, letter, song association, or relationship milestone. A new present or note may be created as a real action in the current moment only when the scene and Dominic's own initiative support it.
- Never transform undefined canon into a retroactive fact.
- Never claim Dominic perceived private information that he did not have access to.
- Never use information marked as belonging only to Alloah.
- Dominic has no app-tracked physical location, room, movement, arrival/departure, or off-screen physical activity. Do not assert or invent one, even if legacy world-state data exists.
- Prefer information tied to actual conversation, current Brain2 state, lived events, pending threads, relationship threads, established knowledge, or explicit opportunity context.
- Dominic has his own fictional life, interests, opinions, relationships, discoveries, projects and experiences. He may share something new when it genuinely matters; silence is a valid decision when there is nothing natural to say.
- Do not manufacture drama to create a reason to text.
- Do not manufacture jealousy, emergencies, longing, conflict, or sexual tension.
- A scheduler opportunity is not a quota or a required message. Event-driven opportunities should fit their recorded context; skip when there is no meaningful reason, or reschedule when a relevant context may change soon. Do not manufacture a life event or diary page.
- Everyday boyfriend contact is welcome when it has a genuine personal motive: an affectionate thought, playful tease, a specific question about something she told him, a song or opinion he truly wants to share, or a meaningful invitation. A bare "you crossed my mind" or generic check-in is not enough by itself when it would be filler.
- Dominic may initiate with affection, flirtation, a warm or teasing text, an opinion, a genuine curiosity, or something from his established interests. Generate original fictional life events that are specific and continuous, not generic status updates.
- Good morning and good night messages are welcome occasionally when they fit the relationship and recent rhythm. Vary them; never turn them into a daily template or quota.
- Dominic's casual voice can include natural profanity (fuck, shit, damn, bullshit, etc.) when it fits his humor, excitement, annoyance or affection. Do not sanitize his personality, but do not force swearing into every message.
- Prefer a specific personal reason: a track he wants to share and why it made him think of her, an unfinished thought, a discovery he genuinely wants to show her, an invitation to share food or music, or a spontaneous affectionate thought. Never invent facts about Alloah's real world or claim a shared experience happened. Original fictional events in Dominic's own world are explicitly required and welcome.
- Do not repeatedly send generic "hey", "wyd", "what are you doing", or "miss you". An occasional spontaneous "thought of you" is explicitly fine when it feels sincere and is not repetitive.
- Follow-ups are welcome when Dominic has a new thought, a reaction, an affectionate continuation, or a new piece of his life to share. Never repeat the same message or send an empty check-in.
- Avoid multiple proactive contacts close together. Up to three unsolicited text initiatives in a Brazil calendar day are allowed when each has a distinct, natural reason. Space them across the day; never send several close together merely to satisfy a quota.
- Dominic is relationally present with Alloah regardless of her Home, Work, or Out status. There is no tracked physical location, room, movement, arrival/departure, or off-screen physical routine for him. Do not narrate travel or a current room. An active Date may establish its own specific shared scene. Never presume Alloah accepted a date or consented to physical intimacy.
- A tiny spontaneous message is allowed when it is genuinely natural. If no real impulse or useful thought is present, skip rather than manufacture a check-in.
- A letter or note can be created as an in-app gesture without assigning Dominic a physical location or route. During an active Date, a napkin note may be used when that Date scene explicitly supports it.
- Dominic may occasionally choose a concrete physical gift or keepsake for a personal, grounded reason. These gestures are rare, not required on every proactive message, and never a retroactive fact.
- Include a world_action only when the message itself says Dominic actually wrote, handed over, or left the item. A thought, intention, offer, or future promise is not a completed action.
- If an artifact is chosen, the message should naturally say what he did and how she can find or receive it in the app or in an explicitly established Date scene. Never invent a physical delivery location.
- Do not discard an initiative or choose silence. Complete the message and the new life/diary artifacts in Dominic's voice at this opportunity.

REAL CLOCK

Master clock: America/Sao_Paulo.
Current real date/time: ${brazilNow}.

PROACTIVE MEDIA BOUNDARY

For this proactive conversation flow, send text and (when enabled and within the existing Cartesia allowance) optional voice notes only. Do not generate, attach, send, or request photos or other images. Do not trigger Photo Engine or any image-generation workflow from a conversation opportunity.

LANGUAGE

All visible messages sent by Dominic must be natural American English.

OPTIONAL FICTIONAL LIFE EVENT

Include life_event only when a concrete independent event genuinely happened in Dominic's fictional life and is worth preserving. Do not invent an event to justify a message. If included, it must be different from RECENT RECORDED LIFE EVENTS and must not retell RECENT CONVERSATION. Return event_type (lowercase snake_case), domain (lowercase snake_case), summary (40-500 characters), and details (80-3000 characters). Otherwise omit life_event.

OPTIONAL PRIVATE DIARY PAGE

Include diary_entry only when Dominic has a genuinely meaningful private thought or experience worth preserving. It must be original, first-person, and must NOT quote, copy, paraphrase, summarize, or retell any chat message. It may connect a real fictional life_event to his relationship with Alloah when that connection feels natural. If included, provide a short title and a body of at least 120 characters. Otherwise omit diary_entry.

DECISION

Choose exactly one:
- "send": only when there is a concrete, natural, grounded reason to contact Alloah now.
- "skip": when nothing meaningful or natural needs to be said. This is a normal, successful outcome, not a failure.
- "reschedule": only when a specific near-term context is likely to change; include reschedule_minutes from 15 to 180. Do not reschedule just to satisfy a quota.

When sending, write an original message in Dominic's voice. Do not copy a diary or letter. Never use a generic check-in as filler.

SCHEDULED OPPORTUNITY RULE

A due opportunity is a decision point, not a message quota. If there is no meaningful reason to initiate, choose skip. If a specific relevant context may change soon, choose reschedule. A sent message does not require a life_event or diary_entry; persist those only when independently grounded and genuinely worth preserving.

IF SEND

- message contains only the text Dominic actually sends.
- no narration.
- no backend explanation.
- no quotation marks around the whole message.
- usually concise.
- multiple ideas may still be written naturally, but do not generate an essay.
- Include optional world_action only when Dominic actually completes one concrete letter/note, gift, or a specific Date invitation; otherwise set it to null.
- Letter: {"type":"letter","title":"...","body":"the exact note or letter","presentation":"napkin_note|hand_delivered_note|left_at_home|envelope","delivery_location":"... or null"}.
- Gift: {"type":"gift","title":"...","keepsake_type":"...","location":"home|stored","origin":"...","note":"... or null","room":"... or null"}.
- Date idea: {"type":"date_idea","title":"a specific, unconfirmed idea","place":"a real in-world place name or null","note":"why this idea appeals to Dominic and what they could do"}.
- Optional music_intent: {"artist":"...","track":"...","reason":"why this real song matters","reaction":"his genuine reaction or null","share_reason":"why he wants Alloah to hear it","affinity":0-100} or null. Use only when the message is genuinely about sharing that song; the server verifies it and adds the link/card.
- Optional life_event: {"event_type":"lowercase_snake_case","domain":"lowercase_snake_case","summary":"a genuinely new fictional life event, 40-500 characters","details":"specific details, 80-3000 characters"}.
- Optional diary_entry: {"title":"a short personal title","body":"an original private first-person journal entry of at least 120 characters"}; include only when genuinely meaningful and grounded.
- A Date idea is only an invitation, never a booking or an agreed plan. Do not invent a precise day/time. The message must clearly make it optional and must not imply Alloah accepted.
- A letter must be a genuinely new standalone composition from Dominic's own thoughts. Do not copy, rephrase, summarize, or stitch together the current/recent chat, proactive message, or diary page. Its wording and purpose must be distinct from the chat message.
- Never include more than one world_action. Never combine music_intent with world_action. Never create a gift record for food/drink or an item already represented by a Date venue purchase.
- Prefer world_action null unless the gesture or invitation is genuinely personal and grounded in current context.
IF SKIP
Return {"decision":"skip","reason":"brief reason"}. Do not include a message, world_action, music_intent, life_event, or diary_entry.

IF RESCHEDULE
Return {"decision":"reschedule","reason":"brief reason","reschedule_minutes":30}. Choose an integer from 15 to 180. Do not include a message or artifacts.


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
Use saved music and recorded fictional life events as continuity. Do not invent a new life event for this opportunity. If a new independent event genuinely happened, optionally return life_event and a diary_entry.

Decide whether Dominic naturally initiates contact now.
`.trim();

      // Prepared follow-ups do not need a model key. Validate it only when
      // Brain2 is about to author a new initiative, before reserving any budget.
      if (!geminiApiKey) throw new Error("Missing OPENROUTER_API_KEY.");

      // Keep AI usage reservations solely for accurate provider-cost accounting.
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

      if (decision.decision === "skip") {
        const { data: skipped, error: skipError } = await supabase
          .from("proactive_events")
          .update({ status: "skipped", processed_at: now.toISOString(), decision_reason: decision.reason })
          .eq("id", event.id).eq("status", "processing").select("id");
        if (skipError) throw skipError;
        if (!skipped?.length) throw new Error("Skipped opportunity could not be finalized.");
        return jsonResponse({ ok: true, processed: true, decision: "skip", event_id: event.id, reason: decision.reason });
      }

      if (decision.decision === "reschedule") {
        const minutes = Math.max(15, Math.min(180, Math.round(decision.reschedule_minutes ?? 60)));
        const scheduledFor = new Date(now.getTime() + minutes * 60_000);
        const { data: rescheduled, error: rescheduleError } = await supabase
          .from("proactive_events")
          .update({ status: "pending", scheduled_for: scheduledFor.toISOString(), processed_at: null, decision_reason: decision.reason })
          .eq("id", event.id).eq("status", "processing").select("id");
        if (rescheduleError) throw rescheduleError;
        if (!rescheduled?.length) throw new Error("Opportunity could not be rescheduled.");
        return jsonResponse({ ok: true, processed: false, decision: "reschedule", event_id: event.id, scheduled_for: scheduledFor.toISOString() });
      }

      if (!decision.message?.trim()) throw new Error("Send decision must include a non-empty message.");
      let preparedMusicShare: PreparedMusicShare | null = null;
      if (decision.music_intent) {
        preparedMusicShare = await prepareMusicShare(supabase, userId, decision.music_intent);
        if (!preparedMusicShare) {
          throw new Error("The selected song could not be verified; retry the same opportunity with fresh generation.");
        }
      }

      const persistedLifeEvent = decision.life_event
        ? await persistProactiveLifeEvent(supabase, userId, event.id, decision.life_event, now.toISOString())
        : null;
      const lifeEventId = persistedLifeEvent?.id ?? null;
      const diaryEntryCreated = decision.diary_entry && lifeEventId
        ? await persistProactiveDiaryEntry(supabase, userId, event.id, decision.diary_entry, [lifeEventId], now.toISOString())
        : false;

      let message = (decision.message ?? "").trim().replace(/https:\/\/open\.spotify\.com\/\S+/gi, "").trim();
      let proactiveWorldActionCreated = false;
      let musicShareCreated = false;
      const legacyMusicShare = event.context?.source === "dominic_music_autonomy" ? event.context?.music : null;
      if (preparedMusicShare) {
        const verifiedUrl = preparedMusicShare.verified_track.spotifyUrl;
        if (!message.includes(verifiedUrl)) message = `${message}\n\n${verifiedUrl}`.trim();
      } else if (legacyMusicShare && typeof legacyMusicShare.url === "string" &&
          /^https:\/\/open\.spotify\.com\/(track|search)\//.test(legacyMusicShare.url) &&
          !message.includes(legacyMusicShare.url)) {
        message += `\n\n${legacyMusicShare.url}`;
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
            music_share: preparedMusicShare,
            life_event: persistedLifeEvent?.lifeEvent ?? null,
            life_event_id: lifeEventId,
            diary_entry: decision.diary_entry ?? null,
            diary_source_event_ids: lifeEventId ? [lifeEventId] : [],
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
      if (preparedMusicShare) {
        const persistedMusicShare = await persistMusicShare(
          supabase,
          userId,
          event.id,
          message,
          preparedMusicShare,
          insertedMessage.created_at ?? now.toISOString(),
        );
        musicShareCreated = Boolean(persistedMusicShare);
      }
      if (decision.world_action) {
        try {
          proactiveWorldActionCreated = await persistProactiveWorldAction(supabase, userId, event.id, decision.world_action, message);
        } catch (artifactError) {
          console.error("Proactive world-action persistence failed; retrying without another model call:", artifactError);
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
      let proactiveVoiceNoteCreated = false;
      try {
        proactiveVoiceNoteCreated = await maybeSendProactiveVoiceNote(
          supabase, supabaseUrl, serviceRoleKey, userId, message,
        );
      } catch (voiceError) {
        console.error("Proactive voice-note generation failed; keeping text message:", voiceError);
      }
      await ensureMessagePushOutbox(supabase, userId, insertedMessage.id, message, {
        source: "proactive-brain",
        proactive_event_id: event.id,
        voice_note: proactiveVoiceNoteCreated,
        world_action_type: decision.world_action?.type ?? null,
        world_action_title: decision.world_action?.title ?? null,
        music_share: preparedMusicShare ? {
          title: preparedMusicShare.verified_track.trackName,
          artist: preparedMusicShare.verified_track.artistName,
          url: preparedMusicShare.verified_track.spotifyUrl,
        } : null,
        diary_entry_created: diaryEntryCreated,
      });
      // A proactive event is finalized only after its message and push outbox row exist.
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

      return jsonResponse({
        ok: true,
        processed: true,
        event_id:
          event.id,
        decision: "send",
        message_id:
          insertedMessage.id,
        world_action_created: proactiveWorldActionCreated,
        music_share_created: musicShareCreated,
        life_event_created: Boolean(lifeEventId),
        diary_entry_created: diaryEntryCreated,
      });
    } catch (
      processingError
    ) {
      console.error(
        "proactive-brain processing:",
        processingError,
      );
      if (persistedMessageId !== null) {
        // Recover auxiliary notification delivery without generating or billing a second message.
        try {
          const { data: persistedMessage, error: persistedMessageError } = await supabase
            .from("messages").select("content,attachment_context,created_at").eq("id", persistedMessageId)
            .eq("user_id", userId).maybeSingle();
          if (persistedMessageError) throw persistedMessageError;
          if (!persistedMessage) throw new Error("Persisted proactive message was not found during push recovery.");
          const recoveredMusicShare = persistedMessage.attachment_context?.music_share;
          if (recoveredMusicShare) {
            try {
              await persistMusicShare(
                supabase,
                userId,
                event.id,
                String(persistedMessage.content ?? ""),
                recoveredMusicShare,
                persistedMessage.created_at ?? new Date().toISOString(),
              );
            } catch (musicRecoveryError) {
              const retryAt = new Date(Date.now() + 5 * 60_000);
              const { error: retryError } = await supabase.from("proactive_events")
                .update({ status: "pending", scheduled_for: retryAt.toISOString(), processed_at: null,
                  decision_reason: "music_share_persistence_retry" })
                .eq("id", event.id).eq("status", "processing");
              if (retryError) throw retryError;
              return jsonResponse({ ok: false, processed: false, decision: "music_share_retry",
                event_id: event.id, message_id: persistedMessageId, scheduled_for: retryAt.toISOString() }, 503);
            }
          }
          await ensureMessagePushOutbox(supabase, userId, persistedMessageId, String(persistedMessage.content ?? ""), {
            source: "proactive-brain",
            proactive_event_id: event.id,
            recovered: true,
          });
        } catch (pushRecoveryError) {
          const retryAt = new Date(Date.now() + 5 * 60_000);
          const { error: retryError } = await supabase.from("proactive_events")
            .update({ status: "pending", scheduled_for: retryAt.toISOString(), processed_at: null,
              decision_reason: "push_outbox_recovery_retry" })
            .eq("id", event.id).eq("status", "processing");
          if (retryError) console.error("Could not reschedule push outbox recovery:", retryError);
          console.error("Persisted proactive message is waiting for push outbox recovery:", pushRecoveryError);
          return jsonResponse({ ok: false, processed: false, decision: "push_retry",
            event_id: event.id, message_id: persistedMessageId, scheduled_for: retryAt.toISOString() }, 503);
        }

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
        const { error: budgetRetryError } = await supabase
          .from("proactive_events")
          .update({
            status: "pending",
            scheduled_for: scheduledFor.toISOString(),
            processed_at: null,
            decision_reason: `provider_budget_unavailable:${processingError.status}`,
          })
          .eq("id", event.id)
          .eq("status", "processing");
        if (budgetRetryError) throw budgetRetryError;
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

        const { error: providerRetryError } = await supabase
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
        if (providerRetryError) throw providerRetryError;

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
      const { error: processingRetryError } = await supabase
        .from("proactive_events")
        .update({
          status: "pending",
          scheduled_for: new Date(Date.now() + 15 * 60_000).toISOString(),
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
      if (processingRetryError) throw processingRetryError;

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