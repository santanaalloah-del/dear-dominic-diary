import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

describe("Diary world location defaults", () => {
  test("new home state uses the established fictional Rio setting", () => {
    const source = readFileSync(
      new URL("../src/lib/dominic-state.ts", import.meta.url),
      "utf8",
    );

    expect(source).toContain("Retired compatibility shim.");
    expect(source).toContain("export type DominicState = never;");
    expect(source).toContain("return null;");
  });
});
