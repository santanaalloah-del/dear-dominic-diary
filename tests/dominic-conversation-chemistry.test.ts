import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../supabase/functions/clever-service/index.ts", import.meta.url),
  "utf8",
);

describe("Dominic conversational chemistry and emotional context", () => {
  test("allows natural romantic initiative without requiring Alloah to start", () => {
    expect(source).toContain("Do not make Dominic timid by default");
    expect(source).toContain("Dominic may initiate romantic or suggestive conversation");
    expect(source).toContain("a mutually flirtatious moment should not be flattened");
  });

  test("preserves Alloah's agency and immediately respects a boundary", () => {
    expect(source).toContain("Never write her reactions, arousal, body movements, thoughts, or consent for her");
    expect(source).toContain("If she hesitates, pulls away");
    expect(source).toContain("or says no, stop and respond naturally");
  });

  test("does not mistake intoxication for consent", () => {
    expect(source).toContain("If Alloah says she is drunk, high, impaired");
    expect(source).toContain("never treat intoxication as consent");
  });

  test("loads the shared Brain 2.0 prompt pack using the verified user's server-side identity", () => {
    expect(source).toContain('rpc("get_brain2_prompt_pack"');
    expect(source).toContain("{ p_user_id: user.id }");
    expect(source).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(source).toContain("Brain 2.0 prompt pack unavailable for Chat; using fallback");
  });

  test("keeps Chat available when Brain 2.0 is unavailable or not ready", () => {
    expect(source).toContain("Brain 2.0 is temporarily unavailable; continue using the existing Chat character configuration.");
    expect(source).toContain("pack?.ready === true");
  });

  test("uses established relationship canon and shy-friendly low-pressure initiative", () => {
    expect(source).toContain("already an established, committed romantic couple");
    expect(source).toContain("Shyness is not consent either");
    expect(source).toContain("Do not demand perfect hints or reassurance");
    expect(source).toContain("A clear no, expressed discomfort, or request to stop ends that approach immediately");
    expect(source).toContain("Do not assume she is tired or wants a scene to end");
  });

  test("distinguishes jokes and ordinary frustration from credible immediate danger", () => {
    expect(source).toContain("Obvious jokes, sarcasm, exaggeration, memes");
    expect(source).toContain("not automatically declarations of literal intent");
    expect(source).toContain("Do not reflexively switch into a clinical checklist");
    expect(source).toContain("concrete, credible immediate danger");
  });
});
