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
  new URL("../supabase/migrations/20261207151344_remove_openrouter_app_budget_cap.sql", import.meta.url),
  "utf8",
);

describe("Dominic proactive opportunities and OpenRouter test usage", () => {
  test("keeps background authoring disabled while retaining accounting", () => {
    expect(scheduler).toContain("const PROACTIVE_ENABLED = false;");
    expect(brain).toContain("Background AI authoring is disabled");
    expect(brain).toContain('dueQuery = dueQuery.eq("event_type", "chat_followup")');
    expect(brain).not.toContain("Up to three unsolicited text initiatives in a Brazil calendar day");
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

  test("the disabled scheduler exits before creating any opportunity windows", () => {
    expect(scheduler).toContain("if (!PROACTIVE_ENABLED)");
    expect(scheduler).toContain("Background initiative scheduling is disabled");
    expect(scheduler.indexOf("if (!PROACTIVE_ENABLED)")).toBeLessThan(
      scheduler.indexOf("const existingWindows = new Set<string>"),
    );
  });

  test("keeps proactive text separate from Photo Engine", () => {
    expect(scheduler).not.toContain("life_photo_opportunity");
    expect(scheduler).not.toContain("photo-background-worker");
    expect(brain).not.toContain("photo-background-worker");
  });
});
