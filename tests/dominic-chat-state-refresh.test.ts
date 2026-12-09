import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const refreshStart = chat.indexOf("const refreshDominicState =");
const refreshEnd = chat.indexOf("const refreshOnVisible", refreshStart);
const refreshBlock = chat.slice(refreshStart, refreshEnd);

describe("Dominic Chat continuity", () => {
  test("Chat refresh advances the persisted world state without invoking an AI generator", () => {
    expect(refreshBlock).toContain("getCurrentDominicState(");
    expect(refreshBlock).not.toContain('functions.invoke("clever-service"');
    expect(chat).toContain("5 * 60_000");
  });
});


describe("Dominic's fictional clock", () => {
  test("state decisions and transitions use the America/Sao_Paulo hour, not the runtime timezone", () => {
    const state = readFileSync(new URL("../src/lib/dominic-state.ts", import.meta.url), "utf8");
    expect(state).toContain('timeZone: "America/Sao_Paulo"');
    expect(state).toContain("getBrazilHour(now)");
    expect(state).toContain("getBrazilHour(at)");
    expect(state).not.toContain(".getHours()");
  });
});


describe("Dominic offline continuity", () => {
  test("expired states resume at the current time instead of fabricating unobserved past activities", () => {
    const state = readFileSync(new URL("../src/lib/dominic-state.ts", import.meta.url), "utf8");
    expect(state).toContain("if (new Date(state.nextChangeAt).getTime() <= now.getTime())");
    expect(state).toContain("state = createNextDominicState(\n      state,\n      now,");
    expect(state).not.toContain("const transitionTime =");
    expect(state).not.toContain("changes < 48");
  });
});
