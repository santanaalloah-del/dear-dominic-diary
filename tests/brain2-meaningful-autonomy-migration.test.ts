import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const migration = readFileSync(
  new URL("../supabase/migrations/20261210194500_brain2_meaningful_autonomy_contract.sql", import.meta.url),
  "utf8",
);

describe("Brain2 meaningful autonomy prompt migration", () => {
  test("adds one idempotent behavior module to each character config", () => {
    expect(migration).toContain("'behavior.meaningful_autonomy_contract'");
    expect(migration).toContain("where not exists");
    expect(migration).toContain("cc.character_config_id");
    expect(migration).toContain("'behavior'");
    expect(migration).toContain("220");
  });

  test("forbids mundane filler while preserving meaningful initiatives when the app is closed", () => {
    expect(migration).toContain("Do not narrate, persist or push mundane routine/status updates");
    expect(migration).toContain("When Alloah is away or the app is closed");
    expect(migration).toContain("a verified song");
    expect(migration).toContain("a letter or note");
    expect(migration).toContain("a gift");
    expect(migration).toContain("waiting is a valid autonomous choice");
  });

  test("keeps factual grounding, cost limits, push opt-in and quiet hours", () => {
    expect(migration).toContain("Never claim a photo, song, place, memory, purchase or action exists");
    expect(migration).toContain("budget-aware");
    expect(migration).toContain("push opt-in and quiet-hours preferences");
  });
});
