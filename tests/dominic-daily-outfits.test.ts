import { describe, expect, test } from "bun:test";
import { shouldDominicConsiderOutfitChange } from "../src/lib/dominic-wardrobe-autonomy";

const when = (iso: string) => new Date(iso);

describe("Dominic's wardrobe autonomy without a physical-state dependency", () => {
  test("can choose a saved outfit once during the daytime", () => {
    expect(shouldDominicConsiderOutfitChange({ lastChangeAt: null, now: when("2026-10-09T15:00:00Z") })).toBe(true);
  });

  test("does not change the outfit more than once in the same Rio day", () => {
    expect(shouldDominicConsiderOutfitChange({ lastChangeAt: "2026-10-09T13:10:00Z", now: when("2026-10-09T17:00:00Z") })).toBe(false);
  });

  test("waits until the daytime window", () => {
    expect(shouldDominicConsiderOutfitChange({ lastChangeAt: null, now: when("2026-10-09T05:00:00Z") })).toBe(false);
    expect(shouldDominicConsiderOutfitChange({ lastChangeAt: null, now: when("2026-10-10T01:00:00Z") })).toBe(false);
  });

  test("allows a new Rio day", () => {
    expect(shouldDominicConsiderOutfitChange({ lastChangeAt: "2026-10-08T14:00:00Z", now: when("2026-10-09T14:10:00Z") })).toBe(true);
  });
});
