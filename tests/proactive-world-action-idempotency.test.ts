import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url),
  "utf8",
);
const migration = readFileSync(
  new URL("../supabase/migrations/20261207160000_prevent_duplicate_proactive_world_actions.sql", import.meta.url),
  "utf8",
);

describe("proactive letter and gift idempotency", () => {
  test("uses a unique per-user, per-kind proactive event key", () => {
    expect(migration).toContain("CREATE UNIQUE INDEX IF NOT EXISTS diario_items_proactive_world_action_once");
    expect(migration).toContain("data ->> 'proactive_event_id'");
    expect(migration).toContain("kind IN ('letter', 'keepsake', 'chat_media')");
  });

  test("recovers a missing artifact card or link after a partial prior attempt", () => {
    const start = source.indexOf("async function persistProactiveWorldAction");
    const end = source.indexOf("async function maybeSendProactiveVoiceNote", start);
    const block = source.slice(start, end);
    expect(block).toContain("const { data: existingArtifact");
    expect(block).toContain("const { data: existingCard");
    expect(block).toContain("if (cardError?.code === \"23505\")");
    expect(block).toContain('.upsert({');
    expect(block).not.toContain("if (existing?.length) return false;");
  });

  test("does not create duplicate artifacts for an already persisted event", () => {
    expect(source).toContain('.contains("data", { source: "proactive-brain", proactive_event_id: eventId })');
    expect(source).toContain("if (existing?.length) return false;");
  });
});
