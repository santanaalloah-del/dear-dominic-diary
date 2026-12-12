import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const edge = readFileSync(new URL("../supabase/functions/clever-service/index.ts", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const actionsApi = readFileSync(new URL("../src/routes/api.dominic-actions.ts", import.meta.url), "utf8");

describe("same-completion Dominic world actions", () => {
  test("the primary Chat prompt requests private structured action metadata", () => {
    expect(edge).toContain("<DOMINIC_ACTIONS>[JSON array]</DOMINIC_ACTIONS>");
    expect(edge).toContain("create_letter");
    expect(edge).toContain("propose_date");
    expect(edge).toContain("An invitation is a propose_date");
  });

  test("the Edge Function parses and strips the private action block before returning visible text", () => {
    expect(edge).toContain("rawReply.match(/<DOMINIC_ACTIONS>([\\s\\S]*?)<\\/DOMINIC_ACTIONS>/i)");
    expect(edge).toContain('rawReply.replace(/<DOMINIC_ACTIONS>[\\s\\S]*?<\\/DOMINIC_ACTIONS>/gi, "").trim()');
    expect(edge).toContain("world_actions: worldActions");
    expect(edge).toContain("world_actions: worldActions,");
    expect(edge).toContain("source: \"chat-world-actions\"");
    expect(edge).toContain("attachment_context: {");
  });

  test("the Chat client forwards prepared actions and does not reinterpret an empty action list", () => {
    expect(chat).toContain("preparedActions: Array.isArray(data?.world_actions) ? data.world_actions : undefined");
    expect(chat).toContain("if (Array.isArray(preparedActions) && preparedActions.length === 0) return [];");
    expect(chat).toContain("...(Array.isArray(preparedActions) ? { preparedActions } : {})");
    expect(chat).toContain("const replayedActions = await extractDominicActions");
    expect(chat).toContain("if (replayedActions.length > 0) await runDominicActions(replayedActions);");
  });

  test("prepared actions are validated and persisted without reserving a second AI budget", () => {
    const preparedBranch = actionsApi.indexOf("if (preparedActions) {");
    const paidReservation = actionsApi.indexOf('rpc("reserve_ai_budget", { p_source: "dominic-actions"');
    expect(preparedBranch).toBeGreaterThan(-1);
    expect(paidReservation).toBeGreaterThan(preparedBranch);
    expect(actionsApi).toContain("normalizeAndValidateActions(");
    expect(actionsApi).toContain("persistDominicDateProposal");
    expect(actionsApi).toContain("confirmExistingDominicDateIdea");
  });
});
