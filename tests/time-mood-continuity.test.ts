import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { getTimeMood } from "../src/lib/time-mood";

const atLocalTime = (hour: number, minute: number) =>
  new Date(Date.UTC(2026, 11, 8, hour + 3, minute));

const rgb = (value: string) =>
  value.match(/[\d.]+/g)?.map(Number) ?? [];

const maxChannelDelta = (a: string, b: string) => {
  const left = rgb(a);
  const right = rgb(b);
  return Math.max(...left.map((channel, index) => Math.abs(channel - (right[index] ?? channel))));
};

describe("continuous Dear Dominic time mood", () => {
  test("interpolates the visual palette across the day instead of switching at a theme boundary", () => {
    const before = getTimeMood(atLocalTime(17, 40));
    const middle = getTimeMood(atLocalTime(18, 5));
    const after = getTimeMood(atLocalTime(18, 30));

    expect(before.hour).toBe(17);
    expect(before.minute).toBe(40);
    expect(maxChannelDelta(before.visualTheme.background, middle.visualTheme.background)).toBeGreaterThan(0);
    expect(maxChannelDelta(middle.visualTheme.background, after.visualTheme.background)).toBeGreaterThan(0);
    expect(before.visualTheme.background).not.toBe(after.visualTheme.background);
  });

  test("one-minute changes remain small and continuous around golden hour", () => {
    const first = getTimeMood(atLocalTime(18, 0));
    const next = getTimeMood(atLocalTime(18, 1));

    expect(maxChannelDelta(first.visualTheme.background, next.visualTheme.background)).toBeGreaterThan(0);
    expect(maxChannelDelta(first.visualTheme.background, next.visualTheme.background)).toBeLessThan(12);
    expect(Math.abs(first.homeLight.naturalLight - next.homeLight.naturalLight)).toBeLessThan(0.02);
    expect(Math.abs(first.homeLight.shadowPosition - next.homeLight.shadowPosition)).toBeLessThan(0.02);
  });

  test("keeps the night-to-midnight palette continuous", () => {
    const beforeMidnight = getTimeMood(atLocalTime(23, 59));
    const afterMidnight = getTimeMood(atLocalTime(0, 1));

    expect(maxChannelDelta(beforeMidnight.visualTheme.background, afterMidnight.visualTheme.background)).toBeLessThan(8);
    expect(Math.abs(beforeMidnight.homeLight.nightDepth - afterMidnight.homeLight.nightDepth)).toBeLessThan(0.02);
  });

  test("retains readable semantic foreground colors through the day and night", () => {
    for (const [hour, minute] of [[7, 0], [11, 0], [17, 40], [19, 10], [21, 0], [2, 0]]) {
      const state = getTimeMood(atLocalTime(hour, minute));
      expect(state.visualTheme.text).toMatch(/^rgb\(/);
      expect(state.visualTheme.surfaceRaised).toMatch(/^rgb\(/);
      expect(state.visualTheme.accent).toMatch(/^rgb\(/);
    }
  });
});

describe("Home atmosphere consumes continuous light", () => {
  test("binds natural light, warmth, and night depth to the interpolated scene", () => {
    const home = readFileSync(new URL("../src/components/home-experience-screen.tsx", import.meta.url), "utf8");
    const atmosphere = readFileSync(new URL("../src/components/home-experience-atmosphere.css", import.meta.url), "utf8");

    expect(home).toContain('"--home-natural-light": String(light.naturalLight * 100) + "%"');
    expect(home).toContain('"--home-warmth": String(light.warmth * 100) + "%"');
    expect(home).toContain('"--home-night-depth": String(light.nightDepth * 100) + "%"');
    expect(atmosphere).toContain("var(--home-natural-light");
    expect(atmosphere).toContain("var(--home-warmth");
    expect(atmosphere).toContain("var(--home-night-depth");
    expect(atmosphere).toContain("transition: background 900ms ease");
  });
});
