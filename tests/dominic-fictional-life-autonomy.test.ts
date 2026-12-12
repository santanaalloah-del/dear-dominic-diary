import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261212213403_align_dominic_autonomy_and_emoji_defaults.sql", import.meta.url), "utf8");
const lifeEventMigration = readFileSync(new URL("../supabase/migrations/20261211223330_dominic_fictional_life_autonomy.sql", import.meta.url), "utf8");
const state = readFileSync(new URL("../src/lib/dominic-state.ts", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const chatBrain = readFileSync(new URL("../supabase/functions/clever-service/index.ts", import.meta.url), "utf8");

describe("Dominic fictional life persistence", () => {
  test("a proactive event has one canonical fictional life-event record", () => {
    expect(brain).toContain('source_type: "dominic_fictional_life"');
    expect(brain).toContain('.eq("source_id", sourceId)');
    expect(lifeEventMigration).toContain("lived_events_unique_dominic_fictional_source_idx");
  });

  test("a retry refreshes the same life event and diary page instead of duplicating either", () => {
    expect(brain).toContain("const { data: refreshed, error: refreshError }");
    expect(brain).toContain("const diaryData = {");
    expect(brain).toContain(".from(\"diario_items\").update({");
    expect(brain).toContain("diary_source_event_ids: [lifeEventId]");
  });

  test("background processing only delivers prepared follow-ups", () => {
    expect(brain).toContain("if (!onlyPreparedFollowups)");
    expect(brain).toContain('dueQuery = dueQuery.eq("event_type", "chat_followup")');
    expect(brain).toContain("BACKGROUND AUTHORING IS DISABLED");
    expect(brain).not.toContain("Every scheduled opportunity MUST produce");
  });

  test("chat presence is tracked separately and never changes physical co-presence", () => {
    expect(state).toContain('context_type: "dominic_chat_interaction"');
    expect(state).toContain('activity: active ? "talking_to_alloah" : "not_in_chat"');
    expect(state).toContain("DOMINIC_CHAT_ACTIVE_WINDOW_MS = 8 * 60_000");
    expect(state).toContain("chatActive,");
    expect(chat).toContain("setDominicChatInteraction(session.user.id, true)");
    expect(chat).toContain('className="messenger-chatting-status">talking with you');
    expect(chat).toContain('"away from home"');
    expect(chat).toContain("document.visibilityState === \"visible\"");
    expect(chat).toContain("chatActive:");
    expect(chat).not.toContain("setDominicChatInteraction(session.user.id, true, true)");
    expect(chatBrain).toContain("chatActive means Alloah currently has the Chat open");
    expect(chatBrain).toContain("Never infer that you arrived, teleported home, or are in the same room merely because chatActive is true.");
  });

  test("the stored prompt contract allows silence and forbids quota-driven diary entries", () => {
    expect(migration).toContain("Silence is valid.");
    expect(migration).toContain("A private diary entry is optional, never quota-driven");
    expect(migration).toContain("must never invoke the opportunity scheduler");
    expect(migration).not.toContain("There is no model decision to stay quiet, skip, or defer.");
  });
});
