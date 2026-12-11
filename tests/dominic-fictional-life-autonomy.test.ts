import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261211230000_dominic_fictional_life_autonomy.sql", import.meta.url), "utf8");
const state = readFileSync(new URL("../src/lib/dominic-state.ts", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const chatBrain = readFileSync(new URL("../supabase/functions/clever-service/index.ts", import.meta.url), "utf8");

describe("Dominic fictional life persistence", () => {
  test("a proactive event has one canonical fictional life-event record", () => {
    expect(brain).toContain('source_type: "dominic_fictional_life"');
    expect(brain).toContain('.eq("source_id", sourceId)');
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
    expect(brain).toContain("The event itself must come from Dominic's independent fictional world, not from a chat exchange.");
    expect(brain).toContain("The page may reflect his affection, longing, worries, hopes, emotional reactions, shared history");
    expect(brain).toContain("It must NOT quote, copy, paraphrase, summarize, or retell any chat message or conversation.");
    expect(brain).toContain("DIARY AND RELATIONSHIP CONTEXT — OVERRIDES OLDER DIARY WORDING");
    expect(brain).toContain("based on life_event and, when natural, an original reflection on his relationship");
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

  test("the stored prompt contract requires original letters and independent diary writing", () => {
    expect(migration).toContain("A letter must not reuse the current message, recent chat, or diary wording.");
    expect(migration).toContain("The diary is Dominic's own life, including his relationship, never a transcript of their chat.");
    expect(migration).toContain("genuine emotional reflections");
    expect(migration).toContain("There is no model decision to stay quiet, skip, or defer.");
  });
});
