import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { WORLD_CATALOG_STATE, WORLD_DISTRICTS, WORLD_PLACES, getWorldPlacesInDistrict } from "../src/lib/fictional-world";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Dear Dominic fictional world catalog", () => {
  test("keeps the city catalog in preview until canon is approved", () => {
    expect(WORLD_CATALOG_STATE).toBe("preview");
  });
  test("uses unique district and place identifiers", () => {
    const districtIds = WORLD_DISTRICTS.map((district) => district.id);
    const placeIds = WORLD_PLACES.map((place) => place.id);
    expect(new Set(districtIds).size).toBe(districtIds.length);
    expect(new Set(placeIds).size).toBe(placeIds.length);
  });
  test("every place belongs to an existing district and has activities", () => {
    const districtIds = new Set(WORLD_DISTRICTS.map((district) => district.id));
    for (const place of WORLD_PLACES) {
      expect(districtIds.has(place.districtId)).toBe(true);
      expect(place.activities.length).toBeGreaterThan(0);
    }
  });
  test("keeps fictional places independent of real-world coordinates", () => {
    for (const place of WORLD_PLACES) {
      expect("latitude" in place).toBe(false);
      expect("longitude" in place).toBe(false);
      expect("coordinates" in place).toBe(false);
    }
  });
  test("every district has discoverable places", () => {
    for (const district of WORLD_DISTRICTS) {
      expect(getWorldPlacesInDistrict(district.id).length).toBeGreaterThan(0);
    }
  });
  test("keeps saved places and date ideas in the existing diary item model", () => {
    const placesSource = read("../src/lib/diario-world.ts");
    const datesSource = read("../src/lib/date-flow.ts");
    const routeSource = read("../src/routes/index.tsx");
    expect(placesSource).toContain("catalogId: worldPlaceId");
    expect(placesSource).toContain('contentState: worldContentState ?? "kept"');
    expect(datesSource).toContain("world_place_id: worldPlaceId");
    expect(datesSource).toContain("world_neighborhood: worldNeighborhood ?? null");
    expect(datesSource).toContain("event_at:\n          null");
    expect(routeSource).toContain("loaded.filter((place) => !place.data?.world?.catalogId)");
  });
});
