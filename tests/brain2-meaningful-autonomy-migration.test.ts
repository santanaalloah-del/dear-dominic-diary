import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const migration = readFileSync(
  new URL("../supabase/migrations/20261210194500_brain2_meaningful_autonomy_contract.sql", import.meta.url),
  "utf8",
);

describe("Brain2 meaningful autonomy prompt migration", () => {
  test("adds one idempotent behavior module only to Dominic's character config", () => {
    expect(migration).toContain("'behavior.meaningful_autonomy_contract'");
    expect(migration).toContain("where not exists");
    expect(migration).toContain("cc.id");
    expect(migration).toContain("where cc.name = 'Dominic'");
    expect(migration).toContain("'behavior'");
    expect(migration).toContain("220");
  });

  test("forbids mundane filler and any AI authoring while the app is closed", () => {
    expect(migration).toContain("Do not narrate, persist or push mundane routine/status updates");
    expect(migration).toContain("do not call an AI model");
    expect(migration).toContain("do not spend AI credits in the background");
    expect(migration).toContain("already drafted as part of an active Chat completion");
    expect(migration).toContain("delivery-only");
    expect(migration).toContain("waiting until the next active interaction");
  });

  test("keeps factual grounding, push opt-in and quiet hours", () => {
    expect(migration).toContain("Never claim a photo, song, place, memory, purchase or action exists");
    expect(migration).toContain("push preferences and quiet hours");
  });
});
