import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const refreshStart = chat.indexOf("const refreshDominicState =");
const refreshEnd = chat.indexOf("const refreshOnVisible", refreshStart);
const refreshBlock = chat.slice(refreshStart, refreshEnd);

describe("Dominic Chat continuity", () => {
  test("Chat refresh advances the persisted world state without invoking an AI generator", () => {
    expect(refreshBlock).toContain("refreshDominicStateIfDue(");
    expect(refreshBlock).not.toContain('functions.invoke("clever-service"');
    expect(chat).toContain("5 * 60_000");
  });
});
