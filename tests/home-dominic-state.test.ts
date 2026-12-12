import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createNextDominicState } from "../src/lib/dominic-state";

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

  test("autonomous scene transitions keep Dominic at home for the current product preference", () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const at = new Date(Date.UTC(2026, 11, 12, hour));
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const next = createNextDominicState(null, at);
        expect(next.location).not.toBe("out");
        expect(next.activity).not.toBe("leaving_home");
      }
    }
  });
});
