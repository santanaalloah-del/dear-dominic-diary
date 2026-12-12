import { supabase } from "@/integrations/supabase/client";
import {
  syncDominicWardrobeAutonomy,
} from "@/lib/dominic-wardrobe-autonomy";
export type DominicLocation =
  | "living"
  | "bedroom"
  | "kitchen"
  | "bathroom"
  | "hall"
  | "out";

export type DominicActivity =
  | "sleeping"
  | "waking_up"
  | "showering"
  | "getting_dressed"
  | "making_coffee"
  | "cooking"
  | "eating"
  | "washing_dishes"
  | "cleaning"
  | "doing_laundry"
  | "watching_something"
  | "listening_to_music"
  | "playing_guitar"
  | "writing_music"
  | "recording"
  | "reading"
  | "scrolling"
  | "on_the_phone"
  | "relaxing"
  | "napping"
  | "getting_ready"
  | "leaving_home"
  | "coming_home"
  | "walking"
  | "getting_food"
  | "shopping"
  | "at_a_cafe"
  | "with_friends"
  | "working"
  | "at_the_studio"
  | "rehearsing"
  | "performing"
  | "backstage"
  | "traveling"
  | "driving"
  | "idle";

export type DominicMood =
  | "calm"
  | "focused"
  | "social"
  | "restless"
  | "playful"
  | "tired";

export type DominicState = {
  location: DominicLocation;
  activity: DominicActivity;
  detail?: string;
  mood?: DominicMood;
energy?: number;

  recent?: Array<{
  activity: DominicActivity;
  location: DominicLocation;
  endedAt: string;
}>;

  startedAt: string;
  nextChangeAt: string;

  source:
    | "autonomous"
    | "event"
    | "manual";
};

export const DOMINIC_ACTIVITIES = [
  {
    activity: "sleeping",
    locations: ["bedroom"],
  },
  {
    activity: "showering",
    locations: ["bathroom"],
  },
  {
    activity: "getting_dressed",
    locations: ["bedroom", "bathroom"],
  },
  {
    activity: "making_coffee",
    locations: ["kitchen"],
  },
  {
    activity: "cooking",
    locations: ["kitchen"],
  },
  {
    activity: "eating",
    locations: ["kitchen", "living"],
  },
  {
    activity: "washing_dishes",
    locations: ["kitchen"],
  },
  {
    activity: "cleaning",
    locations: [
      "living",
      "bedroom",
      "kitchen",
      "bathroom",
    ],
  },
  {
    activity: "watching_something",
    locations: ["living", "bedroom"],
  },
  {
    activity: "listening_to_music",
    locations: ["living", "bedroom"],
  },
  {
    activity: "playing_guitar",
    locations: ["living", "bedroom"],
  },
  {
    activity: "writing_music",
    locations: ["living", "bedroom"],
  },
  {
    activity: "reading",
    locations: ["living", "bedroom"],
  },
  {
    activity: "scrolling",
    locations: ["living", "bedroom"],
  },
  {
    activity: "relaxing",
    locations: ["living", "bedroom"],
  },
  {
    activity: "napping",
    locations: ["bedroom", "living"],
  },
  {
    activity: "getting_ready",
    locations: ["bedroom", "bathroom"],
  },
  {
    activity: "leaving_home",
    locations: ["hall"],
  },
  {
    activity: "coming_home",
    locations: ["hall"],
  },

  {
    activity: "walking",
    locations: ["out"],
  },
  {
    activity: "getting_food",
    locations: ["out"],
  },
  {
    activity: "shopping",
    locations: ["out"],
  },
  {
    activity: "at_a_cafe",
    locations: ["out"],
  },
  {
    activity: "with_friends",
    locations: ["out"],
  },
  {
    activity: "working",
    locations: ["out"],
  },
  {
    activity: "recording",
    locations: ["out"],
  },
  {
    activity: "driving",
    locations: ["out"],
  },
] as const;

export async function loadDominicState(
  userId: string
): Promise<DominicState | null> {
  const { data: lifeContext, error: lifeContextError } = await supabase
    .from("active_context")
    .select("activity,place,state,last_activity_at,source_type")
    .eq("user_id", userId)
    .eq("context_type", "dominic_live_state")
    .eq("source_id", "dominic")
    // Both the life loop and the autonomy engine persist Dominic's presence.
    // Restrict by context and source ID; accept either trusted producer.
    .in("source_type", ["dominic_life_loop", "autonomy_engine"])
    .eq("status", "active")
    .order("last_activity_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lifeContextError) {
    throw lifeContextError;
  }

  if (lifeContext) {
    const raw =
      lifeContext.state &&
      typeof lifeContext.state === "object" &&
      !Array.isArray(lifeContext.state)
        ? (lifeContext.state as Record<string, unknown>)
        : {};
    const activity = (raw.activity ?? lifeContext.activity) as DominicActivity;
    const location = (raw.location ?? lifeContext.place) as DominicLocation;
    if (
      DOMINIC_ACTIVITIES.some((item) => item.activity === activity) &&
      ["living", "bedroom", "kitchen", "bathroom", "hall", "out"].includes(location)
    ) {
      const startedAt =
        typeof raw.startedAt === "string"
          ? raw.startedAt
          : typeof raw.updated_at === "string"
            ? raw.updated_at
            : lifeContext.last_activity_at;
      const nextChangeAt =
        typeof raw.next_change_at === "string"
          ? raw.next_change_at
          : typeof raw.nextChangeAt === "string"
            ? raw.nextChangeAt
            : new Date(
                new Date(startedAt).getTime() + 20 * 60 * 1000
              ).toISOString();

      const current: DominicState = {
        activity,
        location,
        detail: typeof raw.detail === "string" ? raw.detail : undefined,
        mood: typeof raw.mood === "string" ? raw.mood as DominicMood : undefined,
        startedAt,
        nextChangeAt,
        source: lifeContext.source_type === "autonomy_engine"
          ? "autonomous"
          : "event",
      };
      // The chat uses loadDominicState rather than getCurrentDominicState,
      // so its previous wardrobe hook never fired. Keep clothing in sync
      // before Chat reads the Currently Wearing label.
      await syncDominicWardrobeAutonomy({ userId, state: current })
        .catch(error => console.error("Dominic daily outfit sync:", error));
      return current;
    }
  }

  const { data, error } = await supabase
    .from("home_state")
    .select(
      "id,current_room,metadata,updated_at"
    )
    .eq("user_id", userId)
    .order("updated_at", {
      ascending: false,
    })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const metadata =
    (data.metadata ?? {}) as Record<
      string,
      unknown
    >;

  const saved =
    metadata.dominicState as
      | DominicState
      | undefined;

  if (saved) {
    await syncDominicWardrobeAutonomy({ userId, state: saved })
      .catch(error => console.error("Dominic daily outfit sync:", error));
  }
  return saved ?? null;
}

