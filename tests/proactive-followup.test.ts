import { describe, expect, test } from "bun:test";
import {
  extractProactiveFollowup,
  nextProactiveDeliveryTime,
} from "../supabase/functions/_shared/proactive-followup";

describe("no-cost proactive follow-ups", () => {
  test("removes the hidden candidate marker from the visible Chat reply", () => {
    const result = extractProactiveFollowup(
      'I will remember that pudding. <PROACTIVE_FOLLOWUP>{"message":"How was the pudding?","reason":"Alloah mentioned making pudding","delay_minutes":180}</PROACTIVE_FOLLOWUP>',
    );
    expect(result.cleanReply).toBe("I will remember that pudding.");
    expect(result.candidate).toEqual({
      message: "How was the pudding?",
      reason: "Alloah mentioned making pudding",
      delayMinutes: 180,
    });
  });

  test("does not create a candidate when the model omits the marker", () => {
    expect(extractProactiveFollowup("Good night, love.")).toEqual({
      cleanReply: "Good night, love.",
      candidate: null,
    });
  });

  test("rejects empty, oversized or malformed candidates without leaking marker text", () => {
    const empty = extractProactiveFollowup(
      '<PROACTIVE_FOLLOWUP>{"message":" ","reason":"context","delay_minutes":120}</PROACTIVE_FOLLOWUP>',
    );
    expect(empty.candidate).toBeNull();
    expect(empty.cleanReply).toBe("");

    const malformed = extractProactiveFollowup(
      'Hello <PROACTIVE_FOLLOWUP>{not json}</PROACTIVE_FOLLOWUP>',
    );
    expect(malformed.cleanReply).toBe("Hello");
    expect(malformed.candidate).toBeNull();
  });

  test("clamps follow-up delays to at least one hour and at most one day", () => {
    const short = extractProactiveFollowup(
      '<PROACTIVE_FOLLOWUP>{"message":"Checking in","reason":"A specific unfinished topic","delay_minutes":2}</PROACTIVE_FOLLOWUP>',
    );
    const long = extractProactiveFollowup(
      '<PROACTIVE_FOLLOWUP>{"message":"Checking in","reason":"A specific unfinished topic","delay_minutes":5000}</PROACTIVE_FOLLOWUP>',
    );
    expect(short.candidate?.delayMinutes).toBe(60);
    expect(long.candidate?.delayMinutes).toBe(1440);
  });

  test("keeps daytime deliveries unchanged in São Paulo", () => {
    const now = new Date("2026-12-09T15:00:00.000Z"); // 12:00 in São Paulo
    expect(nextProactiveDeliveryTime(now).toISOString()).toBe(now.toISOString());
  });

  test("moves overnight deliveries to 08:00 in São Paulo", () => {
    const now = new Date("2026-12-09T02:00:00.000Z"); // 23:00 in São Paulo
    expect(nextProactiveDeliveryTime(now).toISOString()).toBe("2026-12-09T11:00:00.000Z");
  });

  test("moves early-morning deliveries to 08:00 in São Paulo", () => {
    const now = new Date("2026-12-09T10:30:00.000Z"); // 07:30 in São Paulo
    expect(nextProactiveDeliveryTime(now).toISOString()).toBe("2026-12-09T11:00:00.000Z");
  });
});
