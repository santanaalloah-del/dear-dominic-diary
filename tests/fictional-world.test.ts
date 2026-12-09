import { describe, expect, test } from "bun:test";
import { WORLD_CATALOG_STATE, WORLD_DISTRICTS, WORLD_PLACES, getWorldPlacesInDistrict } from "../src/lib/fictional-world";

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
  test("every district has discoverable places", () => {
    for (const district of WORLD_DISTRICTS) {
      expect(getWorldPlacesInDistrict(district.id).length).toBeGreaterThan(0);
    }
  });
});
