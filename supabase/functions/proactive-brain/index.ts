import { createClient } from "npm:@supabase/supabase-js@2";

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
  music_share?: { track: string; artist: string } | null;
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
        max_tokens: 700,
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

  // A music share is optional. Accept only a plain track title and artist;
  // the backend constructs a safe Spotify search URL itself.
  const musicTrack = typeof parsed.music_share?.track === "string"
    ? parsed.music_share.track.trim().slice(0, 120) : "";
  const musicArtist = typeof parsed.music_share?.artist === "string"
    ? parsed.music_share.artist.trim().slice(0, 120) : "";
  parsed.music_share = musicTrack && musicArtist
    ? { track: musicTrack, artist: musicArtist }
    : null;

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
    parsed.reschedule_minutes = null;
  }
  if (parsed.decision === "reschedule") {
    parsed.reschedule_minutes = clampRescheduleMinutes(parsed.reschedule_minutes);
  }
  const price=payload?.usage?.cost;
  parsed.measured_cost_usd=typeof price==="number"&&Number.isFinite(price)&&price>=0&&price<=0.03?price:null;
  return parsed;
}

async function persistProactiveWorldAction(supabase: any, userId: string, eventId: string, action: ProactiveWorldAction): Promise<boolean> {
  const now = new Date().toISOString();
  const { data: existing, error: existingError } = await supabase.from("diario_items")
    .select("id").eq("user_id", userId).contains("data", { proactive_event_id: eventId }).limit(1);
  if (existingError) throw existingError;
  if (existing?.length) return false;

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
  const { data: item, error: itemError } = await supabase.from("diario_items")
    .insert(itemPayload).select("id,kind,title").single();
  // A proactive event may be retried concurrently after delivery recovery.
  // The partial unique index below is the final idempotency guard; the
  // losing request is a harmless no-op rather than a duplicate keepsake.
  if (itemError?.code === "23505") return false;
  if (itemError) throw itemError;

  const actionType = isLetter ? "create_letter" : "give_gift";
  const actionKey = JSON.stringify({ source: "proactive-brain", proactive_event_id: eventId, action });
  const { data: chatAction, error: chatError } = await supabase.from("diario_items").insert({
    user_id: userId, kind: "chat_media", owner: "dominic", status: "active",
    title: isLetter ? "Dominic left a Letter" : "Dominic gave a Gift", body: item.title,
    event_at: now, planned_for: null,
    data: { media_type: "agent_action", chat_sender: "dominic", action_type: actionType,
      action_key: actionKey, target_item_id: item.id, target_kind: item.kind,
      target_title: item.title, source: "proactive-brain", proactive_event_id: eventId },
  }).select("id").single();
  if (chatError) {
    await supabase.from("diario_items").delete().eq("user_id", userId).eq("id", item.id);
    throw chatError;
  }
  const { error: linkError } = await supabase.from("diario_links").upsert({
    user_id: userId, source_item_id: chatAction.id, target_item_id: item.id,
    relation: "created_from_chat", data: { source: "proactive-brain", proactive_event_id: eventId },
  }, { onConflict: "user_id,source_item_id,target_item_id,relation" });
  if (linkError) {
    await supabase.from("diario_items").delete().eq("user_id", userId).eq("id", chatAction.id);
    await supabase.from("diario_items").delete().eq("user_id", userId).eq("id", item.id);
    throw linkError;
  }
  return true;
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

Deno.serve(async (req) => {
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

    if (
      !supabaseUrl ||
      !serviceRoleKey ||
      !geminiApiKey
    ) {
      throw new Error(
        "Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or OPENROUTER_API_KEY.",
      );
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

    const now = new Date();

    /*
     * Find one due opportunity.
     *
     * No hardcoded Alloah UUID:
     * the event itself determines
     * which private universe is processed.
     */
    const {
      data: dueEvents,
      error: dueError,
    } = await supabase
      .from("proactive_events")
      .select("*")
      .eq("status", "pending")
      .not(
        "event_type",
        "in",
        '("life_photo_opportunity","life_profile_photo_opportunity")',
      )
      .lte(
        "scheduled_for",
        now.toISOString(),
      )
      .order(
        "scheduled_for",
        { ascending: true },
      )
      .limit(1);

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
        const recoveredAction = priorMessages[0].attachment_context?.world_action as ProactiveWorldAction | null;
        if (recoveredAction) {
          try {
            await persistProactiveWorldAction(supabase, userId, event.id, recoveredAction);
          } catch (artifactError) {
            console.error("Proactive artifact recovery failed; message remains delivered:", artifactError);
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
        musicProfileResult,
        physicalGesturesResult,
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
          .from("character_music_profile")
          .select("favorite_artists,favorite_tracks,favorite_genres,current_artists,current_tracks,dislikes,music_notes")
          .eq("user_id", userId)
          .eq("character_name", "Dominic")
          .maybeSingle(),

        supabase
          .from("diario_items")
          .select("kind,title,created_at,owner,data")
          .eq("user_id", userId)
          .eq("status", "active")
          .in("kind", ["letter", "keepsake"])
          .order("created_at", { ascending: false })
          .limit(12),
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
      if (musicProfileResult.error) {
        throw musicProfileResult.error;
      }
      if (physicalGesturesResult.error) {
        throw physicalGesturesResult.error;
      }

      const history = [
        ...(messagesResult.data ?? []),
      ].reverse();

      const recentSent =
        recentSentResult.data ?? [];

      const profile =
        profileResult.data;

      const musicKnowledge =
        musicProfileResult.data ?? {};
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
      const hoursSinceLastChat = latestChatAt > 0
        ? Math.max(0, (now.getTime() - latestChatAt) / 3_600_000)
        : null;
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

Silence can be natural in ordinary life, but this specific generic spontaneous-chat opportunity exists because Alloah explicitly asked Dominic to initiate. For that event, the choice to send has already been made by the user; your job is to decide what he says, not whether he sends anything.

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

MUSIC SHARES — OPTIONAL, PERSONAL, NO APP INTEGRATION
You may occasionally send Alloah a song because it fits what you want to express, because it connects with a real conversation, or because it belongs to the musical world established in your Brain2 knowledge.
Use the CHARACTER MUSIC KNOWLEDGE and Brain2 canon as your grounding. You may choose a specific track you confidently know by an artist in that profile; do not invent a title, artist, lyrics, past shared listening, or private listening history.
Do not use songs saved in Diary, Spotify account data, music_items, or any music integration. None is needed.
When a song genuinely fits, include music_share as { "track": "exact song title", "artist": "exact artist" }. Otherwise set music_share to null. The app will create a Spotify search link from those exact words; never invent a Spotify URL yourself. Make the accompanying message sound like Dominic explaining why he wanted to show her that song, without claiming she has heard or liked it.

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
- For generic opportunities generated by proactive-scheduler, do not treat the scheduling event as an arbitrary prompt, but respect that Alloah has explicitly pre-authorized a spontaneous message. The message must be sent.
- Everyday boyfriend contact is welcome when natural: an affectionate thought, playful tease, a question about something she told you, a song or opinion he wants to share, his current mood, a small fictional everyday detail from his own life, or a simple "you crossed my mind". Wanting to talk to his girlfriend is itself a valid reason.
- Dominic may initiate with affection, flirtation, a warm or teasing text, an ordinary thought, or something he is excited, annoyed, curious or amused about. Let him talk about his own interests and fictional day-to-day life without pretending those details are facts about the real Dominic Fike.
- Do not mechanically send good morning/good night; occasional affectionate messages are fine when they arise naturally.
- Do not repeatedly send generic "hey", "wyd", "what are you doing", or "miss you". An occasional spontaneous "thought of you" is explicitly fine when it feels sincere and is not repetitive.
- Do not immediately reopen a conversation that naturally just ended unless Dominic genuinely has a new thought.
- Avoid multiple proactive contacts close together. One unsolicited text in a Brazil calendar day is a reasonable default, not a reason to stay silent for days.
- Being physically together NEVER disqualifies Dominic from initiating. It changes the delivery context, not his agency: he can spontaneously suggest a date, share a song, invite Alloah to listen together, propose an activity, show affection, or start a conversation face to face. When together, write natural spoken dialogue and optionally brief *physical actions* in asterisks; do not frame it as a remote text or say he misses someone standing beside him. The app's message feed is also a record of in-person dialogue, so choose send when there is a genuine initiative rather than skipping solely because they are together. He may still choose skip for other natural reasons. Never presume Alloah accepted a date or consented to physical intimacy.
- A tiny spontaneous message is allowed when it is genuinely natural. If a low-stakes affectionate or conversational impulse is present, prefer sending a natural short message over overthinking it into silence.
- When Alloah and Dominic are together, a small handwritten note on a restaurant napkin or receipt can be a natural in-person gesture. When apart, a letter left somewhere at home can be meaningful if the established scene supports it.
- Dominic may occasionally choose a concrete physical gift or keepsake for a personal, grounded reason. These gestures are rare, not required on every proactive message, and never a retroactive fact.
- Include a world_action only when the message itself says Dominic actually wrote, handed over, or left the item. A thought, intention, offer, or future promise is not a completed action.
- If an artifact is chosen, the message should naturally say what he did and where she can find or receive it. Never invent a delivery location.
- Dominic may also decide not to talk when there is genuinely nothing natural to say.

USER-REQUESTED DELIVERY OVERRIDE FOR GENERIC CHAT OPPORTUNITIES

When opportunity_context.generated_by is "proactive-scheduler" and the event is a generic conversation opportunity, Alloah has already explicitly chosen to receive a spontaneous message. Do NOT decide whether to send. ALWAYS choose decision "send" and write a non-empty, personal, natural message in American English. Do not choose "skip" or "reschedule" for this generic event.
The content is your choice, not a recorded template: it can be an ordinary thought, a playful message, something you genuinely want to show her, a good-morning or good-night message when the current time makes that natural, or a sincere note that you miss her after a longer quiet stretch. Do not use a fixed hour-based script, do not repeat phrases, and do not claim she has been away longer than the actual Chat history shows.
Even when the conversation history gives you no dramatic topic, a small, personal, low-pressure message is enough. The scheduler has already waited for a quiet period; do not stay silent just because the user has not given you a new prompt.
When the supplied hours-since-last-chat value is 24 or more, the message should naturally acknowledge that you missed her or were hoping to hear from her. This is the behavior Alloah explicitly asked for. Say it in your own words, with your own personality; do not repeat a formula. Do not settle for a generic "what are you up to?" after a long silence. When the gap is several days, make the affectionate acknowledgement especially clear without guilt-tripping her.

REAL CLOCK

Master clock: America/Sao_Paulo.
Current real date/time: ${brazilNow}.

LANGUAGE

All visible messages sent by Dominic must be natural American English.

DECISION

Choose exactly one:

send
Use only if Dominic genuinely has something natural to initiate now.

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

FINAL OVERRIDE FOR GENERIC SCHEDULED CHAT

If this event's context.generated_by is "proactive-scheduler" and event_type is "conversation_opportunity", ALWAYS choose send and return a non-empty natural message. The user has pre-authorized these messages. Never use skip or reschedule for this generic opportunity.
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

CHARACTER MUSIC KNOWLEDGE

${JSON.stringify(musicKnowledge, null, 2)}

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

TIME SINCE LAST CHAT MESSAGE

${hoursSinceLastChat === null ? "unknown" : `${hoursSinceLastChat.toFixed(1)} hours`}

RECENT CONVERSATION

${formatHistory(history)}

RECENT PROACTIVE SENDS

${formatRecentProactive(
  recentSent,
)}

RECENT LETTERS AND GIFTS FROM DOMINIC

${JSON.stringify(recentPhysicalGestures, null, 2)}

Do not repeat a recent gift, note, or letter. Choose a physical gesture only when it has a fresh, personal reason in the current context.

Decide whether Dominic naturally initiates contact now.
`.trim();

      // The scheduler creates at most one generic conversation opportunity
      // per Brazil calendar day. Do not suppress it merely because another
      // proactive event used AI earlier today; the monthly budget below is
      // the single spending guard for all proactive generation.
      const brazilDateParts = new Intl.DateTimeFormat("en-US", {
        timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
      }).formatToParts(now);
      const part = (type: string) =>
        brazilDateParts.find((item) => item.type === type)?.value || "";
      const budgetMonth = part("year") + "-" + part("month") + "-01";
      const brazilDay = Number(part("day"));
      const { data: proactiveRows, error: proactiveError } =
        await supabase.from("ai_budget_reservations")
          .select("estimated_usd,actual_usd,status,created_at")
          .eq("month_start", budgetMonth)
          .eq("source", "proactive-brain")
          .neq("status", "released");
      if (proactiveError) throw proactiveError;

      const proactiveConsumed = (proactiveRows ?? []).reduce(
        (sum: number, row: any) =>
          sum + Number(row.status === "settled"
            ? row.actual_usd ?? row.estimated_usd
            : row.estimated_usd),
        0,
      );
      const monthlyProactiveAllowance = 0.75;
      if (proactiveConsumed + 0.03 >
          monthlyProactiveAllowance * brazilDay / 31) {
        await supabase.from("proactive_events").update({
          status: "pending",
          scheduled_for: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
          processed_at: null,
          decision_reason: "proactive_monthly_pacing",
        }).eq("id", event.id).eq("status", "processing");
        return jsonResponse({
          ok: true,
          processed: false,
          reason: "proactive_monthly_pacing",
        });
      }

      const { data: budgetReservation, error: budgetReservationError } =
        await supabase.rpc("reserve_ai_budget", {
          p_source: "proactive-brain",
          p_estimated_usd: 0.03,
        });
      if (budgetReservationError || !budgetReservation) {
        const retryAt = new Date(Date.now() + 24 * 60 * 60_000);
        await supabase.from("proactive_events").update({
          status: "pending",
          scheduled_for: retryAt.toISOString(),
          processed_at: null,
          decision_reason: budgetReservationError
            ? "global_ai_budget_reservation_failed"
            : "global_ai_budget_unavailable",
        }).eq("id", event.id).eq("status", "processing");
        return jsonResponse({ok:true,processed:false,reason:"global_ai_budget_unavailable"});
      }

      let decision: ProactiveDecision;
      try {
        decision = await callGemini(
          geminiApiKey,
          systemInstruction,
          prompt,
        );

        // A generic opportunity is already authorized by Alloah. If the model
        // still tries to skip it, make one focused writing attempt rather than
        // silently discarding the opportunity. No canned text is substituted.
        if (genericOpportunity && decision.decision !== "send") {
          const retryInstruction = `${systemInstruction}

FINAL RETRY INSTRUCTION
This is an explicitly user-authorized generic Chat opportunity. You MUST write one natural message now. Return decision "send", a non-empty message, and optionally a music_share object. Do not skip or reschedule.`;
          const retryPrompt = `${prompt}

The prior attempt did not produce a deliverable message. Write the actual concise message Dominic wants to send now. Do not explain the retry.`;
          const firstCost = decision.measured_cost_usd;
          decision = await callGemini(
            geminiApiKey,
            retryInstruction,
            retryPrompt,
          );
          const retryCost = decision.measured_cost_usd;
          decision.measured_cost_usd =
            firstCost !== null && firstCost !== undefined &&
            retryCost !== null && retryCost !== undefined &&
            firstCost + retryCost <= 0.03
              ? firstCost + retryCost
              : null;
        }

        // If a model labels a non-empty draft "skip", honor the user's explicit
        // delivery preference for generic opportunities.
        if (genericOpportunity && decision.decision !== "send" && decision.message?.trim()) {
          decision.decision = "send";
          decision.reason = "User-authorized spontaneous chat delivery";
          decision.reschedule_minutes = null;
        }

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
      if (decision.music_share) {
        const spotifyQuery = encodeURIComponent(
          `${decision.music_share.artist} ${decision.music_share.track}`,
        );
        const spotifySearchUrl = `https://open.spotify.com/search/${spotifyQuery}`;
        if (!message.includes(spotifySearchUrl)) {
          message += `\n\n${spotifySearchUrl}`;
        }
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
          console.error("Proactive letter/gift persistence failed; keeping the message:", artifactError);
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