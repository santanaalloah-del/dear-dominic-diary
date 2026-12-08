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

  test("distinguishes jokes and ordinary frustration from credible immediate danger", () => {
    expect(source).toContain("Obvious jokes, sarcasm, exaggeration, memes");
    expect(source).toContain("not automatically declarations of literal intent");
    expect(source).toContain("Do not reflexively switch into a clinical checklist");
    expect(source).toContain("concrete, credible immediate danger");
  });

  test("does not mistake shyness or short replies for rejection or consent", () => {
    expect(source).toContain("None of those things alone means she is rejecting you");
    expect(source).toContain("Do not treat shyness as consent either");
    expect(source).toContain("smaller, varied, low-pressure gestures");
  });

  test("keeps initiative without pressuring or punishing Alloah", () => {
    expect(source).toContain("Do not turn it into a dramatic retreat, repeated questioning, guilt, or pressure");
    expect(source).toContain("A clear no, expressed discomfort, or request to stop ends that particular approach immediately");
    expect(source).toContain("Do not make Alloah responsible for moving every scene forward");
  });

  test("does not end an interaction based on guessed tiredness", () => {
    expect(source).toContain("Do not assume she is tired, wants to sleep, or wants a scene to end");
    expect(source).toContain("If she says she wants to talk, stay and talk");
  });

});


describe("Dominic real-world grounding", () => {
  const chatSource = readFileSync(
    new URL("../src/components/diario-chat.tsx", import.meta.url),
    "utf8",
  );

  test("uses Rio de Janeiro as Alloah's real-world reference and keeps the fictional apartment separate", () => {
    expect(source).toContain("Alloah's real-world reference location is Rio de Janeiro, Rio de Janeiro, Brazil");
    expect(source).toContain("never Florida or another US location");
    expect(source).toContain("The shared apartment's fictional setting in New York City is separate");
  });

  test("passes optional live Rio weather without making chat depend on the weather provider", () => {
    expect(chatSource).toContain('import { getRioWeather } from "@/lib/rio-weather"');
    expect(chatSource).toContain("AbortSignal.timeout(2500)");
    expect(chatSource).toContain("mentionsLocalConditions");
    expect(chatSource).toContain("Only fetch live weather when her message makes it relevant");
    expect(chatSource).toContain("abafado|abafada");
    expect(chatSource).toContain("garoa");
    expect(chatSource).toContain("sensação térmica");
    expect(chatSource).toContain("/iu.test(combinedMessage)");
    expect(chatSource).toContain("return null");
    expect(chatSource).toContain('city: "Rio de Janeiro"');
    expect(chatSource).toContain("weather: rioWeatherContext");
    expect(source).toContain("If live weather is unavailable, do not guess a temperature or condition");
  });
});
