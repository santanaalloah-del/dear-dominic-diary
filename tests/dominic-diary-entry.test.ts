import { describe, expect, test } from "bun:test";
import {
  appendDiaryEntry,
  isMeaningfulDiaryEntry,
} from "../src/lib/diary-entry";

describe("Dominic's daily Diary writing", () => {
  test("requires at least 40 characters of actual page text", () => {
    expect(isMeaningfulDiaryEntry("Today I stayed late at the studio and finally understood how the chorus should sound.")).toBe(true);
    expect(isMeaningfulDiaryEntry("I miss you.")).toBe(false);
    expect(isMeaningfulDiaryEntry("")).toBe(false);
    expect(isMeaningfulDiaryEntry(null)).toBe(false);
  });

  test("creates the first page from the actual passage", () => {
    expect(appendDiaryEntry("", "Today I went to the studio and finally finished the chorus."))
      .toBe("Today I went to the studio and finally finished the chorus.");
  });

  test("appends a second passage without replacing the first", () => {
    expect(appendDiaryEntry("First passage.", "Second passage."))
      .toBe("First passage.\n\nSecond passage.");
  });

  test("does not append the same passage twice", () => {
    expect(appendDiaryEntry("First passage.\n\nSecond passage.", "Second passage."))
      .toBe("First passage.\n\nSecond passage.");
  });

  test("normalizes incoming line endings but preserves paragraph breaks", () => {
    expect(appendDiaryEntry("Earlier.", "A new paragraph.\r\n\r\nAnother line."))
      .toBe("Earlier.\n\nA new paragraph.\n\nAnother line.");
  });
});
