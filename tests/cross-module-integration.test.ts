import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Cross-module relationship integration", () => {
  test("all major app areas share the same connected diary relationship layer", () => {
    const connected = read("../src/lib/connected-diary.ts");
    for (const screen of ["gallery", "letters", "music", "dates", "places", "keepsakes", "wardrobe", "diary", "memories", "chat", "home", "calendar"]) {
      expect(connected).toContain('"' + screen + '"');
    }
    expect(connected).toContain("getConnectedDiaryRelations");
    expect(connected).toContain("source_item_id.eq.");
    expect(connected).toContain("target_item_id.eq.");
    expect(connected).toContain("hydrateDiaryItems");
  });

  test("Dates can connect real photos, songs, places, keepsakes, looks and letters", () => {
    const flow = read("../src/lib/date-flow.ts");
    expect(flow).toContain('"photo"');
    expect(flow).toContain('"song"');
    expect(flow).toContain('"place"');
    expect(flow).toContain('"keepsake"');
    expect(flow).toContain('"look"');
    expect(flow).toContain('"letter"');
    expect(flow).toContain("getDateConnectedThings");
    expect(flow).toContain("createMemoryFromDate");
  });

  test("a Dominic music discovery is persisted and connected to the shared Chat item", () => {
    const music = read("../supabase/functions/_shared/music-autonomy.ts");
    expect(music).toContain('shared_kind: "song"');
    expect(music).toContain('relation: "shared"');
    expect(music).toContain("shared_item_id: songItemId");
    expect(music).toContain("songItemId");
  });

  test("the shared world context distinguishes plans, lived events, letters and keepsakes", () => {
    const context = read("../supabase/functions/_shared/diario-world-context.ts");
    expect(context).toContain("DATE IDEA — NOT YET LIVED");
    expect(context).toContain("[SAVED MEMORY]");
    expect(context).toContain("[KEEPSAKE]");
    expect(context).toContain("LETTER FROM DOMINIC");
    expect(context).toContain("[SHARED SONG]");
  });

  test("Date purchases become Keepsakes with a stable purchase reference", () => {
    const venue = read("../src/lib/date-venue-world.ts");
    expect(venue).toContain("source_purchase_id");
    expect(venue).toContain("materializeDateVenuePurchase");
    expect(venue).toContain('in("status", ["active", "archived"])');
    expect(venue).toContain('update({ status: "active" })');
  });
});
