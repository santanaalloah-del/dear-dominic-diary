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

  test("retries stale and malformed opportunities instead of silently expiring them", () => {
    expect(brain).toContain('decision_reason: "invalid_schedule_requeued"');
    expect(brain).toContain('decision_reason: "opportunity_requeued_after_delay"');
    expect(brain).not.toContain('status: "skipped"');
    expect(brain).toContain('status: "pending"');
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

  test("processed generic opportunities occupy the daily slot and failures retry", () => {
    expect(scheduler.match(/\.neq\("status", "cancelled"\)/g)?.length).toBe(2);
    expect(scheduler).not.toContain('("cancelled","skipped")');
    expect(brain).toContain('decision_reason: "opportunity_requeued_after_delay"');
    expect(brain).not.toContain('decision_reason: "generic_opportunity_expired"');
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

  test("keeps the push dispatcher delivery-only while enabling scheduled fictional-life authoring", () => {
    expect(scheduler).toContain("const PROACTIVE_ENABLED = true");
    expect(brain).toContain("if (!onlyPreparedFollowups && !onlyScheduledInitiatives)");
    expect(dispatcher).toContain("only_prepared_followups: true");
    expect(dispatcher).not.toContain("/functions/v1/proactive-scheduler");
    expect(dispatcher).not.toContain("only_scheduled_initiatives: true");
    const backgroundGuard = brain.indexOf("if (!onlyPreparedFollowups && !onlyScheduledInitiatives)");
    const databaseRead = brain.indexOf('.from("proactive_events")', backgroundGuard);
    const paidModelPath = brain.indexOf('await supabase.rpc("reserve_ai_budget"');
    expect(backgroundGuard).toBeGreaterThan(-1);
    expect(backgroundGuard).toBeLessThan(databaseRead);
    expect(backgroundGuard).toBeLessThan(paidModelPath);
  });

  test("keeps scheduled generic opportunities active and handed to Brain2", () => {
    expect(scheduler).toContain("const PROACTIVE_ENABLED = true");
    expect(scheduler).toContain("One required proactive opportunity per Brazil calendar day");
    expect(brain).toContain("only_scheduled_initiatives");
    expect(dispatcher).toContain("prepared_followups: preparedFollowups");
    expect(dispatcher).not.toContain("proactiveSchedule");
  });
});

describe("Dominic initiative decisions require action", () => {
  test("Brain2 requires a send plus new life and diary artifacts", () => {
    expect(brain).toContain('if (parsed.decision !== "send")');
    expect(brain).not.toContain('decision === "skip"');
    expect(brain).not.toContain('decision === "reschedule"');
    expect(brain).toContain("The only valid decision is \"send\".");
    expect(brain).toContain("Required life_event:");
    expect(brain).toContain("diary_entry is REQUIRED");
    expect(brain).not.toContain('status: "skipped"');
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

  test("ordinary chat boundary cannot disable proactive fictional-life actions", () => {
    expect(service).toContain("AUTONOMY AND BACKGROUND ACTIVITY BOUNDARY:");
    expect(service).toContain("separate proactive-brain system");
    expect(brain).toContain("Every scheduled opportunity MUST produce a new message");
    expect(brain).toContain("Original fictional events in Dominic's own world are explicitly required and welcome.");
  });
});

describe("meaningful song sharing is event-driven and verifiable", () => {
  test("Brain2 verifies a song before sending and recovers without another model call", () => {
    expect(brain).toContain("prepareMusicShare");
    expect(brain).toContain("persistMusicShare");
    expect(brain).toContain("The selected song could not be verified; retry the same opportunity with fresh generation.");
    expect(brain).toContain("music_share_persistence_retry");
    expect(brain).toContain("music_share: preparedMusicShare");
    expect(brain).toContain("music_share_created: musicShareCreated");
    const priorRecovery = brain.indexOf("const recoveredMusicShare = priorMessages[0].attachment_context?.music_share;");
    const modelDecision = brain.indexOf("decision = await callGemini");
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
  test("does not suppress a due initiative because chat was recently active", () => {
    expect(brain).not.toContain("recent_active_conversation");
    expect(brain).not.toContain("deferred_until_chat_is_quiet");
    expect(brain).not.toContain("deferred_after_recent_proactive_message");
  });

  test("keeps proactive text separate from Photo Engine", () => {
    expect(scheduler).not.toContain("photo-background-worker");
    expect(brain).not.toContain("photo-background-worker");
  });
});
