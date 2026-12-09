import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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

  test("removes duplicate hidden markers while accepting only the first candidate", () => {
    const result = extractProactiveFollowup(
      'Visible <PROACTIVE_FOLLOWUP>{"message":"First follow-up","reason":"specific thread","delay_minutes":90}</PROACTIVE_FOLLOWUP> <PROACTIVE_FOLLOWUP>{"message":"Second follow-up","reason":"another thread","delay_minutes":120}</PROACTIVE_FOLLOWUP>',
    );
    expect(result.cleanReply).toBe("Visible");
    expect(result.candidate?.message).toBe("First follow-up");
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

describe("same-completion follow-up integration", () => {
  const chat = readFileSync(new URL("../supabase/functions/clever-service/index.ts", import.meta.url), "utf8");
  const dispatcher = readFileSync(new URL("../supabase/functions/push-dispatcher/index.ts", import.meta.url), "utf8");
  const brain = readFileSync(new URL("../supabase/functions/proactive-brain/index.ts", import.meta.url), "utf8");
  const scheduler = readFileSync(new URL("../supabase/functions/proactive-scheduler/index.ts", import.meta.url), "utf8");

  test("persists only a candidate drafted by the primary Chat completion", () => {
    expect(chat).toContain("extractProactiveFollowup(rawReply)");
    expect(chat).toContain('event_type: "chat_followup"');
    expect(chat).toContain('generated_by: "chat-same-completion"');
    const start = chat.indexOf("// Save an optional follow-up drafted inside the primary Chat completion.");
    const end = chat.indexOf("Brain 2.0 ingestion runs only after both sides", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    expect(chat.slice(start, end)).not.toContain("paidFetch(");
  });

  test("delivers prepared follow-ups and spontaneous initiatives without send/skip gates", () => {
    expect(dispatcher).toContain("only_prepared_followups: true");
    expect(dispatcher).toContain("/functions/v1/proactive-brain");
    expect(brain).not.toContain("prepared_followup_deferred_during_quiet_hours");
    expect(brain).not.toContain("prepared_followup_waiting_for_proactive_cooldown");
    expect(dispatcher).toContain("x-push-dispatch-secret");
    expect(dispatcher).toContain("prepared_followups: preparedFollowups");
    expect(brain).toContain("only_prepared_followups");
    expect(dispatcher).toContain("/functions/v1/proactive-scheduler");
    expect(scheduler).toContain("only_scheduled_initiatives: true");
    expect(scheduler).toContain("/functions/v1/proactive-brain");
    expect(brain).toContain('eq("event_type", "conversation_opportunity")');
    expect(brain).toContain('contains("context", { generated_by: "proactive-scheduler" })');
    expect(brain).toContain('dueQuery = dueQuery.eq("event_type", "chat_followup")');
    expect(brain).toContain('event.context?.generated_by === "proactive-scheduler"');
    expect(brain).toContain("genericInitiativeFallback(String(event.id))");
    expect(dispatcher).not.toContain("openrouter.ai");
    expect(scheduler).not.toContain("openrouter.ai");
    expect(scheduler).not.toContain("reserve_ai_budget");
    const deterministicFallback = brain.indexOf('event.context?.generated_by === "proactive-scheduler"');
    const paidModelPath = brain.indexOf("if (!geminiApiKey)");
    expect(deterministicFallback).toBeGreaterThan(-1);
    expect(deterministicFallback).toBeLessThan(paidModelPath);
  });
});
