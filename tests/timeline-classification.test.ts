import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
import {
  getTimelineDisposition,
  getTimelineTimestamp,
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

  test("an unconfirmed Date idea stays planned even without a scheduled time", () => {
    expect(getTimelineDisposition({
      kind: "date",
      event_at: null,
      planned_for: null,
      data: { flow_state: "idea" },
    })).toBe("planned");
  });

  test("a live Date scene is happening, not an upcoming plan", () => {
    expect(getTimelineDisposition({
      kind: "date",
      event_at: null,
      planned_for: null,
      data: { flow_state: "live" },
    })).toBe("lived");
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

  test("an explicitly visited place is lived", () => {
    expect(getTimelineDisposition({
      kind: "place",
      event_at: null,
      planned_for: null,
      data: { placeStatus: "visited" },
    })).toBe("lived");
  });

  test("a saved album without an event time is kept", () => {
    expect(getTimelineDisposition({
      kind: "album",
      event_at: null,
      planned_for: null,
    })).toBe("kept");
  });

  test("Dominic's Diary pages are retained without being treated as future plans", () => {
    expect(getTimelineDisposition({
      kind: "diary",
      event_at: null,
      planned_for: null,
      created_at: "2026-12-09T12:00:00Z",
    })).toBe("kept");
  });

  test("a keepsake is kept only when its record has a real saved state", () => {
    expect(getTimelineDisposition({
      kind: "keepsake",
      event_at: null,
      planned_for: null,
      data: { givenBy: "dominic", location: "home" },
    })).toBe("kept");
    expect(getTimelineDisposition({
      kind: "keepsake",
      event_at: null,
      planned_for: null,
      data: {},
    })).toBeNull();
  });

  test("an undated unknown object with no kept state is not classified", () => {
    expect(getTimelineDisposition({
      kind: "unknown",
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

  test("loads kept records and exposes a separate Kept Timeline filter", () => {
    const world = read("../src/lib/diario-world.ts");
    const screen = read("../src/components/connected-timeline-screen.tsx");
    expect(world).toContain("kind.in.(place,album,letter,photo,video,song,story_memory,diary,keepsake,note,clothing,look,home_object,home_change)");
    expect(world).toContain("getTimelineDisposition(item) !== null");
    expect(screen).toContain('disposition !== view');
    expect(screen).toContain('"kept"');
    expect(screen).toContain('view === "planned" || view === "kept"');
  });
});
