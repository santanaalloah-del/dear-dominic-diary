import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  getTimelineDisposition,
  getTimelineTimestamp,
  isTimelineActionReceipt,
} from "../src/lib/timeline-classification";

describe("Timeline classification preserves what actually happened", () => {
  test("an event timestamp means lived, even if an old plan date remains", () => {
    expect(getTimelineDisposition({
      kind: "date",
      event_at: "2026-12-08T19:00:00Z",
      planned_for: "2026-12-08T18:00:00Z",
    })).toBe("lived");
  });

  test("a future plan without an event timestamp stays planned", () => {
    expect(getTimelineDisposition({
      kind: "date",
      event_at: null,
      planned_for: "2026-12-12T19:00:00Z",
    })).toBe("planned");
  });

  test("a saved place without visit time is kept, never lived", () => {
    expect(getTimelineDisposition({
      kind: "place",
      event_at: null,
      planned_for: null,
      created_at: "2026-12-09T12:00:00Z",
      data: { placeStatus: "saved" },
    })).toBe("kept");
  });

  test("a saved album without an event time is kept", () => {
    expect(getTimelineDisposition({
      kind: "album",
      event_at: null,
      planned_for: null,
    })).toBe("kept");
  });

  test("an undated object with no kept state is not classified", () => {
    expect(getTimelineDisposition({
      kind: "keepsake",
      event_at: null,
      planned_for: null,
      data: {},
    })).toBeNull();
  });

  test("uses created_at only as the display time for kept objects", () => {
    expect(getTimelineTimestamp({
      event_at: null,
      planned_for: null,
      created_at: "2026-12-09T12:00:00Z",
    })).toBe("2026-12-09T12:00:00Z");
  });
});

describe("Timeline keeps saved records visible without rewriting their meaning", () => {
  test("queries saved places and albums alongside dated records", () => {
    const source = readFileSync(
      new URL("../src/lib/diario-world.ts", import.meta.url),
      "utf8",
    );
    expect(source).toContain("event_at.not.is.null,planned_for.not.is.null,kind.eq.place,kind.eq.album");
  });

  test("offers a separate Kept filter and renders kept labels", () => {
    const source = readFileSync(
      new URL("../src/components/connected-timeline-screen.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain('"kept"');
    expect(source).toContain('disposition === "kept"');
    expect(source).toContain('timeZone:');
  });
});


describe("Timeline keeps Chat action receipts attached to their real object", () => {
  test("hides an agent-action receipt when its target Diary object is present", () => {
    expect(isTimelineActionReceipt({
      kind: "chat_media",
      data: {
        media_type: "agent_action",
        target_item_id: "diary-page-123",
      },
    })).toBe(true);
  });

  test("does not hide ordinary Chat media or incomplete receipts", () => {
    expect(isTimelineActionReceipt({
      kind: "chat_media",
      data: { media_type: "voice" },
    })).toBe(false);
    expect(isTimelineActionReceipt({
      kind: "chat_media",
      data: { media_type: "agent_action" },
    })).toBe(false);
    expect(isTimelineActionReceipt({
      kind: "diary",
      data: { media_type: "agent_action", target_item_id: "diary-page-123" },
    })).toBe(false);
  });

  test("filters action receipts before hydration and Date moment collection", () => {
    const source = readFileSync(
      new URL("../src/components/connected-timeline-screen.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain("loaded.filter(");
    expect(source).toContain("!isTimelineActionReceipt(item)");
    expect(source).toContain("hydrateDiaryItems(\n              timelineItems");
    expect(source).toContain("collectDateConnectedMoments(\n              timelineItems.filter(");
  });
});
