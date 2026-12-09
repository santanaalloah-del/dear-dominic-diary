import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { shouldInterpretDominicActions } from "../src/lib/dominic-action-prefilter";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Dominic's natural letter initiative", () => {
  test("a real letter commitment reaches the deterministic action gate", () => {
    expect(shouldInterpretDominicActions("", [
      "I wrote you a letter. I put the words down because I wanted you to have them.",
    ])).toBe(true);
  });

  test("ordinary mentions of letters do not trigger the action interpreter", () => {
    expect(shouldInterpretDominicActions("", [
      "I love the way letters can hold a little piece of a day.",
    ])).toBe(false);
  });

  test("Dominic is invited to write occasionally without a quota or forced frequency", () => {
    const chat = read("../supabase/functions/clever-service/index.ts");
    expect(chat).toContain("NATURAL LETTER INITIATIVE");
    expect(chat).toContain("without waiting for her to ask");
    expect(chat).toContain("never a quota, reward, apology shortcut");
    expect(chat).toContain("Do not repeat the same presentation or write a letter in every emotionally warm exchange.");
  });

  test("the action interpreter persists only actual words and honest delivery", () => {
    const interpreter = read("../src/routes/api.dominic-actions.ts");
    expect(interpreter).toContain("The body must be the actual words he wrote, not a summary or a promise to write later.");
    expect(interpreter).toContain("Set deliveryLocation only when the scene explicitly supports a concrete location");
    expect(interpreter).toContain("Use when Dominic actually writes, leaves, or sends a meaningful letter");
  });

  test("Dominic's letter arrives unopened and changes to read only when opened", () => {
    const world = read("../src/lib/diario-world.ts");
    const createStart = world.indexOf("export async function createLetter");
    const createEnd = world.indexOf("export async function openLetter", createStart);
    const create = world.slice(createStart, createEnd);
    const openStart = world.indexOf("export async function openLetter");
    const openEnd = world.indexOf("type UploadGalleryPhotoInput", openStart);
    const open = world.slice(openStart, openEnd);
    expect(create).toContain('opened: owner === "alloah"');
    expect(create).toContain("presentation");
    expect(create).toContain("delivery_location");
    expect(open).toContain("opened: true");
  });

  test("Home and Letters surface only unopened letters from Dominic", () => {
    const home = read("../src/components/home-experience-screen.tsx");
    const app = read("../src/routes/index.tsx");
    expect(home).toContain("letters.filter(isUnreadDominicLetter)");
    expect(home).toContain("Unopened letters");
    expect(app).toContain("letters.filter(isUnreadDominicLetter)");
    expect(app).toContain('letterView === "unread"');
  });
});
