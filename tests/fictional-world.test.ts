import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { WORLD_CATALOG_STATE, WORLD_DISTRICTS, WORLD_PLACES, getWorldPlacesInDistrict } from "../src/lib/fictional-world";
import { getDateSceneOptions, readDateSceneMoments } from "../src/lib/date-scene";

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
    const homeSource = read("../src/components/home-experience-screen.tsx");
    const worldSource = read("../src/components/world-experience-screen.tsx");
    const datesScreenSource = read("../src/components/dates-screen.tsx");
    expect(placesSource).toContain("catalogId: worldPlaceId");
    expect(placesSource).toContain('contentState: worldContentState ?? "kept"');
    expect(datesSource).toContain("world_place_id: worldPlaceId");
    expect(datesSource).toContain("world_neighborhood: worldNeighborhood ?? null");
    expect(datesSource).toContain("event_at:\n          null");
    expect(routeSource).toContain("loaded.filter((place) => !place.data?.world?.catalogId)");
    expect(routeSource).toContain('useState<Screen>("home")');
    expect(routeSource).toContain('<HomeExperienceScreen time={time} onOpen={openScreen} />');
    expect(routeSource).toContain("<WorldExperienceScreen");
    expect(routeSource).toContain("initialPlaceId={worldPlaceToOpen}");
    expect(homeSource).toContain("time.homeLight");
    expect(homeSource).toContain("getDates(session.user.id)");
    expect(homeSource).toContain("getPlaces(session.user.id)");
    expect(homeSource).toContain("Our world right now");
    expect(worldSource).toContain("createContextualDate");
    expect(worldSource).toContain("worldPlaceId: place.id");
    expect(worldSource).toContain('onOpen("dates", linkedDate.id)');
    expect(datesScreenSource).toContain("initialDateId");
    expect(datesScreenSource).toContain("handledInitialDateId");
    expect(datesScreenSource).toContain("Return to this place");
    expect(worldSource).toContain("initialPlaceId");
    expect(datesScreenSource).toContain("selectedDate.data?.world_place_id");
    expect(datesScreenSource).toContain("date-world-origin");
  });
});

describe("playable Date scenes", () => {
  test("uses the activities attached to the linked fictional World place", () => {
    const place = WORLD_PLACES.find((entry) => entry.id === "windowseat-cafe")!;
    const options = getDateSceneOptions(place.id);
    expect(options.map((option) => option.title)).toEqual(place.activities);
    expect(options.every((option) => option.id.startsWith("windowseat-cafe-activity-"))).toBe(true);
  });

  test("offers a gentle generic scene when a Date has no fictional World place", () => {
    expect(getDateSceneOptions().length).toBeGreaterThan(0);
    expect(getDateSceneOptions()[0].title).toBe("Take a moment to arrive");
  });

  test("reads only persisted scene moments with the required fields", () => {
    const moments = readDateSceneMoments([
      { id: "one", optionId: "activity", title: "Have coffee", note: null, happenedAt: "2026-12-09T12:00:00.000Z" },
      { title: "Incomplete" },
      null,
    ]);
    expect(moments).toHaveLength(1);
    expect(moments[0].title).toBe("Have coffee");
  });

  test("connects the interactive scene component to the existing Date record", () => {
    const flowSource = read("../src/lib/date-flow.ts");
    const datesScreenSource = read("../src/components/dates-screen.tsx");
    const sceneSource = read("../src/components/date-scene-experience.tsx");
    const connectedMomentsSource = read("../src/lib/date-connected-moments.ts");
    expect(flowSource).toContain("recordDateSceneMoment");
    expect(flowSource).toContain("scene_moments: [...existing, moment]");
    expect(datesScreenSource).toContain("<DateSceneExperience");
    expect(datesScreenSource).toContain('readOnly={state === "past"}');
    expect(sceneSource).toContain('onDateUpdated(updated)');
    expect(sceneSource).toContain('Keep this moment');
    expect(connectedMomentsSource).toContain("readDateSceneMoments(date.data?.scene_moments)");
    expect(connectedMomentsSource).toContain("date-scene:${date.id}:${moment.id}");
  });
});
