import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  clearPhotoEngineDraft,
  readPhotoEngineDraft,
  writePhotoEngineDraft,
} from "../src/lib/photo-engine-draft";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Date-to-Photo Engine continuity", () => {
  test("round-trips the selected Date and fictional World context in a validated draft", () => {
    const store = new Map<string, string>();
    const original = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => store.set(key, value),
          removeItem: (key: string) => store.delete(key),
        },
      },
    });
    try {
      expect(writePhotoEngineDraft({
        mode: "request",
        subjectType: "both",
        scene: "A candid photo during our Date at the café",
        sourceContext: "calendar",
        dateId: "date-123",
        worldPlaceId: "windowseat-cafe",
        worldNeighborhood: "Residential Quarter",
      })).toBe(true);
      expect(readPhotoEngineDraft()).toMatchObject({
        mode: "request",
        sourceContext: "calendar",
        dateId: "date-123",
        worldPlaceId: "windowseat-cafe",
        worldNeighborhood: "Residential Quarter",
      });
      clearPhotoEngineDraft();
      expect(readPhotoEngineDraft()).toBeNull();
    } finally {
      if (original) Object.defineProperty(globalThis, "window", original);
      else delete (globalThis as { window?: unknown }).window;
    }
  });

  test("Date scenes offer a contextual photo handoff using a saved moment", () => {
    const scene = read("../src/components/date-scene-experience.tsx");
    expect(scene).toContain("onCreatePhoto?: (scene: string) => void");
    expect(scene).toContain("Create a photo of this Date");
    expect(scene).toContain("latestMoment.title");
    expect(scene).toContain("date.title");
    expect(scene).toContain("date.data?.place");
  });

  test("Dates passes the real Date ID and fictional World catalog context to Photo Engine", () => {
    const dates = read("../src/components/dates-screen.tsx");
    expect(dates).toContain('onCreatePhoto={onOpen ? (scene) =>');
    expect(dates).toContain('sourceContext: "calendar"');
    expect(dates).toContain("dateId: selectedDate.id");
    expect(dates).toContain("worldPlaceId");
    expect(dates).toContain('onOpen("photo-engine")');
  });

  test("both manual and ChatGPT imports link the saved photo to its Date and current Wardrobe", () => {
    const screen = read("../src/components/photo-engine-screen.tsx");
    const links = read("../src/lib/photo-diary-connections.ts");
    expect(screen).toContain("linkGeneratedPhotoContext({");
    expect(screen).toContain("generatedPhotoContextData(request)");
    expect(links).toContain('relation: "has_photo"');
    expect(links).toContain('relation: "worn_in"');
    expect(links).toContain('relation: "contains"');
    expect(links).toContain("source_date_id:");
    expect(links).toContain("world_place_id:");
    expect(links).toContain("world_neighborhood:");
  });

  test("Photo Engine preserves Date context in the request used for both providers", () => {
    const screen = read("../src/components/photo-engine-screen.tsx");
    expect(screen).toContain("...(dateId ? { dateId } : {})");
    expect(screen).toContain("...(worldPlaceId ? { worldPlaceId } : {})");
    expect(screen).toContain("...(worldNeighborhood ? { worldNeighborhood } : {})");
    expect(screen).toContain("preparePhotoPromptForChatGPT");
    expect(screen).toContain("generatePhotoProviderPreview");
  });
});
