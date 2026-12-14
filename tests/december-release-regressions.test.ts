import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const chat = read("../supabase/functions/clever-service/index.ts");
const chatUi = read("../src/components/diario-chat.tsx");
const chatStyles = read("../src/components/diary-visuals.css");
const photoDetail = read("../src/components/connected-object-detail-screen.tsx");
const photoCard = read("../src/components/connected-diary-object.tsx");
const shell = read("../src/components/app-shell-continuity.tsx");
const home = read("../src/components/home-experience-screen.tsx");

describe("December release regressions", () => {
  test("keeps all four user presence choices distinct", () => {
    expect(chatUi).toContain('"home" | "work" | "on_my_way" | "out"');
    expect(chatUi).toContain('{ value: "on_my_way", label: "On my way" }');
    expect(chatUi).toContain('["home","work","on_my_way","out"].includes(value ?? "")');
    expect(chat).toContain('const alloahLocation = rawAlloahLocation;');
    expect(chat).not.toContain('rawAlloahLocation === "on_my_way" ? "out"');
  });

  test("does not invent a follow-up when the model did not prepare one", () => {
    expect(chat).toContain("const proactiveFollowup = explicitlyDeclinedFollowup");
    expect(chat).toContain(": followupExtraction.candidate;");
    expect(chat).not.toContain("A natural check-in after a quiet stretch.");
    expect(chat).not.toContain("voltei pra roubar mais um minutinho");
  });

  test("keeps Dominic's chat header and clothing line compact", () => {
    expect(chatStyles).toContain("font-size: 16px !important;");
    expect(chatStyles).toContain("font-size: 12px !important;");
    expect(chatStyles).toContain("font-size: 8px !important;");
  });

  test("does not display a saved photo's filename as a Moments title", () => {
    expect(photoDetail).toContain('{view.item.kind !== "photo" && (');
    expect(photoDetail).toContain('alt="Diary photo"');
    expect(photoCard).toContain('alt={isPhotoObject ? "A saved photo" : connectedKindLabel(item.kind)}');
  });

  test("Home keeps its natural light, warmth and night depth tied to the continuous time mood", () => {
    expect(home).toContain('"--home-natural-light": String(light.naturalLight * 100) + "%"');
    expect(home).toContain('"--home-warmth": String(light.warmth * 100) + "%"');
    expect(home).toContain('"--home-night-depth": String(light.nightDepth * 100) + "%"');
  });

  test("shell continuity does not observe every DOM mutation on the whole page", () => {
    expect(shell).not.toContain("observer.observe(document.body");
    expect(shell).not.toContain("subtree: true");
    expect(shell).toContain('document.querySelector<HTMLElement>(".phone-shell")');
    expect(shell).toContain("const screenContainer = currentScreenElement();");
  });
});
