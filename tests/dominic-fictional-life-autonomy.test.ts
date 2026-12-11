import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url), "utf8");
const scheduler = readFileSync(new URL("../supabase/functions/proactive-scheduler/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261211230000_dominic_fictional_life_autonomy.sql", import.meta.url), "utf8");

describe("Dominic autonomous fictional life", () => {
  test("model cannot choose silence, skip, or reschedule", () => {
    expect(brain).toContain('decision: "send";');
    expect(brain).toContain('if (parsed.decision !== "send")');
    expect(brain).not.toContain('decision === "skip"');
    expect(brain).not.toContain('decision === "reschedule"');
    expect(brain).not.toContain('["send", "skip", "reschedule"]');
    expect(brain).not.toContain('status: "skipped"');
    expect(brain).toContain("There is no silent outcome, no skip choice, and no reschedule choice.");
  });
  test("every opportunity creates a new fictional life event and private diary page", () => {
    expect(brain).toContain("life_event: { event_type: string; domain: string; summary: string; details: string }");
    expect(brain).toContain("persistProactiveLifeEvent(");
    expect(brain).toContain('source_type: "dominic_fictional_life"');
    expect(brain).toContain("diary_entry is REQUIRED");
    expect(brain).toContain("diary_source_event_ids: [lifeEventId]");
  });
  test("chat history is continuity only, never diary source", () => {
    expect(brain).toContain("Conversation history is allowed only for voice and relationship continuity; it is NOT source material for the event or diary.");
    expect(brain).toContain('String(item.domain) !== "chat"');
    expect(brain).toContain('["dominic_fictional_life", "character_action"].includes(String(item.source_type))');
    expect(brain).toContain("based ONLY on the new life_event");
    expect(brain).toContain("A letter must be a genuinely new standalone composition");
  });
  test("scheduler does not suppress opportunities after active conversation", () => {
    expect(scheduler).toContain("One required proactive opportunity per Brazil calendar day");
    expect(scheduler).toContain("const PROACTIVE_ENABLED = true");
    expect(scheduler).not.toContain("recentMessage");
    expect(scheduler).not.toContain("hoursSince < 1.5");
    expect(scheduler).toContain("only_scheduled_initiatives: true");
  });
  test("database contract and recurring jobs are restored", () => {
    expect(migration).toContain("There is no model decision to stay quiet, skip, or defer.");
    expect(migration).toContain("Conversation history may inform Dominic's voice");
    expect(migration).toContain("proactive-scheduler");
    expect(migration).toContain("push-dispatcher");
  });
});
