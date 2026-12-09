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

  test("detects meaningful Dominic Diary writing without opening the gate for ordinary chat", () => {
    expect(shouldInterpretDominicActions("tell me what you wrote in your diary", ["I wrote a diary entry about today."])).toBe(true);
    expect(shouldInterpretDominicActions("me conta uma coisa", ["Escrevi no meu diário sobre a nossa tarde."])).toBe(true);
    expect(shouldInterpretDominicActions("how was work?", ["Work was fine. I am tired."])).toBe(false);
  });

  test("detects explicit promises and fulfillment without triggering on vague affection", () => {
    expect(shouldInterpretDominicActions("tell me later", ["I promise I'll bring the book tomorrow."])).toBe(true);
    expect(shouldInterpretDominicActions("I was waiting", ["I kept my promise and brought it."])).toBe(true);
    expect(shouldInterpretDominicActions("me conta depois", ["Prometo que vou te contar quando chegar em casa."])).toBe(true);
    expect(shouldInterpretDominicActions("we can talk later", ["I'll tell you later when I get home."])).toBe(true);
    expect(shouldInterpretDominicActions("I love you", ["I promise I'll always love you."])).toBe(false);
    expect(shouldInterpretDominicActions("você é lindo", ["Eu te amo, meu bem."])).toBe(false);
  });

  test("detects genuine relational repair without turning ordinary taste differences into conflicts", () => {
    expect(shouldInterpretDominicActions("I was upset", ["I owe you an apology. I was wrong about that."])).toBe(true);
    expect(shouldInterpretDominicActions("a gente conversou", ["Entendi porque isso te magoou e vou respeitar seu limite."])).toBe(true);
    expect(shouldInterpretDominicActions("I don't like that shirt", ["Fair, I like this one better too."])).toBe(false);
  });

  test("detects concrete actions in Dominic's reply", () => {
    expect(shouldInterpretDominicActions("olha isso", ["I left a note for you on the kitchen table."])).toBe(true);
    expect(shouldInterpretDominicActions("você chegou", ["Te trouxe flores."])).toBe(true);
    expect(shouldInterpretDominicActions("I miss going out", ["We should go to the cinema on Friday."])).toBe(true);
  });

  test("keeps concrete scene-location changes eligible", () => {
    expect(shouldInterpretDominicActions("I'm going to make tea", ["*heads to the kitchen*"])).toBe(true);
    expect(shouldInterpretDominicActions("vou sair", ["Vou pegar minha jaqueta."])).toBe(true);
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
