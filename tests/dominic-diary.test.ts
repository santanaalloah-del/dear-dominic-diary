import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { appendDiaryPageBody } from "../src/lib/dominic-diary";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Dominic Diary page continuity", () => {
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

  test("connects the interpreter, Chat action and existing Diary page", () => {
    const writer = read("../src/lib/dominic-diary.ts");
    const screen = read("../src/routes/index.tsx");
    const chat = read("../src/components/diario-chat.tsx");
    const interpreter = read("../src/routes/api.dominic-actions.ts");
    expect(writer).toContain('getDiaryPages(userId, "dominic")');
    expect(writer).toContain('owner: "dominic"');
    expect(writer).toContain("saveDiaryPage({");
    expect(writer).toContain("entry_count");
    expect(screen).toContain('getDiaryPages(\n      session.user.id,\n      owner');
    expect(screen).toContain('owner === "dominic"');
    expect(chat).toContain('import { appendDominicDiaryEntry }');
    expect(chat).toContain('action.type === "create_diary_entry"');
    expect(chat).toContain('value ===\n      "create_diary_entry"');
    expect(interpreter).toContain('"create_diary_entry"');
    expect(interpreter).toContain("create_diary_entry\n\nUse when Dominic chooses");
  });
});
