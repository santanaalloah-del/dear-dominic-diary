import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const home = readFileSync(new URL("../src/components/home-experience-screen.tsx", import.meta.url), "utf8");

describe("Home experience without Dominic's physical location", () => {
  test("the Home experience remains available and can open Chat", () => {
    expect(home).toContain("HomeExperienceScreen");
    expect(home).toContain("onOpen");
    expect(home).toContain('"chat"');
  });

  test("Home does not load or render a Dominic room, location, or activity state", () => {
    expect(home).not.toContain("getCurrentDominicState");
    expect(home).not.toContain("dominicNow");
    expect(home).not.toContain("DOMINIC NOW");
    expect(home).not.toContain("DominicState");
  });
});
