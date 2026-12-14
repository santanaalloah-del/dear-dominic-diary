import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const home = read("../src/components/home-experience-screen.tsx");
const styles = read("../src/styles.css");
const chat = read("../src/components/diario-chat.tsx");
const service = read("../supabase/functions/clever-service/index.ts");
const shell = read("../src/components/app-shell-continuity.tsx");
const photoCard = read("../src/components/connected-diary-object.tsx");
const photoDetail = read("../src/components/connected-object-detail-screen.tsx");
const migration = read("../supabase/migrations/20261214135500_dominic_personality_and_presence_calibration.sql");

describe("main release stabilization", () => {
  test("Home does not apply time-driven natural-light, warmth or night-depth variables", () => {
    expect(home).not.toContain("time.homeLight");
    expect(home).not.toContain("--home-natural-light");
    expect(home).not.toContain("--home-warmth");
    expect(home).not.toContain("--home-night-depth");
  });

  test("Chat header stays at the top and uses compact identity typography", () => {
    expect(styles).toContain(".screen-chat .messenger-header");
    expect(styles).toContain("flex: 0 0 76px !important");
    expect(styles).toContain("font-size: 16px !important");
    expect(chat).toContain('{ value: "on_my_way", label: "On my way" }');
    expect(chat).toContain('{ value: "out", label: "Out" }');
  });

  test("photo filenames are not exposed as Moments titles or detail headings", () => {
    expect(photoCard).toContain('alt={isPhotoObject ? "A saved photo" : connectedKindLabel(item.kind)}');
    expect(photoDetail).toContain('{view.item.kind !== "photo" && (');
    expect(photoDetail).toContain('alt="Diary photo"');
  });

  test("shell continuity does not observe every body descendant", () => {
    expect(shell).toContain('document.querySelector<HTMLElement>(".phone-shell")');
    expect(shell).not.toContain("observer.observe(document.body");
  });

  test("Dominic's voice calibration is included without truncating the profile", () => {
    expect(service).toContain("identity.system_prompt.slice(0,24000)");
    expect(service).toContain("Do not default to a bubbly, sugary, constantly enthusiastic boyfriend tone");
    expect(service).toContain("Do not turn a practical answer");
    expect(migration).toContain("DECEMBER 14 PERSONALITY CALIBRATION — AUTHORITATIVE");
    expect(migration).toContain("Alloah's four statuses are separate and belong only to her: Home, Work, On my way, and Out.");
    expect(migration).toContain("Dominic has no app-tracked physical presence");
  });
});
