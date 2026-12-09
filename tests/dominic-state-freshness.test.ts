import { describe, expect, test } from "bun:test";
import {
  isDominicStateCurrent,
  isPresenceFresh,
  normalizeDominicStateTimes,
  getDominicLocalHour,
} from "../src/lib/dominic-state-freshness";

describe("Dominic state freshness", () => {
  const now = Date.parse("2026-12-09T12:00:00.000Z");

  test("a state remains current only until its next transition", () => {
    expect(isDominicStateCurrent({ nextChangeAt: "2026-12-09T12:30:00.000Z" }, now)).toBe(true);
    expect(isDominicStateCurrent({ nextChangeAt: "2026-12-09T11:59:59.000Z" }, now)).toBe(false);
    expect(isDominicStateCurrent({ nextChangeAt: "not-a-date" }, now)).toBe(false);
    expect(isDominicStateCurrent(null, now)).toBe(false);
  });

  test("shared physical presence expires instead of surviving an old session", () => {
    expect(isPresenceFresh("2026-12-09T11:30:00.000Z", now)).toBe(true);
    expect(isPresenceFresh("2026-12-09T10:00:00.000Z", now)).toBe(false);
    expect(isPresenceFresh("2026-12-10T12:00:00.000Z", now)).toBe(false);
    expect(isPresenceFresh(null, now)).toBe(false);
  });

  test("invalid state times recover to a valid short transition", () => {
    expect(normalizeDominicStateTimes("bad", "bad", now)).toEqual({
      startedAt: new Date(now).toISOString(),
      nextChangeAt: new Date(now + 20 * 60_000).toISOString(),
    });
  });

  test("state rhythm uses Brazil local time, not server UTC", () => {
    expect(getDominicLocalHour(new Date("2026-12-09T12:00:00.000Z"))).toBe(9);
  });

  test("valid persisted state times are preserved", () => {
    expect(normalizeDominicStateTimes(
      "2026-12-09T11:00:00.000Z",
      "2026-12-09T12:45:00.000Z",
      now,
    )).toEqual({
      startedAt: "2026-12-09T11:00:00.000Z",
      nextChangeAt: "2026-12-09T12:45:00.000Z",
    });
  });
});
