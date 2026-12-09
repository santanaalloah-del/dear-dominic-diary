import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { appendDiaryPageBody } from "../src/lib/dominic-diary";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Dominic diary page continuity", () => {
  test("starts a page with the first real entry", () => {
    expect(appendDiaryPageBody(null, "I kept thinking about today.")).toBe("I kept thinking about today.");
  });

  test("appends new writing without replacing the earlier page", () => {
    expect(appendDiaryPageBody("First entry.", "A second thought.")).toBe("First entry.\n\nA second thought.");
  });

  test("does not append an exact duplicate entry", () => {
    expect(appendDiaryPageBody("First entry.\n\nA second thought.", "A second thought.")).toBe("First entry.\n\nA second thought.");
  });

  test("ignores an empty entry", () => {
    expect(appendDiaryPageBody("Existing.", "   ")).toBe("Existing.");
  });

  test("writes through the existing Dominic Diary page model", () => {
    const source = read("../src/lib/dominic-diary.ts");
    const screen = read("../src/routes/index.tsx");
    expect(source).toContain('getDiaryPages(userId, "dominic")');
    expect(source).toContain('owner: "dominic"');
    expect(source).toContain("saveDiaryPage({");
    expect(source).toContain("localDate");
    expect(screen).toContain('getDiaryPages(\n      session.user.id,\n      owner');
    expect(screen).toContain('owner === "dominic"');
  });
});
