import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url),
  "utf8",
);
const chatSource = readFileSync(
  new URL("../src/components/diario-chat.tsx", import.meta.url),
  "utf8",
);
const migration = readFileSync(
  new URL("../supabase/migrations/20261207152841_prevent_duplicate_proactive_world_actions.sql", import.meta.url),
  "utf8",
);

describe("proactive letter and gift idempotency", () => {
  test("uses a unique per-user, per-kind proactive event key", () => {
    expect(migration).toContain("CREATE UNIQUE INDEX IF NOT EXISTS diario_items_proactive_world_artifact_once");
    expect(migration).toContain("data ->> 'proactive_event_id'");
    expect(migration).toContain("kind IN ('letter', 'keepsake')");
    expect(migration).toContain("CREATE UNIQUE INDEX IF NOT EXISTS diario_items_proactive_world_chat_action_once");
    expect(migration).toContain("AND kind = 'chat_media'");
  });

  test("uses the same stable Chat action key for proactive and live letter/gift actions", () => {
    const start = source.indexOf("async function persistProactiveWorldAction");
    const end = source.indexOf("async function maybeSendProactiveVoiceNote", start);
    const block = source.slice(start, end);
    expect(block).toContain('type: "create_letter"');
    expect(block).toContain("deliveryLocation: action.delivery_location");
    expect(block).toContain('type: "give_gift"');
    expect(block).toContain("keepsakeType: action.keepsake_type");
    expect(block).toContain("keepsakeLocation: action.location");
    expect(block).toContain("const actionKey = JSON.stringify(canonicalAction);");
    expect(chatSource).toContain("function canonicalDominicActionKey(action: DominicWorldAction)");
    expect(chatSource).toContain("const actionKey = canonicalDominicActionKey(action);");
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

  test("reuses the existing artifact and repairs its missing Chat card or link", () => {
    expect(source).toContain('.contains("data", { source: "proactive-brain", proactive_event_id: eventId })');
    expect(source).toContain("const { data: existingCard");
    expect(source).toContain("const { error: linkError");
    expect(source).toContain("if (linkError) throw linkError;");
    expect(source).toContain('decision_reason: "world_action_persistence_retry"');
    expect(source).toContain('decision: "artifact_retry"');
    expect(source).toContain("Date.now() + 5 * 60_000");
  });
});
