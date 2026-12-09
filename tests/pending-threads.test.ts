import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { formatPendingThreadsContext } from "../supabase/functions/_shared/diario-world-context";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Dominic promise follow-through", () => {
  test("shows open Dominic and shared promises with their real status", () => {
    const result = formatPendingThreadsContext([
      { owner: "dominic", thread_type: "promise", title: "Bring the book", details: { commitment: "Bring the book she asked for." }, status: "active", priority: 80, relevant_after: "2026-12-10T12:00:00Z" },
      { owner: "shared", thread_type: "unresolved_thought", title: "Talk about the show", details: { summary: "Return to the conversation about the show." }, status: "forming", priority: 55 },
    ]);
    expect(result).toContain('[OPEN PROMISE — ACTIVE] "Bring the book"');
    expect(result).toContain("Bring the book she asked for.");
    expect(result).toContain("relevant after: 2026-12-10T12:00:00Z");
    expect(result).toContain('[OPEN UNRESOLVED_THOUGHT — FORMING] "Talk about the show"');
  });

  test("never presents private Alloah threads or completed items as open", () => {
    const result = formatPendingThreadsContext([
      { owner: "alloah", thread_type: "promise", title: "Private thought", details: { summary: "private" }, status: "active" },
      { owner: "dominic", thread_type: "promise", title: "Already done", details: { summary: "fulfilled" }, status: "completed" },
    ]);
    expect(result).toBe("");
  });

  test("bounds the amount of open follow-through context", () => {
    const result = formatPendingThreadsContext(
      Array.from({ length: 20 }, (_, index) => ({
        owner: "dominic",
        thread_type: "promise",
        title: "Promise " + index,
        details: { summary: "short" },
        status: "active",
        priority: 50,
      })),
    );
    expect(result).toContain("Promise 0");
    expect(result).toContain("Promise 7");
    expect(result).not.toContain("Promise 8");
    expect(result.length).toBeLessThanOrEqual(2400);
  });

  test("Chat reads only this user's open threads and treats them as unfinished context", () => {
    const source = read("../supabase/functions/clever-service/index.ts");
    expect(source).toContain('.from("pending_threads")');
    expect(source).toContain('.eq("user_id", user.id)');
    expect(source).toContain('.in("owner", ["dominic", "shared"])');
    expect(source).toContain("formatPendingThreadsContext(pendingThreads ?? [])");
    expect(source).toContain("Do not claim an item is fulfilled");
  });

  test("the action endpoint creates idempotent threads and completes only supplied ids", () => {
    const source = read("../src/routes/api.dominic-actions.ts");
    expect(source).toContain('"create_pending_thread"');
    expect(source).toContain('"complete_pending_thread"');
    expect(source).toContain("source_type: \"chat_action\"");
    expect(source).toContain("source_id: sourceId");
    expect(source).toContain("pendingThreads.some");
    expect(source).toContain('status: "completed"');
    expect(source).toContain("fulfilled_in_chat");
    expect(source).toContain("Do not create the same open commitment again");
  });
});
