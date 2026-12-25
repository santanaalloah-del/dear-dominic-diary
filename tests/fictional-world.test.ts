import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { WORLD_CATALOG_STATE, WORLD_DISTRICTS, WORLD_PLACES, getWorldPlacesInDistrict } from "../src/lib/fictional-world";
import { getDateSceneOptions, getDateSceneProgress, readDateSceneMoments } from "../src/lib/date-scene";
import { getTimelineDisposition } from "../src/lib/timeline-classification";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Dear Dominic experience polish", () => {
  test("keeps the chat composer at the bottom of the available app viewport", () => {
    const styles = read("../src/styles.css");
    expect(styles).toContain("height:calc(100% - var(--app-nav-height) - var(--app-nav-bottom) - 10px)");
    expect(styles).toContain("flex:1 1 0%");
    expect(styles).toContain(".screen-chat .conversation-scroll");
    expect(styles).toContain("margin:0!important");
  });

  test("uses Dominic's actual conversation for the Home note", () => {
    const home = read("../src/components/home-experience-screen.tsx");
    expect(home).toContain('supabase.functions.invoke("clever-service"');
    expect(home).toContain("homeNoteOnly: true");
    expect(home).toContain("recent conversation");
    expect(home).toContain("diario-dominic-home-note-v2");
    expect(home).not.toContain("morningNotes");
    expect(home).not.toContain("nightNotes");
    expect(home).toContain("writeBackToDominic");
  });

  test("includes real chat messages in Moments and can keep them", () => {
    const chat = read("../src/components/diario-chat.tsx");
    const memories = read("../src/components/connected-memories-screen.tsx");
    const diaryWorld = read("../src/lib/diario-world.ts");
    expect(chat).toContain("toggleMessageFavorite");
    expect(chat).toContain("setChatMessageMomentFavorite");
    expect(chat).toContain("Keep in Moments");
    expect(chat).toContain("source_chat_message_id");
    expect(diaryWorld).toContain("export async function setChatMessageMomentFavorite");
    expect(diaryWorld).toContain("source_chat_message_id: messageId");
    expect(memories).toContain("Favorite a chat");
  });

  test("keeps Gallery selection controls smaller than the photos", () => {
    const gallery = read("../src/styles.css");
    expect(gallery).toContain("width:28px!important");
    expect(gallery).toContain("aspect-ratio:4/5");
  });

  test("uses painted venue scenes for fictional-city district cards", () => {
    const world = read("../src/components/world-experience-screen.tsx");
    expect(world).toContain("showCaption={false}");
    expect(world).toContain("const districtScene = WORLD_PLACES.find");
  });

});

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
  test("renders an accessible interactive illustrated atlas for all four fictional districts", () => {
    const mapSource = read("../src/components/world-map-illustration.tsx");
    const worldSource = read("../src/components/world-experience-screen.tsx");
    const mapStyles = read("../src/components/world-experience.css");
    for (const district of ["residential", "old-town", "arts", "waterside"]) {
      expect(mapSource).toContain(district);
    }
    expect(mapSource).toContain('role="button"');
    expect(mapSource).toContain("onKeyDown");
    expect(mapSource).toContain("onSelectDistrict(id)");
    expect(mapSource).toContain("placePins");
    expect(mapSource).toContain("onSelectPlace(place.id)");
    expect(worldSource).toContain("choosePlaceFromMap");
    expect(worldSource).toContain("selectedPlaceId={selectedPlaceId}");
    expect(worldSource).toContain("<WorldMapIllustration");
    expect(mapStyles).toContain(".world-map-district.is-active");
    expect(mapStyles).toContain(".world-map-district:focus-visible");
  });
  test("gives all eight fictional venues their own illustrated scene artwork", () => {
    const sceneSource = read("../src/components/world-place-scene.tsx");
    const worldSource = read("../src/components/world-experience-screen.tsx");
    for (const scene of ["cafe", "market", "bookshop", "cinema", "studio", "music-hall", "garden", "waterfront"]) {
      expect(sceneSource).toContain(scene === "music-hall" ? '"music-hall":' : scene + ":");
    }
    expect(sceneSource).toContain('role="img"');
    expect(sceneSource).toContain('aria-label={place.name + " illustrated scene"}');
    expect(worldSource).toContain("<WorldPlaceScene place={selectedPlace} />");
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
    expect(homeSource).not.toContain("time.homeLight");
    expect(homeSource).toContain("getGalleryPhotos(session.user.id)");
    expect(homeSource).toContain("getMemories(session.user.id)");
    expect(homeSource).toContain("getSongs(session.user.id)");
    expect(homeSource).toContain('onOpen("world")');
    expect(homeSource).toContain('onOpen("dates")');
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


  test("generates mature cozy-game city scenes as hand-painted 2D environments", () => {
    const routeSource = read("../src/routes/api.object-visual.ts");
    expect(routeSource).toContain("hand-painted 2D environment illustration");
    expect(routeSource).toContain("sophisticated cozy life-simulation game art direction");
    expect(routeSource).toContain("never childish");
    expect(routeSource).toContain("Not photorealistic, not a camera photograph, not 3D");
    expect(routeSource).toContain('aspect_ratio: isPlaceScene ? "3:2" : "1:1"');
    expect(routeSource).toContain('background: isPlaceScene ? "auto" : "transparent"');
  });


  test("keeps generated city previews separate from places the user has kept", () => {
    const worldSource = read("../src/components/world-experience-screen.tsx");
    const diaryWorldSource = read("../src/lib/diario-world.ts");
    expect(worldSource).toContain('existingWorld.contentState === "preview"');
    expect(worldSource).toContain('world: { ...existingWorld, contentState: "kept" }');
    expect(worldSource).toContain('worldContentState: "kept"');
    expect(worldSource).toContain('contentState !== "preview"');
    expect(diaryWorldSource).toContain('"saved" | "visited" | "preview"');
    expect(diaryWorldSource).toContain('"kept" | "preview"');
  });

  test("does not show an unkept generated preview as a Timeline keepsake", () => {
    expect(getTimelineDisposition({ kind: "place", data: { placeStatus: "preview" } })).toBeNull();
    expect(getTimelineDisposition({ kind: "place", data: { placeStatus: "saved" } })).toBe("kept");
  });

  test("uses the active app origin for Spotify's displayed redirect URI", () => {
    const spotifySource = read("../src/lib/spotify.ts");
    const routeSource = read("../src/routes/index.tsx");
    expect(spotifySource).toContain("export function getSpotifyRedirectUri()");
    expect(routeSource).toContain("getSpotifyRedirectUri()");
    expect(routeSource).not.toContain("SPOTIFY_REDIRECT_URI");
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
  test("turns saved activities into a one-time, ordered Date progression", () => {
    const options = getDateSceneOptions("windowseat-cafe");
    const firstMoment = {
      id: "one",
      optionId: options[0].id,
      title: options[0].title,
      note: null,
      happenedAt: "2026-12-09T12:00:00.000Z",
    };
    const progress = getDateSceneProgress("windowseat-cafe", [firstMoment]);
    expect(progress.completed).toBe(1);
    expect(progress.total).toBe(options.length);
    expect(progress.remaining.map((option) => option.id)).not.toContain(options[0].id);
    expect(progress.chapterTitle).toBe("Finding your rhythm");
    expect(progress.isComplete).toBe(false);
  });

  test("closes a Date scene when every available activity has been kept", () => {
    const options = getDateSceneOptions();
    const moments = options.map((option, index) => ({
      id: `moment-${index}`,
      optionId: option.id,
      title: option.title,
      note: null,
      happenedAt: `2026-12-09T12:0${index}:00.000Z`,
    }));
    const progress = getDateSceneProgress(null, moments);
    expect(progress.completed).toBe(options.length);
    expect(progress.remaining).toHaveLength(0);
    expect(progress.isComplete).toBe(true);
    expect(progress.closingLine.length).toBeGreaterThan(20);
  });

  test("rejects malformed or undated scene moments", () => {
    const moments = readDateSceneMoments([
      { id: "bad", optionId: "a", title: "Bad date", note: null, happenedAt: "not-a-date" },
      { id: "good", optionId: "b", title: "Good", note: null, happenedAt: "2026-12-09T12:00:00.000Z" },
    ]);
    expect(moments).toHaveLength(1);
    expect(moments[0].id).toBe("good");
  });

  test("validates scene activity and uses an updated_at guard when persisting", () => {
    const flowSource = read("../src/lib/date-flow.ts");
    expect(flowSource).toContain('getDateSceneOptions(worldPlaceId).find');
    expect(flowSource).toContain('.eq("updated_at", current.updated_at)');
    expect(flowSource).toContain('current.status !== "active"');
    expect(flowSource).toContain("That activity has already been saved.");
  });

});
