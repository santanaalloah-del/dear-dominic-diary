import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
describe("proactive Chat delivery is safe from duplicated paid sends", () => {
 const s = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url),"utf8");
 test("finds a previously delivered event before reserving AI budget",()=>{
   expect(s).toContain('.contains("attachment_context", {');
   expect(s).toContain('decision: "already_sent"');
   expect(s.indexOf('decision: "already_sent"')).toBeLessThan(s.indexOf('await supabase.rpc("reserve_ai_budget"'));
 });
 test("commits message delivery before optional notification and memory steps",()=>{
   expect(s.indexOf('.from("messages")')).toBeLessThan(s.indexOf('persistedMessageId = insertedMessage.id;'));
   expect(s.indexOf('persistedMessageId = insertedMessage.id;')).toBeLessThan(s.indexOf('record_brain2_message_event'));
   const committedMessage = s.indexOf('persistedMessageId = insertedMessage.id;');
   const pushAfterCommit = s.indexOf('.from("push_outbox")', committedMessage);
   expect(committedMessage).toBeGreaterThan(-1);
   expect(s.indexOf('status: "sent"', committedMessage)).toBeLessThan(pushAfterCommit);
   expect(s.indexOf('message_id: insertedMessage.id,', committedMessage)).toBeLessThan(pushAfterCommit);
 });
 test("expires stale opportunities before claiming or spending AI budget",()=>{
   expect(s).toContain("MAX_OPPORTUNITY_AGE_MS = 3 * 60 * 60 * 1000");
   expect(s).toContain('decision_reason: "opportunity_expired_before_processing"');
   expect(s).toContain('decision: "expired"');
   expect(s.indexOf("opportunity_expired_before_processing")).toBeLessThan(s.indexOf("Atomic-ish claim"));
   expect(s.indexOf("opportunity_expired_before_processing")).toBeLessThan(s.indexOf('await supabase.rpc("reserve_ai_budget"'));
 });
 test("outbox errors no longer trigger resends, billing or fake unsent status",()=>{
   expect(s).toContain('if (persistedMessageId !== null)');
   expect(s).toContain('recovered_after_message_persisted');
   expect(s).not.toContain('throw pushOutboxError;');
   expect(s).not.toContain('throw livedEventError;');
   expect(s).not.toContain('throw conversationUpdateError;');
 });
 test("grounds proactive messages in saved music and recorded life events without inventing current activity",()=>{
   expect(s).toContain('.from("diario_items")');
   expect(s).toContain('.eq("kind", "song")');
   expect(s).toContain('.from("lived_events")');
   expect(s).toContain("DOMINIC'S SAVED MUSIC");
   expect(s).toContain("RECENT RECORDED LIFE EVENTS");
   expect(s).toContain("never claim an old event is happening now");
   expect(s).toContain("Do not invent studio sessions, rehearsals, friends, work shifts, or completed activities");
 });
 test("keeps the continuity enrichment read-only and independent of the disabled life loop",()=>{
   expect(s).toContain("These reads do not invoke an AI model.");
   expect(s).not.toContain("dominic-life-loop");
 });
});

describe("Dominic spontaneous opportunity scheduling", () => {
 const scheduler = readFileSync(new URL("../supabase/functions/proactive-scheduler/index.ts", import.meta.url),"utf8");
 const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url),"utf8");
 const dispatcher = readFileSync(new URL("../supabase/functions/push-dispatcher/index.ts", import.meta.url),"utf8");
 test("uses a variable weighted daily count capped at three",()=>{
   expect(scheduler).toContain("function chooseOpportunityCount(seed: string)");
   expect(scheduler).toContain("if (draw < 0.12) return 0");
   expect(scheduler).toContain("if (draw < 0.35) return 1");
   expect(scheduler).toContain("if (draw < 0.70) return 2");
   expect(scheduler).toContain("return 3;");
   expect(scheduler).not.toContain("return 4;");
   expect(scheduler).not.toContain("return 5;");
 });
 test("keeps the daily draw stable across scheduler retries and prevents over-scheduling",()=>{
   expect(scheduler).toContain('const dailySeed = `${userId}:${targetDateKey}`');
   expect(scheduler).toContain('createSeededRandom(`${seed}:daily-count`)');
   expect(scheduler).toContain('createSeededRandom(`${dailySeed}:windows`)');
   expect(scheduler).toContain('opportunityCount - (existing?.length ?? 0)');
   expect(scheduler).toContain('.slice(0, remainingOpportunities)');
   expect(scheduler).toContain('daily_target_count:');
 });
 test("keeps spontaneous scheduling enabled and sends generic initiatives without a paid decision",()=>{
   expect(scheduler).toContain("const PROACTIVE_ENABLED = true");
   expect(brain).toContain("Dominic chose to reach out on his own.");
   expect(brain).toContain("genericInitiativeFallback(String(event.id))");
   expect(brain).toContain('decision: "send"');
   expect(brain).not.toContain("legacy_paid_generic_proactive_disabled");
   expect(brain).toContain("only_scheduled_initiatives");
   expect(brain).toContain("context->>source.eq.dominic_music_autonomy");
   expect(brain).toContain('event.context?.source === "dominic_music_autonomy"');
   const musicBranch = brain.indexOf('event.context?.source === "dominic_music_autonomy"');
   const paidReservation = brain.indexOf('await supabase.rpc("reserve_ai_budget"');
   expect(musicBranch).toBeGreaterThan(-1);
   expect(musicBranch).toBeLessThan(paidReservation);
   expect(brain).toContain('message: "I wanted to send you this one: "');
   expect(dispatcher).toContain("/functions/v1/proactive-scheduler");
   expect(scheduler).toContain("only_scheduled_initiatives: true");
   expect(scheduler.indexOf("/functions/v1/proactive-brain")).toBeGreaterThan(-1);
   expect(dispatcher).not.toContain("only_scheduled_initiatives: true");
 });
});

describe("proactive AI spend is tied to a deliverable chat initiative", () => {
 const scheduler = readFileSync(new URL("../supabase/functions/proactive-scheduler/index.ts", import.meta.url),"utf8");
 const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url),"utf8");
 test("preflights an existing quiet conversation and recent proactive spacing before reserving AI budget",()=>{
   expect(brain).toContain("recent_active_conversation");
   expect(brain).toContain("deferred_after_recent_proactive_message");
   expect(brain.indexOf("recent_proactive_message")).toBeLessThan(brain.indexOf('await supabase.rpc("reserve_ai_budget"'));
 });
 test("generic proactive delivery bypasses model budget and send/skip decision gates",()=>{
   const genericBranch = brain.indexOf('if (event.context?.generated_by === "proactive-scheduler")');
   const paidReservation = brain.indexOf('await supabase.rpc("reserve_ai_budget"');
   expect(genericBranch).toBeGreaterThan(-1);
   expect(genericBranch).toBeLessThan(paidReservation);
   expect(brain).toContain("Deliver a varied opener directly");
   expect(brain).toContain("No send/skip");
 });
});