export async function saveDominicState(
  userId: string,
  state: DominicState
) {
  const { data: existing, error } =
    await supabase
      .from("home_state")
      .select("id,metadata")
      .eq("user_id", userId)
      .order("updated_at", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle();

  if (error) throw error;

  const previousMetadata =
    (existing?.metadata ?? {}) as Record<
      string,
      unknown
    >;

  const metadata = {
    ...previousMetadata,
    dominicState: state,
  };

  if (existing) {
    const { error: updateError } =
      await supabase
        .from("home_state")
        .update({
          current_room: state.location,
          metadata,
        })
        .eq("id", existing.id)
        .eq("user_id", userId);

    if (updateError) throw updateError;

    return;
  }

  const { error: insertError } =
    await supabase
      .from("home_state")
      .insert({
        user_id: userId,
        home_name: "Our Apartment",
        city: "Rio de Janeiro",
        current_room: state.location,
        metadata,
      });

  if (insertError) throw insertError;
}

export async function syncDominicActiveContext(
  userId: string,
  state: DominicState
) {
  const { data: existing } =
    await supabase
      .from("active_context")
      .select("id,source_type")
      .eq("user_id", userId)
      .eq(
        "context_type",
        "dominic_live_state"
      )
      .eq("source_id", "dominic")
      .limit(1)
      .maybeSingle();

  if (
    existing?.source_type === "dominic_life_loop" &&
    state.source === "event"
  ) {
    return;
  }

  const presence =
    await resolveDominicPresence(userId);

  const payload = {
    activity: state.activity,
    place: state.location,
    state,
    status: "active",
    started_at: state.startedAt,
    last_activity_at:
      new Date().toISOString(),
    context_type:
      "dominic_live_state",
    source_type:
      state.source === "event"
        ? "dominic_life_loop"
        : "autonomy_engine",
    source_id: "dominic",
    title: "Dominic",
    together_now:
      presence.togetherNow,
    metadata: {
      presence_reason:
        presence.reason,
      shared_place:
        presence.place,
      live_date_id:
        presence.dateId,
    },
  };

  if (existing) {
    await supabase
      .from("active_context")
      .update(payload)
      .eq("id", existing.id)
      .eq("user_id", userId);

    return;
  }

  await supabase
    .from("active_context")
    .insert({
      user_id: userId,
      ...payload,
    });
}

export type AlloahPresence = {
  location: DominicLocation | "out";
  atHome: boolean;
  updatedAt: string;
};

export async function setAlloahPresence(
  userId: string,
  location: DominicLocation | "out"
): Promise<AlloahPresence> {
  const now = new Date().toISOString();
  const payload = {
    activity:
      location === "out"
        ? "away"
        : "in_room",
    place: location,
    status: "active",
    started_at: now,
    last_activity_at: now,
    context_type:
      "alloah_live_state",
    source_type:
      "user_presence",
    source_id: "alloah",
    title: "Alloah",
    state: {
      location,
      atHome:
        location !== "out",
      updatedAt: now,
    },
  };

  const { data: existing, error } =
    await supabase
      .from("active_context")
      .select("id")
      .eq("user_id", userId)
      .eq(
        "context_type",
        "alloah_live_state"
      )
      .eq("source_id", "alloah")
      .limit(1)
      .maybeSingle();

  if (error) throw error;

  if (existing) {
    const { error: updateError } =
      await supabase
        .from("active_context")
        .update(payload)
        .eq("id", existing.id)
        .eq("user_id", userId);
    if (updateError) throw updateError;
  } else {
    const { error: insertError } =
      await supabase
        .from("active_context")
        .insert({
          user_id: userId,
          ...payload,
        });
    if (insertError) throw insertError;
  }

  return {
    location,
    atHome:
      location !== "out",
    updatedAt: now,
  };
}

export async function loadAlloahPresence(
  userId: string
): Promise<AlloahPresence | null> {
  const { data, error } =
    await supabase
      .from("active_context")
      .select(
        "place,state,last_activity_at"
      )
      .eq("user_id", userId)
      .eq(
        "context_type",
        "alloah_live_state"
      )
      .eq("source_id", "alloah")
      .eq("status", "active")
      .limit(1)
      .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const location =
    data.place as
      | DominicLocation
      | "out"
      | null;

  if (!location) return null;

  return {
    location,
    atHome:
      location !== "out",
    updatedAt:
      data.last_activity_at,
  };
}

export type DominicPresence = {
  togetherNow: boolean;
  chatActive: boolean;
  reason:
    | "active_date"
    | "shared_context"
    | "separate";
  place: string | null;
  dateId: string | null;
};

const DOMINIC_CHAT_ACTIVE_WINDOW_MS = 8 * 60_000;

/**
 * Records the chat interaction channel independently from Dominic's physical
 * location. This is a deterministic database write; it never invokes AI.
 */
export async function setDominicChatInteraction(
  userId: string,
  active: boolean
): Promise<void> {
  const now = new Date().toISOString();
  const { data: existing, error: lookupError } = await supabase
    .from("active_context")
    .select("id,started_at")
    .eq("user_id", userId)
    .eq("context_type", "dominic_chat_interaction")
    .eq("source_id", "dominic_chat")
    .limit(1)
    .maybeSingle();

  if (lookupError) throw lookupError;

  const payload = {
    activity: active ? "talking_to_alloah" : "not_in_chat",
    place: null,
    status: active ? "active" : "inactive",
    started_at: active ? existing?.started_at ?? now : now,
    last_activity_at: now,
    context_type: "dominic_chat_interaction",
    source_type: "chat_session",
    source_id: "dominic_chat",
    title: "Dominic · Chat",
    together_now: false,
    state: { active, lastActivityAt: now },
    metadata: { channel: "chat", ai_generated: false },
  };

  if (existing) {
    const { error } = await supabase.from("active_context")
      .update(payload).eq("id", existing.id).eq("user_id", userId);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("active_context")
    .insert({ user_id: userId, ...payload });
  if (error) throw error;
}

export async function resolveDominicPresence(
  userId: string
): Promise<DominicPresence> {
  const { data: chatContext, error: chatContextError } = await supabase
    .from("active_context")
    .select("last_activity_at")
    .eq("user_id", userId)
    .eq("context_type", "dominic_chat_interaction")
    .eq("source_id", "dominic_chat")
    .eq("status", "active")
    .order("last_activity_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (chatContextError) throw chatContextError;
  const chatLastActivity = chatContext?.last_activity_at
    ? new Date(chatContext.last_activity_at).getTime()
    : 0;
  const chatActive = Number.isFinite(chatLastActivity) &&
    Date.now() - chatLastActivity <= DOMINIC_CHAT_ACTIVE_WINDOW_MS;

  const { data: liveDates, error: dateError } =
    await supabase
      .from("diario_items")
      .select("id,title,data")
      .eq("user_id", userId)
      .eq("kind", "date")
      .eq("status", "active")
      .contains("data", {
        flow_state: "live",
      })
      .order("updated_at", {
        ascending: false,
      })
      .limit(1);

  if (dateError) throw dateError;

  const liveDate = liveDates?.[0] ?? null;

  if (liveDate) {
    const experience =
      liveDate.data &&
      typeof liveDate.data === "object" &&
      !Array.isArray(liveDate.data)
        ? (liveDate.data as Record<string, any>)
            .date_experience
        : null;

    const place =
      experience &&
      typeof experience === "object" &&
      !Array.isArray(experience)
        ? typeof experience.currentPlaceName === "string"
          ? experience.currentPlaceName
          : null
        : null;

    return {
      togetherNow: true,
      reason: "active_date",
      place,
      dateId: liveDate.id,
      chatActive,
    };
  }

  const { data: broadPresence, error: broadPresenceError } = await supabase
    .from("world_state")
    .select("alloah_location")
    .eq("user_id", userId)
    .maybeSingle();

  if (broadPresenceError) throw broadPresenceError;

  const alloahBroadLocation = broadPresence?.alloah_location as
    | "home"
    | "work"
    | "on_my_way"
    | "out"
    | null
    | undefined;

  // Manual broad presence is authoritative for physical plausibility.
  // Being home does not establish a room or shared scene by itself.
  if (alloahBroadLocation && alloahBroadLocation !== "home") {
    return {
      togetherNow: false,
      reason: "separate",
      place: null,
      dateId: null,
      chatActive,
    };
  }

  const alloahPresence =
    await loadAlloahPresence(userId);

  const dominicState =
    await loadDominicState(userId);

  // Legacy room-level presence may establish a shared scene only when the
  // manual broad state is Home. Never infer a room from Home itself.
  if (
    alloahBroadLocation === "home" &&
    alloahPresence?.atHome &&
    dominicState &&
    dominicState.location !== "out" &&
    alloahPresence.location === dominicState.location
  ) {
    return {
      togetherNow: true,
      reason: "shared_context",
      place: alloahPresence.location,
      dateId: null,
      chatActive,
    };
  }

  const { data: sharedContexts, error: contextError } =
    await supabase
      .from("active_context")
      .select("place,source_id,context_type")
      .eq("user_id", userId)
      .eq("status", "active")
      .eq("together_now", true)
      .neq("source_id", "dominic")
      .order("last_activity_at", {
        ascending: false,
      })
      .limit(1);

  if (contextError) throw contextError;

  const shared = sharedContexts?.[0] ?? null;

  if (shared) {
    return {
      togetherNow: true,
      reason: "shared_context",
      place: shared.place ?? null,
      dateId: null,
      chatActive,
    };
  }

  return {
    togetherNow: false,
    reason: "separate",
    place: null,
    dateId: null,
      chatActive,
  };
}

export type DominicWorldContext = {
  activity: string | null;
  place: string | null;
  status: string;
  title: string | null;
  contextType: string;
  togetherNow: boolean | null;
  state: unknown;
  metadata: unknown;
  startedAt: string;
};

export async function loadDominicWorldContext(
  userId: string
): Promise<DominicWorldContext[]> {
  const { data, error } =
    await supabase
      .from("active_context")
      .select(
        "activity,place,status,title,context_type,together_now,state,metadata,started_at,source_id,last_activity_at"
      )
      .eq("user_id", userId)
      .eq("status", "active")
      .order("last_activity_at", {
        ascending: false,
      })
      .limit(12);

  if (error) throw error;

  return (data ?? [])
    .filter(
      (item) =>
        item.source_id !== "dominic"
    )
    .map((item) => ({
      activity: item.activity,
      place: item.place,
      status: item.status,
      title: item.title,
      contextType:
        item.context_type,
      togetherNow:
        item.together_now,
      state: item.state,
      metadata: item.metadata,
      startedAt:
        item.started_at,
    }));
}

export async function scheduleDominicStateCheckIn(
  userId: string,
  state: DominicState
) {
  const now = Date.now();

  // Every meaningful state transition gets a future evaluation.
  // Busy states lower availability when the event is evaluated instead
  // of making Dominic categorically incapable of initiating.
  const nextChange = new Date(state.nextChangeAt).getTime();
  const delayMinutes =
    state.location === "out" ? 18 : 28;
  const nextChangeOrFallback = Number.isFinite(nextChange)
    ? nextChange
    : now + 45 * 60_000;
  const scheduledAt = new Date(
    Math.max(
      now + 8 * 60_000,
      Math.min(now + delayMinutes * 60_000, nextChangeOrFallback)
    )
  ).toISOString();

  const { data: pending, error: pendingError } = await supabase
    .from("proactive_events")
    .select("id")
    .eq("user_id", userId)
    .eq("event_type", "dominic_state_checkin")
    .eq("status", "pending")
    .gte(
      "scheduled_for",
      new Date(now - 10 * 60_000).toISOString()
    )
    .limit(1);

  if (pendingError) throw pendingError;
  if ((pending?.length ?? 0) > 0) {
    return;
  }

  const { error: insertError } = await supabase
    .from("proactive_events")
    .insert({
      user_id: userId,
      event_type: "dominic_state_checkin",
      status: "pending",
      scheduled_for: scheduledAt,
      decision_reason:
        "Dominic changed state; evaluate later whether this deserves contact, silence, or another world action.",
      context: {
        source: "dominic_autonomy",
        activity: state.activity,
        location: state.location,
        mood: state.mood ?? null,
        energy: state.energy ?? null,
        startedAt: state.startedAt,
        nextChangeAt: state.nextChangeAt,
        policy: {
          silence_is_valid: true,
          avoid_generic_checkins: true,
          respect_live_presence: true,
          respect_commitments: true,
        },
      },
    });
  if (insertError) throw insertError;
}

export type DominicInteractionDecision = {
  mode:
    | "speak"
    | "act"
    | "speak_and_act"
    | "wait";
  channel:
    | "co_present"
    | "remote";
  reason: string;
};

export function decideDominicInteraction({
  state,
  presence,
  hasSomethingToSay,
  hasWorldAction,
}: {
  state: DominicState;
  presence: DominicPresence;
  hasSomethingToSay: boolean;
  hasWorldAction: boolean;
}): DominicInteractionDecision {
  const channel =
    presence.togetherNow
      ? "co_present"
      : "remote";

  if (
    !hasSomethingToSay &&
    !hasWorldAction
  ) {
    return {
      mode: "wait",
      channel,
      reason:
        "Nothing concrete is pulling Dominic into speech or action. Silence is a valid choice.",
    };
  }

  if (
    hasSomethingToSay &&
    hasWorldAction
  ) {
    return {
      mode:
        "speak_and_act",
      channel,
      reason:
        presence.togetherNow
          ? "Dominic can speak in the shared scene while a concrete action changes the world."
          : "Dominic can message while a concrete remote/world action is carried out.",
    };
  }

  if (hasWorldAction) {
    return {
      mode: "act",
      channel,
      reason:
        "A concrete action matters more than narrating it.",
    };
  }

  return {
    mode: "speak",
    channel,
    reason:
      presence.togetherNow
        ? "Treat the Chat line as spoken dialogue inside the shared physical scene."
        : "Treat the Chat line as remote conversation.",
  };
}

export type DominicProactiveDecision = {
  decision: "send" | "reschedule";
  reason: string;
  rescheduleFor: string | null;
};

// Dominic's fictional daily rhythm always follows the Diary's Brazil clock,
// regardless of the browser, server or CI runner timezone.
export function getBrazilHour(at: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(at)
  );
}

export function decideDominicStateCheckIn(input: {
  state: DominicState;
  presence: DominicPresence;
  lastUserMessageAt?: string | null;
  lastDominicMessageAt?: string | null;
  now?: Date;
}): DominicProactiveDecision {
  const now = input.now ?? new Date();
  const hour = getBrazilHour(now);

  if (input.state.activity === "sleeping") {
    return {
      decision: "reschedule",
      reason: "Dominic is asleep; wait until he wakes.",
      rescheduleFor: input.state.nextChangeAt,
    };
  }

  const attentionHeavy = [
    "showering",
    "performing",
    "rehearsing",
    "recording",
    "driving",
  ].includes(input.state.activity);

  if (
    hour >= 1 &&
    hour < 7 &&
    input.state.activity === "sleeping"
  ) {
    return {
      decision: "reschedule",
      reason:
        "Dominic is asleep; wait until his current sleep state changes.",
      rescheduleFor:
        input.state.nextChangeAt,
    };
  }

  const lastUserAt = input.lastUserMessageAt ? new Date(input.lastUserMessageAt).getTime() : 0;
  const lastDominicAt = input.lastDominicMessageAt ? new Date(input.lastDominicMessageAt).getTime() : 0;
  const sinceUserMinutes = lastUserAt > 0 ? (now.getTime() - lastUserAt) / 60000 : Number.POSITIVE_INFINITY;
  const sinceDominicMinutes = lastDominicAt > 0 ? (now.getTime() - lastDominicAt) / 60000 : Number.POSITIVE_INFINITY;

  if (sinceUserMinutes < 20) {
    return {
      decision: "reschedule",
      reason: "The conversation is active; reconsider this initiative after the current exchange has had room to breathe.",
      rescheduleFor: new Date(lastUserAt + 20 * 60_000).toISOString(),
    };
  }

  if (sinceDominicMinutes < 75 && sinceUserMinutes > 20) {
    return {
      decision: "reschedule",
      reason: "Dominic initiated recently; give that interaction room before another initiative.",
      rescheduleFor: new Date(lastDominicAt + 75 * 60_000).toISOString(),
    };
  }

  const sociallyOpen = ["relaxing","walking","at_a_cafe","listening_to_music","playing_guitar","scrolling","with_friends","at_the_studio","traveling"].includes(input.state.activity);

  if (
    attentionHeavy &&
    sinceDominicMinutes < 180
  ) {
    return {
      decision: "reschedule",
      reason:
        "Dominic is busy right now. This lowers availability instead of forbidding contact; reconsider after the current activity changes.",
      rescheduleFor:
        input.state.nextChangeAt,
    };
  }
  if (
    input.presence.togetherNow &&
    sociallyOpen &&
    sinceDominicMinutes >= 120
  ) {
    return {
      decision: "send",
      reason:
        "They are together, Dominic is awake and available, and enough time has passed for a natural shared-context interaction. Generate it as co-present conversation, not as a distant check-in.",
      rescheduleFor: null,
    };
  }

  if (
    sociallyOpen &&
    sinceDominicMinutes >= 120
  ) {
    return {
      decision: "send",
      reason:
        "They are apart, Dominic is available, and enough time has passed for a contextual initiative to feel natural.",
      rescheduleFor: null,
    };
  }

  return {
    decision: "send",
    reason: "Dominic is available; let Brain2 compose a natural initiative from the broader relationship context.",
    rescheduleFor: null,
  };
}

export async function processDominicStateCheckIns(userId: string) {
  const now = new Date();
  const { data: events, error } = await supabase
    .from("proactive_events")
    .select("id,context,scheduled_for")
    .eq("user_id", userId)
    .eq("event_type", "dominic_state_checkin")
    .eq("status", "pending")
    .lte("scheduled_for", now.toISOString())
    .order("scheduled_for", { ascending: true })
    .limit(4);
  if (error) throw error;
  if (!events?.length) return [];

  const state = await getCurrentDominicState(userId);
  const presence = await resolveDominicPresence(userId);

  const { data: conversations } = await supabase
    .from("conversations")
    .select("id")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1);

  const conversationId = conversations?.[0]?.id ?? null;
  let lastUserMessageAt: string | null = null;
  let lastDominicMessageAt: string | null = null;

  if (conversationId) {
    const { data: recentMessages } = await supabase
      .from("messages")
      .select("role,speaker_name,created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(30);

    for (const message of recentMessages ?? []) {
      const speaker = (message.speaker_name ?? "").toLowerCase();
      if (!lastUserMessageAt && (message.role === "user" || speaker === "alloah")) lastUserMessageAt = message.created_at;
      if (!lastDominicMessageAt && (message.role === "assistant" || speaker === "dominic")) lastDominicMessageAt = message.created_at;
      if (lastUserMessageAt && lastDominicMessageAt) break;
    }
  }

  const decision = decideDominicStateCheckIn({ state, presence, lastUserMessageAt, lastDominicMessageAt, now });
  const results = [];

  for (const event of events) {
    if (decision.decision === "reschedule" && decision.rescheduleFor) {
      await supabase.from("proactive_events").update({
        scheduled_for: decision.rescheduleFor,
        decision_reason: decision.reason,
      }).eq("id", event.id);
      results.push({ id: event.id, ...decision });
      continue;
    }

    await supabase.from("proactive_events").update({
      status: "pending",
      processed_at: null,
      decision_reason: decision.reason,
      context: {
        ...(event.context && typeof event.context === "object" && !Array.isArray(event.context) ? event.context : {}),
        decision: decision.decision,
        resolved_state: { activity: state.activity, location: state.location, mood: state.mood ?? null, energy: state.energy ?? null },
        presence,
        last_user_message_at: lastUserMessageAt,
        last_dominic_message_at: lastDominicMessageAt,
      },
    }).eq("id", event.id);

    results.push({ id: event.id, ...decision });
  }

  return results;
}
export async function recordDominicAction(
  userId: string,
  state: DominicState
) {
  await supabase
    .from("character_actions")
    .update({
      status: "completed",
      completed_at: state.startedAt,
    })
    .eq("user_id", userId)
    .eq("character_name", "Dominic")
    .eq("source_type", "autonomy_engine")
    .eq("source_id", "dominic")
    .eq("status", "processing");

  const { error } =
    await supabase
      .from("character_actions")
      .insert({
        user_id: userId,
        character_name: "Dominic",
        action_type: state.activity,
        // Values must satisfy public.character_actions CHECK constraints.
        agency_class: "self",
        agency_valid: true,
        motive_type: "internal",
        status: "processing",

        title:
          state.activity.replaceAll(
            "_",
            " "
          ),

        description:
          `${state.activity.replaceAll(
            "_",
            " "
          )} · ${state.location}`,

        decided_at: state.startedAt,
        executed_at: state.startedAt,
        scheduled_for: state.startedAt,

        source_type:
          "autonomy_engine",
        source_id: "dominic",

        payload: {
          location: state.location,
          mood: state.mood ?? null,
          energy: state.energy ?? null,
          nextChangeAt:
            state.nextChangeAt,
        },
      });

  if (error) throw error;

  await scheduleDominicStateCheckIn(
    userId,
    state
  ).catch((checkInError) => {
    console.error(
      "Could not schedule Dominic state check-in:",
      checkInError
    );
  });
}

export type DominicRecentAction = {
  activity: string;
  startedAt: string | null;
  completedAt: string | null;
  status: string;
  payload: unknown;
};

export async function loadRecentDominicActions(
  userId: string
): Promise<DominicRecentAction[]> {
  const since =
    new Date(
      Date.now() -
        24 * 60 * 60 * 1000
    ).toISOString();

  const { data, error } =
    await supabase
      .from("character_actions")
      .select(
        "action_type,executed_at,completed_at,status,payload,created_at"
      )
      .eq("user_id", userId)
      .eq("character_name", "Dominic")
      .eq(
        "source_type",
        "autonomy_engine"
      )
      .eq("source_id", "dominic")
.gte("executed_at", since)
.order("executed_at", {
        ascending: false,
      })
      .limit(40);

  if (error) throw error;

  return (data ?? []).map(
    (item) => ({
      activity: item.action_type,
      startedAt: item.executed_at,
      completedAt: item.completed_at,
      status: item.status,
      payload: item.payload,
    })
  );
}

export type DominicCommitment = {
  id: string;
  kind: string;
  owner: string;
  title: string | null;
  plannedFor: string;
  data: unknown;
};

export async function loadDominicCommitments(
  userId: string,
  at = new Date()
): Promise<DominicCommitment[]> {
  const windowStart =
    new Date(
      at.getTime() -
        48 * 60 * 60 * 1000
    ).toISOString();

  const windowEnd =
    new Date(
      at.getTime() +
        48 * 60 * 60 * 1000
    ).toISOString();

  const { data, error } =
    await supabase
      .from("diario_items")
      .select(
        "id,kind,owner,title,planned_for,data"
      )
      .eq("user_id", userId)
      .eq("status", "active")
      .in("kind", [
        "date",
        "plan",
      ])
      .in("owner", [
        "dominic",
        "shared",
      ])
      .not(
        "planned_for",
        "is",
        null
      )
      .gte(
        "planned_for",
        windowStart
      )
      .lte(
        "planned_for",
        windowEnd
      )
      .order("planned_for", {
        ascending: true,
      })
      .limit(30);

  if (error) throw error;

  return (data ?? []).map(
    (item) => ({
      id: item.id,
      kind: item.kind,
      owner: item.owner,
      title: item.title,
      plannedFor:
        item.planned_for as string,
      data: item.data,
    })
  );
}

type DominicCandidate = {
  activity: DominicActivity;
  location: DominicLocation;
  weight: number;
};

const ACTIVITY_DURATION: Partial<
  Record<DominicActivity, [number, number]>
> = {
  sleeping: [240, 540],
  waking_up: [5, 20],
  showering: [10, 30],
  getting_dressed: [10, 35],
  making_coffee: [5, 20],
  cooking: [20, 75],
  eating: [15, 45],
  washing_dishes: [5, 25],
  cleaning: [20, 90],
  doing_laundry: [30, 120],
  watching_something: [30, 150],
  listening_to_music: [20, 120],
  playing_guitar: [20, 120],
  writing_music: [30, 180],
  recording: [60, 240],
  reading: [20, 120],
  scrolling: [10, 60],
  on_the_phone: [5, 60],
  relaxing: [20, 120],
  napping: [20, 120],
  getting_ready: [15, 60],
  leaving_home: [3, 15],
  coming_home: [3, 15],
  walking: [15, 90],
  getting_food: [20, 90],
  shopping: [30, 150],
  at_a_cafe: [30, 150],
  with_friends: [60, 300],
  working: [60, 300],
  at_the_studio: [90, 360],
  rehearsing: [60, 240],
  performing: [45, 180],
  backstage: [20, 120],
  traveling: [60, 480],
  driving: [15, 120],
  idle: [10, 60],
};

function randomBetween(
  min: number,
  max: number
) {
  return Math.floor(
    Math.random() * (max - min + 1)
  ) + min;
}

function weightedPick(
  candidates: DominicCandidate[]
) {
  const total = candidates.reduce(
    (sum, item) => sum + item.weight,
    0
  );

  let roll = Math.random() * total;

  for (const candidate of candidates) {
    roll -= candidate.weight;

    if (roll <= 0) {
      return candidate;
    }
  }

  return candidates[candidates.length - 1];
}

function applyRecentPenalty(
  candidates: DominicCandidate[],
  previous: DominicState | null
): DominicCandidate[] {
  if (!previous) return candidates;

  const recentActivities = [
    previous.activity,
    ...(previous.recent ?? [])
      .slice(-5)
      .map((item) => item.activity),
  ];

  return candidates.map((candidate) => {
    const repeats =
      recentActivities.filter(
        (activity) =>
          activity === candidate.activity
      ).length;

    if (repeats === 0) {
      return candidate;
    }

    return {
      ...candidate,
      weight: Math.max(
        0.15,
        candidate.weight /
          (1 + repeats * 1.8)
      ),
    };
  });
}

function applyDailyHistoryBias(
  candidates: DominicCandidate[],
  recentActions: DominicRecentAction[]
): DominicCandidate[] {
  if (recentActions.length === 0) {
    return candidates;
  }

  return candidates.map((candidate) => {
    const timesDone =
      recentActions.filter(
        (action) =>
          action.activity === candidate.activity
      ).length;

    if (timesDone === 0) {
      return candidate;
    }

    let weight = candidate.weight;

    if (
      [
        "showering",
        "getting_dressed",
        "doing_laundry",
      ].includes(candidate.activity)
    ) {
      weight *= Math.pow(
        0.2,
        timesDone
      );
    } else if (
      [
        "working",
        "recording",
        "shopping",
        "with_friends",
      ].includes(candidate.activity)
    ) {
      weight *= Math.pow(
        0.5,
        timesDone
      );
    } else if (
      [
        "making_coffee",
        "cooking",
        "eating",
      ].includes(candidate.activity)
    ) {
      weight *= Math.pow(
        0.72,
        timesDone
      );
    } else {
      weight *=
        1 /
        (1 + timesDone * 0.55);
    }

    return {
      ...candidate,
      weight: Math.max(
        0.08,
        weight
      ),
    };
  });
}

function clampEnergy(value: number) {
  return Math.max(
    5,
    Math.min(100, value)
  );
}

function applyInternalStateBias(
  candidates: DominicCandidate[],
  previous: DominicState | null
): DominicCandidate[] {
  if (!previous) return candidates;

  const energy =
    previous.energy ?? 60;

  const mood =
    previous.mood ?? "calm";

  return candidates.map((candidate) => {
    let weight = candidate.weight;

    if (energy < 30) {
      if (
        [
          "sleeping",
          "napping",
          "relaxing",
          "scrolling",
          "watching_something",
        ].includes(candidate.activity)
      ) {
        weight *= 1.8;
      }

      if (
        [
          "working",
          "at_the_studio",
          "rehearsing",
          "performing",
          "traveling",
          "recording",
          "cleaning",
          "with_friends",
          "leaving_home",
        ].includes(candidate.activity)
      ) {
        weight *= 0.5;
      }
    }

    if (energy > 70) {
      if (
        [
          "walking",
          "cleaning",
          "playing_guitar",
          "recording",
          "working",
          "leaving_home",
        ].includes(candidate.activity)
      ) {
        weight *= 1.45;
      }
    }

    if (
      mood === "social" &&
      [
        "with_friends",
        "at_a_cafe",
        "on_the_phone",
        "getting_food",
      ].includes(candidate.activity)
    ) {
      weight *= 1.7;
    }

    if (
      mood === "focused" &&
      [
        "writing_music",
        "recording",
        "reading",
        "working",
      ].includes(candidate.activity)
    ) {
      weight *= 1.7;
    }

    if (
      mood === "restless" &&
      [
        "walking",
        "driving",
        "shopping",
        "leaving_home",
        "cleaning",
      ].includes(candidate.activity)
    ) {
      weight *= 1.6;
    }

    if (
      mood === "playful" &&
      [
        "playing_guitar",
        "listening_to_music",
        "with_friends",
        "driving",
      ].includes(candidate.activity)
    ) {
      weight *= 1.5;
    }

    if (
      mood === "tired" &&
      [
        "sleeping",
        "napping",
        "relaxing",
        "scrolling",
      ].includes(candidate.activity)
    ) {
      weight *= 1.8;
    }

    return {
      ...candidate,
      weight,
    };
  });
}

function applyWorldContextBias(
  candidates: DominicCandidate[],
  worldContext: DominicWorldContext[]
): DominicCandidate[] {
  if (worldContext.length === 0) {
    return candidates;
  }

  const togetherContext =
    worldContext.find(
      (item) => item.togetherNow === true
    );

  const sharedPlace =
    togetherContext?.place;

  const sharedActivity =
    togetherContext?.activity;

  return candidates.map((candidate) => {
    let weight = candidate.weight;

    if (togetherContext) {
      if (
        candidate.activity ===
        sharedActivity
      ) {
        weight *= 2.2;
      }

      if (
        candidate.location ===
        sharedPlace
      ) {
        weight *= 1.8;
      }

      if (
        [
          "relaxing",
          "eating",
          "listening_to_music",
          "watching_something",
          "playing_guitar",
        ].includes(candidate.activity)
      ) {
        weight *= 1.25;
      }

      if (
        [
          "leaving_home",
          "working",
          "shopping",
          "with_friends",
        ].includes(candidate.activity)
      ) {
        weight *= 0.45;
      }
    }

    return {
      ...candidate,
      weight,
    };
  });
}

function applyCommitmentBias(
  candidates: DominicCandidate[],
  commitments: DominicCommitment[],
  at: Date
): DominicCandidate[] {
  const nearby =
    commitments
      .map((commitment) => ({
        commitment,
        minutesUntil:
          (new Date(
            commitment.plannedFor
          ).getTime() -
            at.getTime()) /
          60_000,
      }))
      .filter(
        (item) =>
          item.minutesUntil >= -30 &&
          item.minutesUntil <= 180
      )
      .sort(
        (a, b) =>
          Math.abs(a.minutesUntil) -
          Math.abs(b.minutesUntil)
      )[0];

  if (!nearby) {
    return candidates;
  }

  const commitmentData =
  nearby.commitment.data &&
  typeof nearby.commitment.data === "object"
    ? nearby.commitment.data as Record<string, unknown>
    : null;

const place =
  typeof commitmentData?.place === "string"
    ? commitmentData.place.trim().toLowerCase()
    : "";

const isHomeCommitment =
  place.includes("home") ||
  place.includes("apartment") ||
  place.includes("casa") ||
  place.includes("living") ||
  place.includes("bedroom") ||
  place.includes("kitchen");

const isOutCommitment =
  place.length > 0 &&
  !isHomeCommitment;
  
  return candidates.map((candidate) => {
    let weight = candidate.weight;

    if (
  isHomeCommitment &&
  nearby.minutesUntil <= 45 &&
  nearby.minutesUntil >= -30
) {
  if (candidate.location !== "out") {
    weight *= 1.6;
  }

  if (
    candidate.activity ===
    "leaving_home"
  ) {
    weight *= 0.2;
  }
}

    if (
isOutCommitment &&
      nearby.minutesUntil <= 45 &&
  nearby.minutesUntil >= -30 &&
  candidate.location === "out"
) {
  weight *= 1.8;
}

    if (nearby.minutesUntil > 45) {
      if (
        [
          "getting_ready",
          "showering",
          "getting_dressed",
        ].includes(candidate.activity)
      ) {
        weight *= 1.7;
      }
    } else {
      if (
        candidate.activity ===
        "getting_ready"
      ) {
        weight *= 2.4;
      }

      if (
         isOutCommitment &&
  nearby.minutesUntil >= 0 &&
  candidate.activity ===
    "leaving_home"
) {
  weight *= 3.2;
}

if (
   isOutCommitment &&
  nearby.minutesUntil < 0 &&
  candidate.location === "out"
) {
  weight *= 2.2;
}

if (
   isOutCommitment &&
  nearby.minutesUntil < 0 &&
  candidate.activity ===
    "coming_home"
) {
  weight *= 0.35;
}
      
      if (
        [
          "sleeping",
          "napping",
        ].includes(candidate.activity)
      ) {
        weight *= 0.2;
      }
    }

    return {
      ...candidate,
      weight,
    };
  });
}

function evolveInternalState(
  previous: DominicState | null,
  activity: DominicActivity,
  hour: number
) {
  let energy =
    previous?.energy ??
    randomBetween(45, 80);

  if (activity === "sleeping") {
    energy += randomBetween(25, 45);
  } else if (activity === "napping") {
    energy += randomBetween(10, 25);
  } else if (
    [
      "working",
      "at_the_studio",
      "rehearsing",
      "performing",
      "traveling",
      "recording",
      "cleaning",
      "walking",
      "with_friends",
      "shopping",
    ].includes(activity)
  ) {
    energy -= randomBetween(7, 16);
  } else {
    energy += randomBetween(-5, 5);
  }

  if (hour >= 0 && hour < 6) {
    energy -= randomBetween(3, 10);
  }

  energy = clampEnergy(energy);

  const moods: DominicMood[] = [
    previous?.mood ?? "calm",
    "calm",
  ];

  if (energy < 30) {
    moods.push(
      "tired",
      "tired"
    );
  }

  if (
    [
      "with_friends",
      "at_a_cafe",
      "on_the_phone",
    ].includes(activity)
  ) {
    moods.push(
      "social",
      "social"
    );
  }

  if (
    [
      "writing_music",
      "recording",
      "at_the_studio",
      "rehearsing",
      "performing",
      "reading",
      "working",
    ].includes(activity)
  ) {
    moods.push(
      "focused",
      "focused"
    );
  }

  if (
    [
      "walking",
      "driving",
      "shopping",
    ].includes(activity)
  ) {
    moods.push("restless");
  }

  if (
    [
      "playing_guitar",
      "listening_to_music",
    ].includes(activity)
  ) {
    moods.push("playful");
  }

  const mood =
    moods[
      randomBetween(
        0,
        moods.length - 1
      )
    ];

  return {
    energy,
    mood,
  };
}

function homeCandidates(
  hour: number
): DominicCandidate[] {
  const candidates: DominicCandidate[] = [
    {
      activity: "relaxing",
      location: "living",
      weight: 3,
    },
    {
      activity: "scrolling",
      location: "bedroom",
      weight: 2,
    },
    {
      activity: "listening_to_music",
      location: "living",
      weight: 3,
    },
    {
      activity: "playing_guitar",
      location: "living",
      weight: 2.5,
    },
    {
      activity: "writing_music",
      location: "bedroom",
      weight: 2,
    },
    {
      activity: "reading",
      location: "bedroom",
      weight: 1.5,
    },
    {
      activity: "watching_something",
      location: "living",
      weight: 2,
    },
    {
      activity: "on_the_phone",
      location: "bedroom",
      weight: 1.5,
    },
    {
      activity: "cleaning",
      location: "living",
      weight: 0.7,
    },
    {
  activity: "getting_ready",
  location: "bedroom",
  weight: 0.35,
},
  ];

  if (hour >= 5 && hour < 11) {
    candidates.push(
      {
        activity: "making_coffee",
        location: "kitchen",
        weight: 5,
      },
      {
        activity: "showering",
        location: "bathroom",
        weight: 3,
      },
      {
        activity: "getting_dressed",
        location: "bedroom",
        weight: 3,
      },
      {
        activity: "cooking",
        location: "kitchen",
        weight: 2,
      }
    );
  }

  if (hour >= 11 && hour < 22) {
    candidates.push(
      {
        activity: "cooking",
        location: "kitchen",
        weight: 2.5,
      },
      {
        activity: "eating",
        location: "kitchen",
        weight: 1.5,
      },
      {
        activity: "doing_laundry",
        location: "bedroom",
        weight: 0.7,
      }
    );
  }

  if (hour >= 22 || hour < 7) {
    candidates.push(
      {
        activity: "sleeping",
        location: "bedroom",
        weight:
          hour >= 1 && hour < 6
            ? 12
            : 4,
      },
      {
        activity: "scrolling",
        location: "bedroom",
        weight: 3,
      },
      {
        activity: "listening_to_music",
        location: "bedroom",
        weight: 2,
      }
    );
  }

  candidates.push({
    activity: "leaving_home",
    location: "hall",
    weight:
      hour >= 9 && hour < 23
        ? 1.5
        : 0.25,
  });

  return candidates;
}

function outCandidates(
  hour: number
): DominicCandidate[] {
  const candidates: DominicCandidate[] = [
    {
      activity: "walking",
      location: "out",
      weight: 2,
    },
    {
      activity: "getting_food",
      location: "out",
      weight: 2,
    },
    {
      activity: "shopping",
      location: "out",
      weight: 1,
    },
    {
      activity: "at_a_cafe",
      location: "out",
      weight: 1.5,
    },
    {
      activity: "with_friends",
      location: "out",
      weight: 2,
    },
    {
      activity: "working",
      location: "out",
      weight: 2,
    },
    {
      activity: "recording",
      location: "out",
      weight: 2,
    },
    {
      activity: "at_the_studio",
      location: "out",
      weight: hour >= 11 && hour < 23 ? 3.5 : 1,
    },
    {
      activity: "rehearsing",
      location: "out",
      weight: hour >= 12 && hour < 22 ? 2 : 0.4,
    },
    {
      activity: "backstage",
      location: "out",
      weight: hour >= 16 && hour < 24 ? 0.9 : 0.15,
    },
    {
      activity: "performing",
      location: "out",
      weight: hour >= 18 && hour < 24 ? 0.65 : 0.05,
    },
    {
      activity: "traveling",
      location: "out",
      weight: 0.55,
    },
    {
      activity: "driving",
      location: "out",
      weight: 1,
    },
    {
      activity: "coming_home",
      location: "hall",
      weight: 2,
    },
  ];

  if (hour >= 23 || hour < 7) {
    candidates.push({
      activity: "coming_home",
      location: "hall",
      weight: 8,
    });
  }

  return candidates;
}

// Temporary product preference: Dominic's autonomous routine stays at home.
// Explicit user-approved world actions may still create an outside scene.
const DOMINIC_HOME_ONLY_AUTONOMY = true;

function candidatesAfter(
  previous: DominicState | null,
  hour: number
): DominicCandidate[] {
  if (!previous) {
    return [
      ...homeCandidates(hour),
      ...outCandidates(hour).filter(
        (item) =>
          item.activity !== "coming_home"
      ),
    ];
  }

  if (previous.activity === "cooking") {
    return [
      {
        activity: "eating",
        location: "kitchen",
        weight: 10,
      },
      ...homeCandidates(hour),
    ];
  }

  if (previous.activity === "eating") {
    return [
      {
        activity: "washing_dishes",
        location: "kitchen",
        weight: 6,
      },
      {
        activity: "relaxing",
        location: "living",
        weight: 5,
      },
      ...homeCandidates(hour),
    ];
  }

  if (
    previous.activity ===
    "leaving_home"
  ) {
    return outCandidates(hour).filter(
      (item) =>
        item.activity !== "coming_home"
    );
  }

  if (
    previous.location === "out"
  ) {
    return outCandidates(hour);
  }

  if (
    previous.activity ===
    "coming_home"
  ) {
    return homeCandidates(hour).filter(
      (item) =>
        item.activity !== "leaving_home"
    );
  }

  if (
    previous.activity === "sleeping"
  ) {
    return [
      {
        activity: "waking_up",
        location: "bedroom",
        weight: 10,
      },
      {
        activity: "scrolling",
        location: "bedroom",
        weight: 2,
      },
    ];
  }

  if (
    previous.activity === "waking_up"
  ) {
    return [
      {
        activity: "showering",
        location: "bathroom",
        weight: 4,
      },
      {
        activity: "making_coffee",
        location: "kitchen",
        weight: 5,
      },
      {
        activity: "scrolling",
        location: "bedroom",
        weight: 1,
      },
    ];
  }

  return homeCandidates(hour).filter(
    (candidate) =>
      !(
        candidate.activity ===
          previous.activity &&
        candidate.location ===
          previous.location
      )
  );
}

export function createNextDominicState(
  previous: DominicState | null,
  at = new Date(),
  worldContext: DominicWorldContext[] = [],
  recentActions: DominicRecentAction[] = [],
  commitments: DominicCommitment[] = []
): DominicState {
  const hour = getBrazilHour(at);
  const biasedCandidates = applyCommitmentBias(
    applyWorldContextBias(
      applyInternalStateBias(
        applyDailyHistoryBias(
          applyRecentPenalty(candidatesAfter(previous, hour), previous),
          recentActions,
        ),
        previous,
      ),
      worldContext,
    ),
    commitments,
    at,
  );
  const eligibleCandidates = DOMINIC_HOME_ONLY_AUTONOMY
    ? biasedCandidates.filter(
        (item) => item.location !== "out" && item.activity !== "leaving_home",
      )
    : biasedCandidates;
  const homeFallback = homeCandidates(hour).filter(
    (item) => item.location !== "out" && item.activity !== "leaving_home",
  );
  const candidate = weightedPick(
    eligibleCandidates.length > 0 ? eligibleCandidates : homeFallback,
  );
  
  const [minMinutes, maxMinutes] =
    ACTIVITY_DURATION[
      candidate.activity
    ] ?? [20, 90];

  const durationMinutes =
    randomBetween(
      minMinutes,
      maxMinutes
    );

  const nextChangeAt =
    new Date(
      at.getTime() +
        durationMinutes * 60_000
    );

  const recent =
  previous
    ? [
        ...(previous.recent ?? []),
        {
          activity: previous.activity,
          location: previous.location,
          endedAt: at.toISOString(),
        },
      ].slice(-8)
    : [];

  const internal =
  evolveInternalState(
    previous,
    candidate.activity,
    getBrazilHour(at)
  );

  return {
    location: candidate.location,
    activity: candidate.activity,
    mood: internal.mood,
energy: internal.energy,
    recent,
    startedAt: at.toISOString(),
    nextChangeAt:
      nextChangeAt.toISOString(),
    source: "autonomous",
  };
}

export async function applyDominicWorldStateAction({
  userId,
  location,
  activity,
  detail,
}: {
  userId: string;
  location: DominicLocation;
  activity: DominicActivity;
  detail?: string | null;
}): Promise<DominicState> {
  const previous =
    await loadDominicState(userId);

  const now = new Date();
  const duration =
    ACTIVITY_DURATION[
      activity
    ] ?? [15, 60];

  const minutes =
    randomBetween(
      duration[0],
      duration[1]
    );

  const state: DominicState = {
    location,
    activity,
    detail:
      detail?.trim() ||
      undefined,
    mood:
      previous?.mood ??
      "calm",
    energy:
      previous?.energy ??
      65,
    recent:
      previous
        ? [
            ...(previous.recent ?? []),
            {
              activity:
                previous.activity,
              location:
                previous.location,
              endedAt:
                now.toISOString(),
            },
          ].slice(-8)
        : [],
    startedAt:
      now.toISOString(),
    nextChangeAt:
      new Date(
        now.getTime() +
          minutes * 60_000
      ).toISOString(),
    source: "event",
  };

  await saveDominicState(
    userId,
    state
  );

  await recordDominicAction(
    userId,
    state
  );

  await syncDominicActiveContext(
    userId,
    state
  );

  await syncDominicWardrobeAutonomy({
    userId,
    state,
  }).catch((error) => {
    console.error(
      "Could not sync wardrobe after Dominic world action:",
      error
    );
  });

  return state;
}

export async function getCurrentDominicState(
  userId: string
): Promise<DominicState> {
  let state =
    await loadDominicState(userId);

  const now = new Date();

  const worldContext =
  await loadDominicWorldContext(
    userId
  );

  const recentActions =
  await loadRecentDominicActions(
    userId
  );

  const commitments =
  await loadDominicCommitments(
    userId,
    now
  );
if (!state) {
  state =
 createNextDominicState(
  null,
  now,
  worldContext,
  recentActions,
  commitments
);
  await saveDominicState(
    userId,
    state
  );

  await recordDominicAction(
  userId,
  state
);
  
  await syncDominicActiveContext(
    userId,
    state
  );

  await syncDominicWardrobeAutonomy({
    userId,
    state,
  }).catch((error) => {
    console.error(
      "Could not sync Dominic wardrobe autonomy:",
      error
    );
  });

  return state;
}
  
  let changes = 0;

  // The app cannot observe Dominic while it is closed. When his saved activity
  // has expired, resume from the current clock with one plausible transition.
  // Do not backfill fictional activities at timestamps nobody actually observed.
  if (new Date(state.nextChangeAt).getTime() <= now.getTime()) {
    state = createNextDominicState(
      state,
      now,
      worldContext,
      recentActions,
      commitments
    );
    await recordDominicAction(userId, state);
    changes = 1;
  }

 if (changes > 0) {
  await saveDominicState(
    userId,
    state
  );
}

await syncDominicActiveContext(
  userId,
  state
);

await syncDominicWardrobeAutonomy({
  userId,
  state,
}).catch((error) => {
  console.error(
    "Could not sync Dominic wardrobe autonomy:",
    error
  );
});

return state;
}
