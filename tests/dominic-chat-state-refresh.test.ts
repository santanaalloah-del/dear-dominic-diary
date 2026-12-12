import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const home = readFileSync(new URL("../src/index.tsx", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");

describe("Dominic has no physical presence or movement engine", () => {
  test("Chat no longer loads, resolves, or persists a Dominic location/activity state", () => {
    expect(chat).not.toContain("@/lib/dominic-state");
    expect(chat).not.toContain("getCurrentDominicState");
    expect(chat).not.toContain("resolveDominicPresence");
    expect(chat).not.toContain("loadDominicState");
    expect(chat).not.toContain("change_live_state");
    expect(chat).not.toContain("togetherNow");
    expect(chat).not.toContain("physicalActionsAllowed");
  });

  test("the user's own broad status remains Home, Work, or Out", () => {
    expect(chat).toContain('type AlloahLocation = "home" | "work" | "out"');
    expect(chat).toContain('{ value: "home", label: "Home" }');
    expect(chat).toContain('{ value: "work", label: "Work" }');
    expect(chat).toContain('{ value: "out", label: "Out" }');
    expect(chat).toContain('value === "on_my_way" ? "out" : value');
  });

  test("Home and room navigation remain available without Dominic room indicators", () => {
    expect(home).toContain("apartment-home-room-nav");
    expect(home).toContain("Floor plan");
    expect(home).not.toContain("DOMINIC NOW");
    expect(home).not.toContain("DOMINIC IS HERE");
    expect(home).not.toContain("getCurrentDominicState");
    expect(route).toContain("Apartment");
  });
});
