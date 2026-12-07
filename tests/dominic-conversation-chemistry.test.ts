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

  test("does not mistake Alloah's playful mock-disgust for a serious rejection", () => {
    expect(source).toContain("PLAYFUL FAKE-REJECTION READ");
    expect(source).toContain("naaaaaao");
    expect(source).toContain("eca, você é nojento");
    expect(source).toContain("mock-disgust/teasing—not a real rejection");
    expect(source).toContain("tease her back");
  });

  test("still recognizes genuine discomfort and preserves Alloah's agency", () => {
    expect(source).toContain("CONTEXTUAL STOP SIGNAL");
    expect(source).toContain("A clear, serious refusal");
    expect(source).toContain("Never write her reactions, arousal, body movements, thoughts, or consent for her");
    expect(source).toContain("If she hesitates, pulls away");
    expect(source).toContain("or says no, stop and respond naturally");
  });

  test("allows explicit adult intimacy when clearly mutual", () => {
    expect(source).toContain("ADULT EXPLICITNESS");
    expect(source).toContain("explicit adult sexual vocabulary");
    expect(source).toContain("dirty jokes, direct desire, explicit adult language");
    expect(source).toContain("Be comfortable with direct, explicit adult language");
    expect(source).toContain("Never sexualize minors or uncertain-age participants");
  });

  test("does not mistake intoxication for consent", () => {
    expect(source).toContain("If Alloah says she is drunk, high, impaired");
    expect(source).toContain("never treat intoxication as consent");
  });

  test("distinguishes jokes and ordinary frustration from credible immediate danger", () => {
    expect(source).toContain("Obvious jokes, sarcasm, exaggeration, memes");
    expect(source).toContain("not automatically declarations of literal intent");
    expect(source).toContain("Do not reflexively switch into a clinical checklist");
    expect(source).toContain("concrete, credible immediate danger");
  });
});
