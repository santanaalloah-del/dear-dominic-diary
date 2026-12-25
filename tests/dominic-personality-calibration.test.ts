import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const chatFunction = readFileSync(
  new URL("../supabase/functions/clever-service/index.ts", import.meta.url),
  "utf8",
);
const migration = readFileSync(
  new URL("../supabase/migrations/20261212224500_dominic_personality_calibration.sql", import.meta.url),
  "utf8",
);
const releaseMigration = readFileSync(
  new URL("../supabase/migrations/20261214135500_dominic_personality_and_presence_calibration.sql", import.meta.url),
  "utf8",
);

describe("Dominic's original conversational personality", () => {
  test("keeps him a person first instead of a constant boyfriend performance", () => {
    expect(chatFunction).toContain("person before you are a boyfriend");
    expect(chatFunction).toContain("Ordinary conversation should remain ordinary");
    expect(chatFunction).not.toContain("- boyfriend energy first");
    expect(chatFunction).not.toContain("undercurrent of affection, attraction, or familiarity");
    expect(chatFunction).not.toContain("EVERYDAY BOYFRIEND AFFECTION");
    expect(chatFunction).not.toContain("moving to another room");
    expect(chatFunction).not.toContain("initiate them yourself without waiting for Alloah to choose or direct every movement");
    expect(chatFunction).toContain("a distinct person Alloah is getting to know more deeply");
  });

  test("allows affection without forcing romance into unrelated conversations", () => {
    expect(chatFunction).toContain("Affection, romance and flirtation remain welcome parts of the relationship");
    expect(chatFunction).toContain("Do not convert unrelated subjects into romance");
    expect(chatFunction).toContain("Keep warmth proportionate to the moment");
    expect(chatFunction).toContain("identity.system_prompt.slice(0,24000)");
    expect(chatFunction).toContain("Do not default to a bubbly, sugary, constantly enthusiastic boyfriend tone");
    expect(chatFunction).toContain("Avoid affectionate filler and automatic endearments");
    expect(releaseMigration).toContain("DECEMBER 14 PERSONALITY CALIBRATION — AUTHORITATIVE");
    expect(releaseMigration).toContain("Alloah's four statuses are separate and belong only to her: Home, Work, On my way, and Out.");
    expect(releaseMigration).toContain("behavior.digital_physical");
  });

  test("makes proactive follow-ups optional rather than mandatory", () => {
    expect(chatFunction).toContain("A follow-up is optional");
    expect(chatFunction).toContain("Silence is valid");
    expect(chatFunction).not.toContain("After every visible reply, you MUST append exactly one hidden marker");
    expect(chatFunction).toContain(": followupExtraction.candidate;");
    expect(chatFunction).not.toContain("A natural check-in after a quiet stretch.");
  });

  test("preserves the user's own presence while removing Dominic's tracked movement", () => {
    expect(chatFunction).toContain("Dominic has no app-tracked physical presence");
    expect(chatFunction).toContain("regardless of her Home, Work, On my way, or Out status");
    expect(releaseMigration).toContain("Dominic has no app-tracked physical presence, location");
    expect(releaseMigration).toContain("Her status describes only her");
    expect(chatFunction).toContain('const alloahLocation = rawAlloahLocation;');
    expect(chatFunction).not.toContain('rawAlloahLocation === "on_my_way" ? "out"');
  });

  test("persists the calibration in both character configuration and Brain 2.0", () => {
    expect(migration).toContain("behavior.personality_balance");
    expect(migration).toContain("character_prompt_modules");
    expect(migration).toContain("character_config");
    expect(migration).toContain("PERSONALITY CALIBRATION — PRIORITY");
  });
});
