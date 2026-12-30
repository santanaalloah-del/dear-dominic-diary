import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const home = readFileSync(new URL("../src/components/home-experience-screen.tsx", import.meta.url), "utf8");

describe("Dominic presence removal preserves Alloah's own status", () => {
  test("Chat does not load, resolve, or persist a Dominic location/activity state", () => {
    expect(chat).not.toContain("@/lib/dominic-state");
    expect(chat).not.toContain("getCurrentDominicState");
    expect(chat).not.toContain("resolveDominicPresence");
    expect(chat).not.toContain("loadDominicState");
    expect(chat).not.toContain("change_live_state");
    expect(chat).not.toContain("togetherNow");
    expect(chat).not.toContain("physicalActionsAllowed");
    expect(chat).not.toContain("setDominicChatInteraction");
  });

  test("Alloah can still choose Home, Work, On my way, or Out", () => {
    expect(chat).toContain('type AlloahLocation = "home" | "work" | "on_my_way" | "out"');
    expect(chat).toContain('{ value: "home", label: "Home" }');
    expect(chat).toContain('{ value: "work", label: "Work" }');
    expect(chat).toContain('{ value: "on_my_way", label: "On my way" }');
    expect(chat).toContain('{ value: "out", label: "Out" }');
    expect(chat).toContain('["home","work","on_my_way","out"].includes(value ?? "")');
  });

  test("Home no longer displays a Dominic room or presence indicator", () => {
    expect(home).not.toContain("getCurrentDominicState");
    expect(home).not.toContain("dominicNow");
    expect(home).not.toContain("DOMINIC NOW");
  });
});
