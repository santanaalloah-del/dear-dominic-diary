import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const home = readFileSync(new URL("../src/components/home-experience-screen.tsx", import.meta.url), "utf8");

describe("Home Dominic live-state continuity", () => {
  test("Home displays the persisted state through the deterministic engine", () => {
    expect(home).toContain("getCurrentDominicState(session.user.id)");
    expect(home).toContain("dominicNow.activity");
    expect(home).toContain("dominicNow.location");
    expect(home).toContain('onOpen("chat")');
  });

  test("Home refreshes on foreground return and at a low-frequency local cadence", () => {
    expect(home).toContain('document.addEventListener("visibilitychange", onVisible)');
    expect(home).toContain('window.addEventListener("focus", onVisible)');
    expect(home).toContain("5 * 60_000");
    expect(home).not.toContain('functions.invoke("clever-service"');
  });
  test("Home prioritizes live, actionable information over the decorative light-only apartment preview", () => {
    expect(home).not.toContain("home-apartment-scene");
    expect(home).not.toContain("home-scene-sunbeam");
    expect(home.indexOf("home-dominic-now")).toBeLessThan(home.indexOf("home-world-snapshot"));
  });

});
