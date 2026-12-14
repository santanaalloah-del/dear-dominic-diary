import { describe, expect, test } from "bun:test";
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

  test("a saved place without visit time is kept, never lived", () => {
    expect(getTimelineDisposition({
      kind: "place",
      event_at: null,
      planned_for: null,
      created_at: "2026-12-09T12:00:00Z",
      data: { placeStatus: "saved" },
    })).toBe("kept");
  });


  test("an unkept fictional-city preview is not shown as a saved Timeline place", () => {
    expect(getTimelineDisposition({
      kind: "place",
      event_at: null,
      planned_for: null,
      data: { placeStatus: "preview", world: { contentState: "preview" } },
    })).toBeNull();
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
