import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const brain = readFileSync(
  new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url),
  "utf8",
);
const scheduler = readFileSync(
  new URL("../supabase/functions/proactive-scheduler/index.ts", import.meta.url),
  "utf8",
);

describe("spontaneous Dominic opportunities within the existing budget", () => {
  test("allows up to three spaced daily opportunities without raising the monthly cap", () => {
    expect(scheduler).toContain("return 3;");
    expect(brain).toContain("Up to three unsolicited text initiatives in a Brazil calendar day");
    expect(brain).toContain("const monthlyProactiveAllowance=0.75;");
    expect(brain).not.toContain("monthlyProactiveAllowance=3.00");
  });

  test("uses distinct windows and does not reschedule an already occupied window", () => {
    expect(scheduler).toContain('name: "morning"');
    expect(scheduler).toContain('name: "late_morning"');
    expect(scheduler).toContain('name: "afternoon"');
    expect(scheduler).toContain('name: "evening"');
    expect(scheduler).toContain('name: "late_evening"');
    expect(scheduler).toContain("const existingWindows = new Set<string>");
    expect(scheduler).toContain(".filter((window) => !existingWindows.has(window.name))");
    expect(scheduler).toContain("schedule_date: targetDateKey");
  });

  test("keeps this flow text-only and separate from Photo Engine", () => {
    expect(scheduler).not.toContain("life_photo_opportunity");
    expect(scheduler).not.toContain("photo-background-worker");
    expect(brain).not.toContain("photo-background-worker");
  });
});
