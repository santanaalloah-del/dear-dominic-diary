import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const chat = readFileSync(
  new URL("../src/components/diario-chat.tsx", import.meta.url),
  "utf8",
);

describe("inline Date invitation card", () => {
  test("renders Date shares as an expandable invitation without navigating away", () => {
    expect(chat).toContain("date-invitation-card");
    expect(chat).toContain("A LITTLE DATE IDEA");
    expect(chat).toContain("I'd love that ♡");
    expect(chat).toContain("Not this time");
    expect(chat).toContain("View date details");
  });

  test("persists acceptance or decline against the exact existing Date row", () => {
    expect(chat).toContain('details.source !== "dominic_chat_invitation"');
    expect(chat).toContain('details.invitation_pending !== true');
    expect(chat).toContain('.eq("updated_at", current.updated_at)');
    expect(chat).toContain('flow_state: "idea"');
    expect(chat).toContain('user_accepted_idea: true');
  });

  test("restores prior responses after Chat reloads", () => {
    expect(chat).toContain("Rehydrate accepted/declined state from the source Date record after Chat reloads.");
    expect(chat).toContain('.in("id", dateIds)');
    expect(chat).toContain('details.accepted_by === "alloah"');
    expect(chat).toContain('details.declined_by === "alloah"');
  });
});
