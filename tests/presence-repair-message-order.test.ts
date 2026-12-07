import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../supabase/functions/clever-service/index.ts", import.meta.url),
  "utf8",
);

describe("Gemini-compatible presence repair", () => {
  test("ends the repair instruction with a user turn, not a system turn", () => {
    const start = source.indexOf("const repairMessages = [");
    const end = source.indexOf("const repairResponse = await paidFetch", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);

    const repairBlock = source.slice(start, end);
    expect(repairBlock).toContain('role: "assistant"');
    expect(repairBlock).toContain('role: "user"');
    expect(repairBlock).not.toContain('role: "system"');
  });
});
