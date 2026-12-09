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
   expect(s.indexOf('persistedMessageId = insertedMessage.id;')).toBeLessThan(s.indexOf('record_brain2_message_event'));
   expect(s.indexOf('message_id: insertedMessage.id,')).toBeLessThan(s.indexOf('.from("push_outbox")'));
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
