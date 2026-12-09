import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");

describe("Dominic Chat continuity", () => {
  test("Chat refresh advances the persisted world state without invoking an AI generator", () => {
    expect(chat).toContain("getCurrentDominicState(");
    expect(chat).toContain("5 * 60_000");
    expect(chat).not.toContain("window.setInterval(\n      refreshDominicState,\n      60_000");
  });
});
