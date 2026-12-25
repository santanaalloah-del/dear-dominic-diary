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

  test("does not spend an action-interpreter call on room movement or routine activity", () => {
    expect(shouldInterpretDominicActions("I'm going to make tea", ["*heads to the kitchen*"])).toBe(false);
    expect(shouldInterpretDominicActions("vou sair", ["Vou pegar minha jaqueta."])).toBe(false);
    expect(shouldInterpretDominicActions("I'm in the bedroom", ["Just relaxing."])).toBe(false);
  });

  test("does not trigger for a photo mention without an action", () => {
    expect(shouldInterpretDominicActions("what do you think of this photo?", ["I like the lighting."])).toBe(false);
  });

  test("does not spend an action-interpreter call on casual verb-object conversation", () => {
    expect(shouldInterpretDominicActions("I saved that song because I like it", ["That is sweet."])).toBe(false);
    expect(shouldInterpretDominicActions("I made dinner and bought a book", ["Sounds like a full day."])).toBe(false);
    expect(shouldInterpretDominicActions("I want to write a letter someday", ["Maybe you will."])).toBe(false);
  });

  test("keeps explicit requests and concrete Dominic commitments eligible", () => {
    expect(shouldInterpretDominicActions("Could you write me a letter?", ["Of course."])).toBe(true);
    expect(shouldInterpretDominicActions("quero que você crie uma lembrança", ["Vou pensar nisso."])).toBe(true);
    expect(shouldInterpretDominicActions("olha na mesa", ["I left a note for you on the kitchen table."])).toBe(true);
    expect(shouldInterpretDominicActions("a gente devia sair", ["I want to take you to dinner Friday."])).toBe(true);
    expect(shouldInterpretDominicActions("como foi seu dia?", ["Vou escrever uma carta pra você hoje."])).toBe(true);
    expect(shouldInterpretDominicActions("olha o que eu pensei", ["Vou te convidar pra um encontro que estou planejando."])).toBe(true);
    expect(shouldInterpretDominicActions("estou com saudade", ["I will write you a letter tonight."])).toBe(true);
  });

});