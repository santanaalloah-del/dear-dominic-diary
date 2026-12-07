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
const budgetMigration = readFileSync(
  new URL("../supabase/migrations/20261207180000_remove_openrouter_app_budget_cap.sql", import.meta.url),
  "utf8",
);

describe("Dominic proactive opportunities and OpenRouter test usage", () => {
  test("removes monthly proactive spend pacing while retaining accounting", () => {
    expect(scheduler).toContain("return 3;");
    expect(brain).toContain("Up to three unsolicited text initiatives in a Brazil calendar day");
    expect(brain).not.toContain("monthlyProactiveAllowance");
    expect(brain).not.toContain("proactive_monthly_pacing");
    expect(brain).not.toContain("monthly_ai_budget_exhausted");
    expect(brain).toContain('p_source: "proactive-brain"');
    expect(brain).toContain("const price=payload?.usage?.cost;");
    expect(brain).toContain("price>=0?price:null");
  });

  test("keeps reservations for accounting but never rejects on monthly spend", () => {
    expect(budgetMigration).toContain("reserved_usd = reserved_usd + p_estimated_usd");
    expect(budgetMigration).not.toContain("limit_usd");
    expect(budgetMigration).not.toContain("committed_usd + reserved_usd");
    expect(budgetMigration).not.toContain("p_estimated_usd >");
  });

  test("keeps distinct windows and protects against duplicate schedule slots", () => {
    expect(scheduler).toContain('name: "morning"');
    expect(scheduler).toContain('name: "late_morning"');
    expect(scheduler).toContain('name: "afternoon"');
    expect(scheduler).toContain('name: "evening"');
    expect(scheduler).toContain('name: "late_evening"');
    expect(scheduler).toContain("const existingWindows = new Set<string>");
    expect(scheduler).toContain(".filter((window) => !existingWindows.has(window.name))");
    expect(scheduler).toContain("schedule_date: targetDateKey");
  });

  test("keeps proactive text separate from Photo Engine", () => {
    expect(scheduler).not.toContain("life_photo_opportunity");
    expect(scheduler).not.toContain("photo-background-worker");
    expect(brain).not.toContain("photo-background-worker");
  });
});
