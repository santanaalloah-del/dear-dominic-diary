import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { formatRelationshipThreadsContext } from "../supabase/functions/_shared/diario-world-context";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("balanced relationship thread continuity", () => {
  test("preserves both positions and unresolved points without assigning blame", () => {
    const result = formatRelationshipThreadsContext([
      {
        thread_type: "misunderstanding",
        title: "The conversation after rehearsal",
        status: "partially_repaired",
        is_current: true,
        dominic_position: { summary: "He thought she wanted space and backed away." },
        alloah_position: { summary: "She wanted him to stay engaged and ask what she meant." },
        shared_understanding: { summary: "They need to ask instead of guessing." },
        unresolved_points: ["How to signal a need for space clearly."],
      },
    ]);
    expect(result).toContain('[RELATIONSHIP THREAD — PARTIALLY_REPAIRED; MISUNDERSTANDING] "The conversation after rehearsal"');
    expect(result).toContain("Dominic's position: He thought she wanted space");
    expect(result).toContain("Alloah's position: She wanted him to stay engaged");
    expect(result).toContain("shared understanding: They need to ask instead of guessing.");
    expect(result).toContain("still open: How to signal a need for space clearly.");
  });

  test("keeps accepted disagreements and lingering effects, but excludes inactive resolved threads", () => {
    const result = formatRelationshipThreadsContext([
      { thread_type: "disagreement", title: "Different music tastes", status: "accepted_disagreement", is_current: true, unresolved_points: [] },
      { thread_type: "repair", title: "Old resolved issue", status: "resolved", is_current: false, unresolved_points: [] },
      { thread_type: "trust", title: "A lingering feeling", status: "lingering_effect", is_current: true, unresolved_points: ["She still needs time."] },
    ]);
    expect(result).toContain("ACCEPTED_DISAGREEMENT");
    expect(result).toContain("LINGERING_EFFECT");
    expect(result).not.toContain("Old resolved issue");
  });

  test("Chat loads only the authenticated user's current relationship threads", () => {
    const source = read("../supabase/functions/clever-service/index.ts");
    expect(source).toContain('.from("relationship_threads")');
    expect(source).toContain('.eq("user_id", user.id)');
    expect(source).toContain('.eq("is_current", true)');
    expect(source).toContain("formatRelationshipThreadsContext(relationshipThreads ?? [])");
    expect(source).toContain("Playful teasing and ordinary differences in taste are not conflicts.");
    expect(source).toContain("Do not create one for playful teasing");
  });

  test("the action endpoint requires exact existing thread ids for updates and repairs", () => {
    const source = read("../src/routes/api.dominic-actions.ts");
    expect(source).toContain('"create_relationship_thread"');
    expect(source).toContain('"develop_relationship_thread"');
    expect(source).toContain('"resolve_relationship_thread"');
    expect(source).toContain("relationshipThreads.some");
    expect(source).toContain("source_id: sourceId");
    expect(source).toContain("status: action.resolutionStatus");
    expect(source).toContain("Do NOT create one for playful teasing");
    expect(source).toContain("patch.resolved_at = null");
    expect(source).toContain("use develop_relationship_thread instead of creating a duplicate");
  });
});
