import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const home = read("../src/components/home-experience-screen.tsx");
const chat = read("../src/components/diario-chat.tsx");
const state = read("../src/lib/dominic-state.ts");

describe("Dominic on-open continuity", () => {
  test("Home and Chat advance the same persisted state only when a transition is due", () => {
    expect(home).toContain("refreshDominicStateIfDue(session.user.id)");
    expect(home).toContain("5 * 60_000");
    expect(chat).toContain("refreshDominicStateIfDue(");
    expect(chat).toContain("5 * 60_000");
    expect(chat).not.toContain("await loadDominicState(");
  });

  test("shared physical presence is checked against current state and recent activity", () => {
    expect(state).toContain("isDominicStateCurrent(dominicState)");
    expect(state).toContain("isPresenceFresh(data.last_activity_at)");
    expect(state).toContain("DOMINIC_PRESENCE_MAX_AGE_MS");
    expect(state).toContain("currentState?: DominicState");
    expect(state).toContain("syncDominicActiveContext(userId, normalizedState)");
    expect(state).toContain("getDominicLocalHour(at)");
  });

  test("on-open state refresh stays database-only and never invokes an AI provider", () => {
    const engineStart = state.indexOf("export async function getCurrentDominicState(");
    const engineEnd = state.indexOf("export async function refreshDominicStateIfDue(", engineStart);
    const engine = state.slice(engineStart, engineEnd);
    expect(engine).not.toContain("functions.invoke");
    expect(engine).not.toContain("OPENROUTER_API_KEY");
    expect(engine).not.toContain("fetch(");
  });

  test("deterministic state transitions do not queue unused paid check-ins", () => {
    const recordAction = state.slice(state.indexOf("export async function recordDominicAction("), state.indexOf("export type DominicRecentAction"));
    expect(recordAction).not.toContain("scheduleDominicStateCheckIn(");
    expect(recordAction).toContain("character_actions");
  });
});
