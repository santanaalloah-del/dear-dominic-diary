import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const service = readFileSync(
  new URL("../supabase/functions/clever-service/index.ts", import.meta.url),
  "utf8",
);
const chat = readFileSync(
  new URL("../src/components/diario-chat.tsx", import.meta.url),
  "utf8",
);
const actions = readFileSync(
  new URL("../src/routes/api.dominic-actions.ts", import.meta.url),
  "utf8",
);
const world = readFileSync(
  new URL("../src/lib/diario-world.ts", import.meta.url),
  "utf8",
);

describe("Dominic letter and gift world actions", () => {
  test("supports concrete gifts as Keepsakes, not a parallel data model", () => {
    expect(chat).toContain('"give_gift"');
    expect(chat).toContain("await createKeepsake({");
    expect(chat).toContain('initialStatus: "pending_gift"');
    expect(chat).toContain("saved_to_box: false");
    expect(chat).toContain("saveGiftToKeepsakes({ userId: session.user.id, keepsakeId: message.diaryItemId })");
    expect(chat).toContain("Guardar na minha caixinha");
    expect(chat).toContain("A little gift from Dominic");
    expect(world).toContain('kind: "keepsake"');
    expect(chat).toContain('givenBy: "dominic"');
    expect(world).toContain("given_by:");
  });

  test("Dominic's AI letters stay in-app and cannot create physical delivery", () => {
    expect(chat).toContain("presentation: action.presentation");
    expect(chat).not.toContain("deliveryLocation: action.deliveryLocation");
    expect(chat).not.toContain("hand_delivered_note");
    expect(chat).not.toContain("left_at_home");
    expect(actions).toContain('enum: ["envelope", "napkin_note"]');
    expect(actions).not.toContain("deliveryLocation");
    expect(world).toContain("deliveryLocation?:"); // legacy saved letters remain readable
  });

  test("requires grounded completed actions and rejects future promises as artifacts", () => {
    expect(actions).toContain("Use only when Dominic actually gives or leaves a concrete physical object");
    expect(actions).toContain("not when he merely thinks about buying something");
    expect(actions).toContain("Never invent a purchase, cost, item, delivery, or acceptance");
  });

  test("uses same-completion actions without a second paid interpreter call", () => {
    expect(service).toContain("world_actions: worldActions");
    const stripLine = service.split("\n").find((line) =>
      line.includes("rawReply = rawReply.replace(/<DOMINIC_ACTIONS>")
    );
    expect(stripLine).toBeTruthy();
    expect(stripLine).toContain("[\\s\\S]");
    expect(stripLine).toContain("<\\/DOMINIC_ACTIONS>");

    const preparedStart = actions.indexOf("if (preparedActions) {");
    const preparedEnd = actions.indexOf("} else {", preparedStart);
    expect(preparedStart).toBeGreaterThan(-1);
    expect(preparedEnd).toBeGreaterThan(preparedStart);
    const preparedBranch = actions.slice(preparedStart, preparedEnd);
    expect(preparedBranch).toContain("normalizeAndValidateActions");
    expect(preparedBranch).not.toContain("reserve_ai_budget");
  });

  test("deduplicates identical action payloads before persisting a Chat action card", () => {
    expect(chat).toContain("async function hasExistingDominicAction");
    expect(chat).toContain("action_key");
    expect(chat).toContain("if (duplicate)");
  });
});
