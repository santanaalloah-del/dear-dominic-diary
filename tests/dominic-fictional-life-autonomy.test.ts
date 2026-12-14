import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261212213403_align_dominic_autonomy_and_emoji_defaults.sql", import.meta.url), "utf8");
const lifeEventMigration = readFileSync(new URL("../supabase/migrations/20261211223330_dominic_fictional_life_autonomy.sql", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const chatBrain = readFileSync(new URL("../supabase/functions/clever-service/index.ts", import.meta.url), "utf8");

describe("Dominic fictional life persistence and presence boundaries", () => {
  test("a proactive event has one canonical fictional life-event record", () => {
    expect(brain).toContain('source_type: "dominic_fictional_life"');
    expect(brain).toContain('.eq("source_id", sourceId)');
    expect(lifeEventMigration).toContain("lived_events_unique_dominic_fictional_source_idx");
  });

  test("a retry refreshes the same life event and diary page instead of duplicating either", () => {
    expect(brain).toContain("const { data: refreshed, error: refreshError }");
    expect(brain).toContain("const diaryData = {");
    expect(brain).toContain('.from("diario_items").update({');
    expect(brain).toContain("diary_source_event_ids: [lifeEventId]");
  });

  test("background processing only delivers prepared follow-ups", () => {
    expect(brain).toContain("if (!onlyPreparedFollowups)");
    expect(brain).toContain('dueQuery = dueQuery.eq("event_type", "chat_followup")');
    expect(brain).toContain("BACKGROUND AUTHORING IS DISABLED");
    expect(brain).not.toContain("Every scheduled opportunity MUST produce");
  });

  test("Dominic has no physical presence state while Alloah keeps four distinct statuses", () => {
    expect(chat).not.toContain("@/lib/dominic-state");
    expect(chat).not.toContain("dominicState");
    expect(chat).not.toContain("dominicPresence");
    expect(chat).not.toContain("change_live_state");
    expect(chat).toContain('type AlloahLocation = "home" | "work" | "on_my_way" | "out"');
    expect(chat).toContain('{ value: "on_my_way", label: "On my way" }');
    expect(chatBrain).toContain("Dominic has no app-tracked physical location");
    expect(chatBrain).not.toContain("Current live state:");
    expect(chatBrain).not.toContain("togetherNow");
    expect(brain).not.toContain("hand_delivered_note");
    expect(brain).not.toContain("left_at_home");
    expect(brain).toContain("delivery_location: null");
  });

  test("the stored prompt contract allows silence and forbids quota-driven diary entries", () => {
    expect(migration).toContain("Silence is valid.");
    expect(migration).toContain("A private diary entry is optional, never quota-driven");
    expect(migration).toContain("must never invoke the opportunity scheduler");
    expect(migration).not.toContain("There is no model decision to stay quiet, skip, or defer.");
  });
});
