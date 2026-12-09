import { describe, expect, test } from "bun:test";
import { shouldInterpretDominicActions } from "../src/lib/dominic-action-prefilter";

describe("Dominic world-action cost gate", () => {
  test("skips ordinary conversation and ordinary flirting", () => {
    expect(shouldInterpretDominicActions("bom dia, como foi seu dia?", ["Foi bom. Senti sua falta."])).toBe(false);
    expect(shouldInterpretDominicActions("você é impossível kkk", ["E você gosta de me provocar."])).toBe(false);
    expect(shouldInterpretDominicActions("do you remember our date?", ["Of course I do."])).toBe(false);
  });

  test("detects explicit user requests in English and Portuguese", () => {
    expect(shouldInterpretDominicActions("Could you write me a letter?", ["Claro, meu amor."])).toBe(true);
    expect(shouldInterpretDominicActions("escreve uma cartinha pra mim?", ["Vem cá."])).toBe(true);
    expect(shouldInterpretDominicActions("can we plan a date at the cinema?", ["I'd love that."])).toBe(true);
  });

  test("detects concrete actions in Dominic's reply", () => {
    expect(shouldInterpretDominicActions("olha isso", ["I left a note for you on the kitchen table."])).toBe(true);
    expect(shouldInterpretDominicActions("você chegou", ["Te trouxe flores."])).toBe(true);
    expect(shouldInterpretDominicActions("I miss going out", ["We should go to the cinema on Friday."])).toBe(true);
  });

  test("detects an actual Dominic diary-page action without opening the gate for casual mentions", () => {
    expect(shouldInterpretDominicActions("what did you write today?", ["I wrote a page in my diary about the song we made."])).toBe(true);
    expect(shouldInterpretDominicActions("do you keep a diary?", ["Sometimes, but I haven't written in it today."])).toBe(false);
    expect(shouldInterpretDominicActions("what did you write?", ["I wrote a page in my diary about the song we made."])).toBe(true);
    expect(shouldInterpretDominicActions("o que você escreveu hoje?", ["Escrevi uma página no meu diário sobre a música."])).toBe(true);
  });

  test("keeps concrete scene-location changes eligible", () => {
    expect(shouldInterpretDominicActions("I'm going to make tea", ["*heads to the kitchen*"])).toBe(true);
    expect(shouldInterpretDominicActions("vou sair", ["Vou pegar minha jaqueta."])).toBe(true);
  });

  test("does not trigger for a photo mention without an action", () => {
    expect(shouldInterpretDominicActions("what do you think of this photo?", ["I like the lighting."])).toBe(false);
  });
});
