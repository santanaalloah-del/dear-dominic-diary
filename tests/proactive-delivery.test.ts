import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url), "utf8");
const scheduler = readFileSync(new URL("../supabase/functions/proactive-scheduler/index.ts", import.meta.url), "utf8");
const dispatcher = readFileSync(new URL("../supabase/functions/push-dispatcher/index.ts", import.meta.url), "utf8");
const heartbeat = readFileSync(new URL("../src/routes/api.dominic-heartbeat.ts", import.meta.url), "utf8");
const state = readFileSync(new URL("../src/lib/dominic-state.ts", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const service = readFileSync(new URL("../supabase/functions/clever-service/index.ts", import.meta.url), "utf8");
const music = readFileSync(new URL("../supabase/functions/_shared/music-autonomy.ts", import.meta.url), "utf8");

describe("proactive Chat delivery is safe from duplicated paid sends", () => {
  test("finds a previously delivered event before reserving AI budget", () => {
    expect(brain).toContain('.contains("attachment_context", {');
    expect(brain).toContain('decision: "already_sent"');
    expect(brain.indexOf('decision: "already_sent"')).toBeLessThan(brain.indexOf('await supabase.rpc("reserve_ai_budget"'));
  });

  test("persists the push outbox before finalizing proactive message delivery", () => {
    expect(brain.indexOf('.from("messages")')).toBeLessThan(brain.indexOf("persistedMessageId = insertedMessage.id;"));
    const committedMessage = brain.indexOf("persistedMessageId = insertedMessage.id;");
    const pushOutbox = brain.indexOf("await ensureMessagePushOutbox(supabase, userId, insertedMessage.id, message", committedMessage);
    const finalizeEvent = brain.indexOf("const { data: committed, error: deliveryError }", committedMessage);
    expect(committedMessage).toBeGreaterThan(-1);
    expect(pushOutbox).toBeGreaterThan(committedMessage);
    expect(pushOutbox).toBeLessThan(finalizeEvent);
    expect(brain.indexOf('status: "sent"', finalizeEvent)).toBeGreaterThan(finalizeEvent);
    expect(brain.indexOf("message_id: insertedMessage.id,", finalizeEvent)).toBeGreaterThan(finalizeEvent);
  });

  test("expires stale generic opportunities but preserves delayed event-driven initiatives", () => {
    expect(brain).toContain('decision_reason: "invalid_opportunity_schedule"');
    expect(brain).toContain('decision_reason: "generic_opportunity_expired"');
    expect(brain).toContain('decision_reason: "opportunity_requeued_after_delay"');
    expect(brain).toContain('status: "skipped"');
    expect(brain).toContain('status: "pending"');
    expect(brain.indexOf("generic_opportunity_expired")).toBeLessThan(brain.indexOf("Atomic-ish claim"));
    expect(brain.indexOf("opportunity_requeued_after_delay")).toBeLessThan(brain.indexOf('await supabase.rpc("reserve_ai_budget"'));
  });

  test("validates the model key before reserving AI budget", () => {
    expect(brain.indexOf('if (!geminiApiKey) throw new Error("Missing OPENROUTER_API_KEY.")'))
      .toBeLessThan(brain.indexOf('await supabase.rpc("reserve_ai_budget"'));
  });

  test("retries prepared follow-up push failures before marking the event sent", () => {
    expect(brain).toContain('decision_reason: "prepared_followup_push_outbox_retry"');
    expect(brain.indexOf("await ensureMessagePushOutbox(supabase, userId, insertedMessage.id") )
      .toBeLessThan(brain.indexOf("const { data: committed, error: deliveryError }"));
    expect(brain).toContain("voice_note: proactiveVoiceNoteCreated");
  });

  test("requires a push outbox row before finalizing proactive message delivery", () => {
    expect(brain).toContain("async function ensureMessagePushOutbox(");
    expect(brain).toContain("await ensureMessagePushOutbox(supabase, userId, insertedMessage.id, message");
    expect(brain).toContain("await ensureMessagePushOutbox(\n          supabase, userId, existingMessageId");
    expect(brain).toContain("push_outbox_recovery_retry");
    expect(brain).not.toContain("Proactive push enqueue failed; message remains sent");
  });

  test("checks database errors when rescheduling provider and technical failures", () => {
    expect(brain).toContain("if (budgetRetryError) throw budgetRetryError;");
    expect(brain).toContain("if (providerRetryError) throw providerRetryError;");
    expect(brain).toContain("if (processingRetryError) throw processingRetryError;");
  });

  test("strips optional JSON code fences and backs off transient processing failures", () => {
    expect(brain).toContain('replace(/^\\`\\`\\`(?:json)?\\s*/i');
    expect(brain).toContain('replace(/\\s*\\`\\`\\`$/i');
    expect(brain).toContain('scheduled_for: new Date(Date.now() + 15 * 60_000).toISOString()');
  });

  test("recovers abandoned processing claims before selecting due opportunities", () => {
    expect(brain).toContain("staleClaimBefore");
    expect(brain).toContain('decision_reason: "stale_processing_recovered"');
    expect(brain).toContain('.eq("status", "processing")');
    expect(brain).toContain('.or(`processed_at.lt.${staleClaimBefore},processed_at.is.null`)');
    expect(brain.indexOf("stale_processing_recovered")).toBeLessThan(brain.indexOf("Find one due opportunity"));
    expect(brain.indexOf("stale_processing_recovered")).toBeLessThan(brain.indexOf("Atomic-ish claim"));
  });

  test("persists an optional Date invitation as a real unconfirmed Diary item and Chat card", () => {
    expect(brain).toContain('{ type: "date_idea"; title: string; place: string | null; note: string }');
    expect(brain).toContain('rawAction?.type === "date_idea"');
    expect(brain).toContain('kind: "date", owner: "dominic"');
    expect(brain).toContain('source: "dominic_chat_invitation", invitation_pending: true');
    expect(brain).toContain('requires_user_action: true');
    expect(brain).toContain('media_type: "shared_item", shared_item_id: item.id, shared_kind: "date"');
    expect(brain).toContain('body: message, event_at: now');
    expect(brain).toContain('.select("id,attachment_context,content")');
    expect(brain).toContain('persistProactiveWorldAction(supabase, userId, event.id, recoveredAction, priorMessages[0].content)');
    expect(chat).toContain('details.source !== "dominic_chat_invitation" || details.invitation_pending !== true');
    expect(chat).toContain('message.sharedKind === "date"');
    expect(chat).toContain('idea_accepted_at: now');
    expect(chat).toContain('details.accepted_by === "alloah"');
    expect(chat).toContain('details.invitation_pending === true');
    expect(chat).toContain('invitationResponses[message.diaryItemId ?? ""] === "confirmed"');
    expect(chat).toContain("Your Date is confirmed");
    expect(brain).toContain("A Date idea is only an invitation, never a booking or an agreed plan.");
    expect(brain).not.toContain("dominic-life-loop");
  });

  test("recovers persisted messages without resending or rebilling", () => {
    expect(brain).toContain("if (persistedMessageId !== null)");
    expect(brain).toContain("recovered_after_message_persisted");
    expect(brain).not.toContain("throw pushOutboxError;");
    expect(brain).not.toContain("throw livedEventError;");
    expect(brain).not.toContain("throw conversationUpdateError;");
  });

  test("grounds proactive messages in saved music and recorded life events", () => {
    expect(brain).toContain('.eq("kind", "song")');
    expect(brain).toContain('.from("lived_events")');
    expect(brain).toContain("DOMINIC'S SAVED MUSIC");
    expect(brain).toContain("RECENT RECORDED LIFE EVENTS");
    expect(brain).toContain("never claim an old event is happening now");
  });

  test("keeps continuity reads separate from the disabled Life Loop", () => {
    expect(brain).toContain("These reads do not invoke an AI model.");
    expect(brain).not.toContain("dominic-life-loop");
  });
});

describe("Dominic spontaneous opportunity scheduling", () => {
  test("schedules one optional generic opportunity per day, not a message quota", () => {
    expect(scheduler).toContain("function chooseOpportunityCount(_seed: string)");
    expect(scheduler).toContain("return 1;");
    expect(scheduler).not.toContain("return 2;");
    expect(scheduler).not.toContain("return 3;");
  });

  test("skipped generic opportunities still occupy the daily slot", () => {
    expect(scheduler.match(/\.neq\("status", "cancelled"\)/g)?.length).toBe(2);
    expect(scheduler).not.toContain('("cancelled","skipped")');
    expect(brain).toContain('decision_reason: "generic_opportunity_expired"');
  });

  test("merges legacy date-range opportunities even when new-format slots exist", () => {
    expect(scheduler).toContain("const existingById = new Map(");
    expect(scheduler).toContain(".gte(\"scheduled_for\", dayStart.toISOString())");
    expect(scheduler).not.toContain("if ((existing?.length ?? 0) === 0)");
  });

  test("uses a 00-23 local clock so midnight does not suppress today's morning windows", () => {
    expect(scheduler).toContain('hourCycle: "h23"');
    expect(scheduler).not.toContain('hour12: false');
  });

  test("keeps the daily draw stable and prevents duplicate schedule slots", () => {
    expect(scheduler).toContain('const dailySeed = `${userId}:${targetDateKey}`');
    expect(scheduler).toContain("chooseOpportunityCount(dailySeed)");
    expect(scheduler).toContain('createSeededRandom(`${dailySeed}:windows`)');
    expect(scheduler).toContain('opportunityCount - (existing?.length ?? 0)');
    expect(scheduler).toContain(".slice(0, remainingOpportunities)");
    expect(scheduler).toContain("daily_target_count:");
  });

  test("surfaces a failed Brain2 handoff from the scheduler", () => {
    expect(scheduler).toContain("ok: brainResponse.ok");
    expect(scheduler).toContain("const brainHandoffOk =");
    expect(scheduler).toContain("brainHandoffOk ? 200 : 503");
    expect(dispatcher).toContain("older_pending_messages_included_in_dispatch");
  });


  test("checks persistence of every OneSignal retry and terminal outcome", () => {
    expect(dispatcher).toContain("networkRetryError");
    expect(dispatcher).toContain("network_retry_persistence_failed");
    expect(dispatcher).toContain("providerUpdateError");
    expect(dispatcher).toContain("provider_outcome_persistence_failed");
    expect(dispatcher).toContain("invalidAcceptanceError");
    expect(dispatcher).toContain("invalid_acceptance_persistence_failed");
  });

  test("dispatches all pending outbox rows regardless of age", () => {
    const pendingQuery = dispatcher.slice(dispatcher.indexOf('const { data: rows, error: rowsError }'), dispatcher.indexOf('if (rowsError)'));
    expect(pendingQuery).toContain('.eq("status", "pending")');
    expect(pendingQuery).not.toContain('.gte("created_at", cutoff)');
    expect(dispatcher).toContain('failure_reason: `device_lookup_retry:');
  });

  test("recovers only stale push claims and leaves active sends untouched", () => {
    expect(dispatcher).toContain("processing_started_at:");
    expect(dispatcher).toContain("staleAfterMs = marker ? 20 * 60_000 : 30 * 60_000");
    expect(dispatcher).toContain('recovered_stale_processing_claim');
    expect(dispatcher).not.toContain('.update({ status: "pending" })\n    .eq("status", "processing")');
  });

  test("routes generic and verified music opportunities through Brain2 authorship", () => {
    expect(scheduler).toContain("const PROACTIVE_ENABLED = true");
    expect(brain).not.toContain("genericInitiativeFallback");
    expect(brain).not.toContain("Dominic chose to reach out on his own.");
    expect(brain).not.toContain('message: "I wanted to send you this one: "');
    expect(brain).toContain("only_scheduled_initiatives");
    expect(brain).toContain("DOMINIC'S SAVED MUSIC");
    expect(brain).toContain("SCHEDULED GENERIC OPPORTUNITY RULE");
    expect(brain).toContain("A scheduled opportunity is a chance to consider a meaningful initiative, never an obligation");
    expect(brain).toContain('decision: "skip"');
    expect(brain).toContain('await supabase.rpc("reserve_ai_budget"');
    expect(dispatcher).toContain("/functions/v1/proactive-scheduler");
    expect(scheduler).toContain("only_scheduled_initiatives: true");
    expect(dispatcher).not.toContain("only_scheduled_initiatives: true");
  });

  test("keeps conversation cooldowns and the daily sent-message cadence as deferrals", () => {
    expect(brain).toContain("recent_active_conversation");
    expect(brain).toContain("deferred_after_recent_proactive_message");
    expect(brain).toContain('status: "pending"');
    expect(brain).toContain('decision_reason: "daily_initiative_cadence_deferred_until_tomorrow"');
    expect(brain).toContain('.from("proactive_events")');
    expect(brain).toContain('.in("event_type", ["conversation_opportunity", "life_consequence", "dominic_state_checkin"])');
    expect(brain).toContain("event_type.eq.dominic_state_checkin");
    expect(brain).toContain('.gte("processed_at", brazilDay.start.toISOString())');
    expect(brain).toContain(".limit(3)");
    expect(brain).toContain('decision: "skip"');
    expect(brain).toContain('status: "skipped"');
  });
});

describe("Dominic initiative decisions allow meaningful silence", () => {
  test("Brain2 accepts send, skip or reschedule without a canned fallback", () => {
    expect(brain).toContain('if (!["send", "skip", "reschedule"].includes(parsed.decision))');
    expect(brain).toContain('decision: "skip"');
    expect(brain).toContain('status: "skipped"');
    expect(brain).not.toContain("genericInitiativeFallback");
    expect(brain).toContain("SCHEDULED GENERIC OPPORTUNITY RULE");
    expect(brain).not.toContain("SCHEDULED GENERIC OPPORTUNITY OVERRIDE");
  });

  test("legacy heartbeat is retired instead of running a second personality pipeline", () => {
    expect(heartbeat).toContain("legacy heartbeat is retired");
    expect(heartbeat).toContain("Brain2 proactive-brain pipeline");
    expect(heartbeat).not.toContain('status: "skipped"');
  });

  test("state check-ins are never scheduled less than eight minutes from now", () => {
    const schedulerBody = state.slice(state.indexOf("export async function scheduleDominicStateCheckIn"), state.indexOf("export type DominicInteractionDecision"));
    expect(schedulerBody).toContain("Math.max(\n      now + 8 * 60_000");
    expect(schedulerBody).toContain("Math.min(now + delayMinutes * 60_000, nextChangeOrFallback)");
  });

  test("state-check-in scheduling surfaces database read and insert failures", () => {
    const schedulerBody = state.slice(state.indexOf("export async function scheduleDominicStateCheckIn"), state.indexOf("export type DominicInteractionDecision"));
    expect(schedulerBody).toContain("if (pendingError) throw pendingError;");
    expect(schedulerBody).toContain("if (insertError) throw insertError;");
  });

  test("the legacy state helper and chat delivery helper retain their retry safeguards", () => {
    expect(state).toContain('decision: "send" | "reschedule"');
    expect(state).not.toContain('decision: "skip"');
    expect(state).not.toContain('status: "skipped"');
    expect(state).toContain('status: "pending"');
    expect(chat).not.toContain('status: "skipped"');
    expect(chat).toContain("The proactive generator returned no message; retry with refreshed context.");
    expect(chat).toContain("Dominic state unavailable; retry after context refresh.");
  });

  test("Chat Brain2 prevents routine simulation and accepts meaningful silence", () => {
    expect(service).toContain("AUTONOMY AND BACKGROUND ACTIVITY BOUNDARY:");
    expect(service).toContain("Autonomy does not mean continuous off-screen simulation.");
    expect(service).toContain("silence is correct.");
    expect(brain).toContain("Never invent an activity, mood, discovery, or event to justify a message.");
  });
});

describe("meaningful song sharing is event-driven and verifiable", () => {
  test("Brain2 verifies a song before sending and recovers without another model call", () => {
    expect(brain).toContain("prepareMusicShare");
    expect(brain).toContain("persistMusicShare");
    expect(brain).toContain("music_share_unverified_or_archived");
    expect(brain).toContain("music_share_persistence_retry");
    expect(brain).toContain("music_share: preparedMusicShare");
    expect(brain).toContain("music_share_created: musicShareCreated");
    const priorRecovery = brain.indexOf("const recoveredMusicShare = priorMessages[0].attachment_context?.music_share;");
    const modelDecision = brain.indexOf("const decision = await callGemini");
    expect(priorRecovery).toBeGreaterThan(-1);
    expect(priorRecovery).toBeLessThan(modelDecision);
    expect(music).not.toContain('from("character_actions")');
    expect(music).toContain('url.searchParams.set("country", "BR")');
  });

  test("a verified song becomes a Music item and a shared-song Chat card", () => {
    expect(music).toContain('kind: "song"');
    expect(music).toContain('shared_kind: "song"');
    expect(music).toContain('media_type: "shared_item"');
    expect(music).toContain('relation: "shared"');
    expect(music).toContain('source_type: "dominic_proactive_brain"');
    expect(music).toContain('source_context_type: "proactive_event"');
    expect(music).toContain('event_type: "shared_discovery"');
    expect(music).toContain('last_proactive_event_id: sourceContextId');
  });

  test("music share cannot be combined with a second persistent world action", () => {
    expect(brain).toContain("if (parsed.music_intent) parsed.world_action = null;");
    expect(brain).toContain("Never combine music_intent with world_action.");
  });
});
describe("proactive AI spend and feature boundaries", () => {
  test("preflights quiet chat and proactive spacing before reserving model budget", () => {
    const paidReservation = brain.indexOf('await supabase.rpc("reserve_ai_budget"');
    expect(brain.indexOf("recent_active_conversation")).toBeLessThan(paidReservation);
    expect(brain.indexOf("deferred_after_recent_proactive_message")).toBeLessThan(paidReservation);
  });

  test("keeps proactive text separate from Photo Engine", () => {
    expect(scheduler).not.toContain("photo-background-worker");
    expect(brain).not.toContain("photo-background-worker");
  });
});
