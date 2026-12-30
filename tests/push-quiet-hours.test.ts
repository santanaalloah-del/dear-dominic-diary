import { describe, expect, test } from "bun:test";
import { isWithinQuietHours } from "../supabase/functions/_shared/quiet-hours.ts";

describe("push quiet hours", () => {
  const zone = "America/Sao_Paulo";

  test("defers a late-night notification inside an overnight quiet window", () => {
    expect(isWithinQuietHours(new Date("2026-12-10T02:30:00.000Z"), "22:00", "07:00", zone)).toBe(true);
  });

  test("defers an early-morning notification until the quiet window ends", () => {
    expect(isWithinQuietHours(new Date("2026-12-10T09:00:00.000Z"), "22:00", "07:00", zone)).toBe(true);
  });

  test("delivers during daytime outside an overnight quiet window", () => {
    expect(isWithinQuietHours(new Date("2026-12-10T15:00:00.000Z"), "22:00", "07:00", zone)).toBe(false);
  });

  test("supports same-day quiet windows", () => {
    expect(isWithinQuietHours(new Date("2026-12-10T16:30:00.000Z"), "13:00", "14:00", zone)).toBe(true);
  });

  test("uses the safe Brazil timezone fallback when a saved zone is invalid", () => {
    expect(isWithinQuietHours(new Date("2026-12-10T02:30:00.000Z"), "22:00", "07:00", "Not/A_Timezone")).toBe(true);
  });
});
