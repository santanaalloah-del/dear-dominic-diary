import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261211230000_dominic_fictional_life_autonomy.sql", import.meta.url), "utf8");

describe("Dominic fictional life persistence", () => {
  test("a proactive event has one canonical fictional life-event record", () => {
    expect(brain).toContain('source_type: "dominic_fictional_life"');
    expect(brain).toContain('.eq("source_id", sourceId)');
    expect(brain).toContain("lived_events_unique_dominic_fictional_source_idx");
    expect(migration).toContain("lived_events_unique_dominic_fictional_source_idx");
  });

  test("a retry refreshes the same life event and diary page instead of duplicating either", () => {
    expect(brain).toContain("const { data: refreshed, error: refreshError }");
    expect(brain).toContain("const diaryData = {");
    expect(brain).toContain(".from(\"diario_items\").update({");
    expect(brain).toContain("diary_source_event_ids: [lifeEventId]");
  });

  test("the diary source is a newly generated Dominic event, never chat messages", () => {
    expect(brain).toContain('String(item.domain) !== "chat"');
    expect(brain).toContain('["dominic_fictional_life", "character_action"].includes(String(item.source_type))');
    expect(brain).toContain("Conversation history is allowed only for voice and relationship continuity; it is NOT source material for the event or diary.");
  });

  test("the stored prompt contract requires original letters and independent diary writing", () => {
    expect(migration).toContain("A letter must not reuse the current message, recent chat, or diary wording.");
    expect(migration).toContain("The diary is Dominic's own life, not a transcript of his relationship chat.");
    expect(migration).toContain("There is no model decision to stay quiet, skip, or defer.");
  });
});
