import { describe, expect, test } from "bun:test";
import { shouldExtractMemory } from "../supabase/functions/_shared/memory-policy.ts";

describe("memory extraction policy", () => {
  test("skips only unmistakable acknowledgement-only messages", () => {
    for (const message of ["ok", "Okay!", "got it", "thanks", "haha 😂", "👍", "tá bom", "beleza", "valeu", "obrigada", "entendi", "uhum", "kkk"]) {
      expect(shouldExtractMemory(message)).toBe(false);
    }
  });

  test("keeps short meaningful statements eligible", () => {
    for (const message of [
      "I love this",
      "I'm scared",
      "Don't do that",
      "I hate being ignored",
      "No",
      "I miss you",
      "Não",
      "Não gostei disso",
      "Sim, eu quero",
      "Estou triste",
    ]) {
      expect(shouldExtractMemory(message)).toBe(true);
    }
  });

  test("always processes a photo even with a short caption or acknowledgement", () => {
    expect(shouldExtractMemory("ok", true)).toBe(true);
    expect(shouldExtractMemory("", true)).toBe(true);
  });

  test("does not process an empty message without a photo", () => {
    expect(shouldExtractMemory("   ")).toBe(false);
  });
});
