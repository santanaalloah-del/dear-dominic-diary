import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { generateObjectVisual, signedObjectVisualUrl } from "@/lib/object-visual";
import "./home-world-photography.css";
import { ArrowLeft, ArrowUpRight, BookOpen, CalendarDays, Check, ChevronRight, Clapperboard, Coffee, Heart, Image as ImageIcon, LoaderCircle, MapPin, Music2, Store, Trees, Waves } from "lucide-react";
import { usePrivateDiario } from "@/components/private-diario";
import { createPlace, getDates, getPlaces, type DiarioItem } from "@/lib/diario-world";
import { createContextualDate } from "@/lib/date-flow";
import { WORLD_DISTRICTS, WORLD_PLACES, getWorldDistrict, getWorldPlacesInDistrict, type WorldPlace, type WorldDistrictId } from "@/lib/fictional-world";
import { WorldMapIllustration } from "@/components/world-map-illustration";
import { WorldPlaceScene } from "@/components/world-place-scene";

type Destination = "dates";
const categoryIcons: Record<string, typeof Coffee> = {
  "Café": Coffee, "Market": Store, "Bookshop": BookOpen, "Cinema": Clapperboard,
  "Music studio": Music2, "Music venue": Music2, "Garden": Trees, "Waterfront": Waves,
};

export function WorldExperienceScreen({ onOpen, initialPlaceId, onInitialPlaceHandled }: { onOpen: (screen: Destination, initialDateId?: string) => void; initialPlaceId?: string | null; onInitialPlaceHandled?: () => void }) {
  const { session } = usePrivateDiario();
  const [districtId, setDistrictId] = useState<WorldDistrictId>("residential");
  const [selectedPlaceId, setSelectedPlaceId] = useState(WORLD_PLACES[0].id);
  const [savedPlaces, setSavedPlaces] = useState<DiarioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<"save" | "date" | "visual" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [worldVisualsByPlace, setWorldVisualsByPlace] = useState<Record<string, string>>({});
  const generatedPlaceIdsRef = useRef(new Set<string>());

  useEffect(() => {
    if (!initialPlaceId) return;
    const initialPlace = WORLD_PLACES.find((place) => place.id === initialPlaceId);
    if (initialPlace) {
      setDistrictId(initialPlace.districtId);
      setSelectedPlaceId(initialPlace.id);
    }
    onInitialPlaceHandled?.();
  }, [initialPlaceId, onInitialPlaceHandled]);

  useEffect(() => {
    let active = true;
    getPlaces(session.user.id)
      .then((places) => { if (active) setSavedPlaces(places.filter((place) => Boolean(place.data?.world?.catalogId))); })
      .catch((loadError) => { console.error("Could not load saved world places:", loadError); if (active) setError("Your saved places could not be loaded right now."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session.user.id]);

  useEffect(() => {
    let active = true;
    void Promise.all(savedPlaces.map(async (item) => {
      const data = (item.data ?? {}) as Record<string, unknown>;
      const world = (data.world ?? {}) as Record<string, unknown>;
      const catalogId = typeof world.catalogId === "string" ? world.catalogId : null;
      const storageBucket = typeof world.visualStorageBucket === "string" ? world.visualStorageBucket : null;
      const storagePath = typeof world.visualStoragePath === "string" ? world.visualStoragePath : null;
      if (!catalogId || !storageBucket || !storagePath) return null;
      const url = await signedObjectVisualUrl({ storageBucket, storagePath });
      return url ? [catalogId, url] as const : null;
    })).then((entries) => {
      if (!active) return;
      setWorldVisualsByPlace(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => Boolean(entry))));
    }).catch((visualError) => console.warn("Saved city photographs could not be restored:", visualError));
    return () => { active = false; };
  }, [savedPlaces]);

  const district = getWorldDistrict(districtId);
  const places = useMemo(() => getWorldPlacesInDistrict(districtId), [districtId]);
  const selectedPlace = places.find((place) => place.id === selectedPlaceId) ?? places[0] ?? null;
  const savedCatalogIds = useMemo(() => new Set(savedPlaces.filter((place) => place.data?.world?.contentState !== "preview").map((place) => place.data?.world?.catalogId).filter((id): id is string => typeof id === "string")), [savedPlaces]);
  const selectedSavedRecord = selectedPlace ? savedPlaces.find((place) => place.data?.world?.catalogId === selectedPlace.id && place.data?.world?.contentState !== "preview") ?? null : null;

  // Create the selected venue's illustrated scene once, on first visit.
  // Each image is saved to the user's own fictional city and reused later.
  useEffect(() => {
    if (loading || !selectedPlace || worldVisualsByPlace[selectedPlace.id] || busyAction !== null) return;
    if (generatedPlaceIdsRef.current.has(selectedPlace.id)) return;
    generatedPlaceIdsRef.current.add(selectedPlace.id);
    void generatePlacePhoto(selectedPlace);
  }, [loading, selectedPlace?.id, worldVisualsByPlace, busyAction]);

  function chooseDistrict(nextId: WorldDistrictId) {
    setDistrictId(nextId);
    const firstPlace = getWorldPlacesInDistrict(nextId)[0];
    if (firstPlace) setSelectedPlaceId(firstPlace.id);
    setNotice(null);
  }

  function choosePlaceFromMap(placeId: string) {
    const place = WORLD_PLACES.find((item) => item.id === placeId);
    if (!place) return;
    setDistrictId(place.districtId);
    setSelectedPlaceId(place.id);
    setNotice(null);
  }

  async function savePlace(place: WorldPlace) {
    if (savedCatalogIds.has(place.id)) return;
    setBusyAction("save"); setError(null); setNotice(null);
    try {
      const latestPlaces = await getPlaces(session.user.id);
      const alreadySaved = latestPlaces.find((item) => item.data?.world?.catalogId === place.id);
      if (alreadySaved) {
        const existingWorld = alreadySaved.data?.world ?? {};
        if (existingWorld.contentState === "preview") {
          const nextData = {
            ...(alreadySaved.data ?? {}),
            placeStatus: "saved",
            world: { ...existingWorld, contentState: "kept" },
          };
          const { data: updated, error: updateError } = await supabase
            .from("diario_items")
            .update({ data: nextData })
            .eq("user_id", session.user.id)
            .eq("id", alreadySaved.id)
            .select("*")
            .single();
          if (updateError) throw updateError;
          setSavedPlaces((current) => current.map((item) => item.id === updated.id ? updated as DiarioItem : item));
          setNotice("Saved to your Places collection. It is kept, not yet a lived memory.");
          return;
        }
        setSavedPlaces(latestPlaces.filter((item) => Boolean(item.data?.world?.catalogId)));
        setNotice("This place is already in your Places collection.");
        return;
      }
      const saved = await createPlace({
        userId: session.user.id, title: place.name, neighborhood: district.name,
        placeType: place.category, placeStatus: "saved", note: place.description,
        worldPlaceId: place.id, worldContentState: "kept",
      });
      setSavedPlaces((current) => [saved, ...current]);
      setNotice("Saved to your Places collection. It is kept, not yet a lived memory.");
    } catch (saveError) {
      console.error("Could not save fictional world place:", saveError);
      setError("This place could not be saved. Please try again.");
    } finally { setBusyAction(null); }
  }

  async function generatePlacePhoto(place: WorldPlace) {
    setBusyAction("visual"); setError(null); setNotice(null);
    try {
      let record = savedPlaces.find((item) => item.data?.world?.catalogId === place.id) ?? null;
      if (!record) {
        record = await createPlace({
          userId: session.user.id, title: place.name, neighborhood: district.name,
          placeType: place.category, placeStatus: "preview", note: place.description,
          worldPlaceId: place.id, worldContentState: "preview",
        });
        setSavedPlaces((current) => [record!, ...current]);
      }
      const visual = await generateObjectVisual({
        userId: session.user.id,
        name: place.name,
        kind: "place_scene",
        description: "A beautifully detailed hand-painted 2D cozy life-simulation game environment, storybook illustration, warm vintage color palette matching a romantic lived-in apartment, soft painterly textures, rounded architecture, inviting window light, no photorealism, no real-world location, no text or labels. " + place.description + " " + place.signature,
        placeName: district.name,
        section: district.atmosphere,
      });
      const existingData = (record.data ?? {}) as Record<string, unknown>;
      const existingWorld = (existingData.world ?? {}) as Record<string, unknown>;
      const nextData = {
        ...existingData,
        world: {
          ...existingWorld,
          visualStorageBucket: visual.storageBucket,
          visualStoragePath: visual.storagePath,
        },
      };
      const { data: updated, error: updateError } = await supabase
        .from("diario_items")
        .update({ data: nextData })
        .eq("user_id", session.user.id)
        .eq("id", record.id)
        .select("*")
        .single();
      if (updateError) throw updateError;
      setSavedPlaces((current) => current.map((item) => item.id === updated.id ? updated as DiarioItem : item));
      setWorldVisualsByPlace((current) => ({ ...current, [place.id]: visual.url }));
      setNotice("An illustrated scene of this fictional place is now part of your city.");
    } catch (visualError) {
      console.error("Could not create a fictional city photograph:", visualError);
      setError(visualError instanceof Error ? visualError.message : "This place photograph could not be created.");
    } finally {
      setBusyAction(null);
    }
  }

  async function planDate(place: WorldPlace) {
    setBusyAction("date"); setError(null); setNotice(null);
    try {
      const dates = await getDates(session.user.id);
      const existingIdea = dates.find((date) => date.data?.world_place_id === place.id && (date.data?.flow_state === "idea" || date.data?.flow_state === "planned" || date.data?.flow_state === "live"));
      const linkedDate = existingIdea ?? await createContextualDate({
        userId: session.user.id, title: "An idea for " + place.name, place: place.name,
        note: "A date idea in " + district.name + ".",
        itinerary: place.activities.join(" · "), worldPlaceId: place.id, worldNeighborhood: district.name,
      });
      onOpen("dates", linkedDate.id);
    } catch (dateError) {
      console.error("Could not create a Date idea from the world:", dateError);
      setError("The date idea could not be added. Nothing was marked as confirmed or lived.");
    } finally { setBusyAction(null); }
  }

  return (
    <section className="world-experience-screen visual-polished">
      <header className="world-heading">
        <p className="type-overline">OUR FICTIONAL CITY</p>
        <h1>A city of our own.</h1>
        <p className="intro-copy">This is the little city that belongs to your story — not a real-world map. Start with a neighborhood, then choose a place to visit or keep for later.</p>
      </header>
      <div className="world-preview-note"><span>TAKE YOUR TIME</span><p>Little corners to discover, places to return to, and more of the city waiting beyond them.</p></div>
      <section className="world-district-section">
        <div className="world-section-heading"><div><span className="type-overline">CHOOSE AN AREA</span><h2>Neighborhoods</h2></div><span>{WORLD_DISTRICTS.length} areas</span></div>
        <div className="world-district-list">
          {WORLD_DISTRICTS.map((item, index) => {
            const districtPhoto = WORLD_PLACES.find((place) => place.districtId === item.id && Boolean(worldVisualsByPlace[place.id]));
            const districtScene = WORLD_PLACES.find((place) => place.districtId === item.id);
            return (
            <button key={item.id} type="button" className={"world-district-choice" + (districtId === item.id ? " is-active" : "")} onClick={() => chooseDistrict(item.id)} aria-pressed={districtId === item.id}>
              <div className={"world-district-art district-art-" + item.scene}>
                {districtPhoto
                  ? <img src={worldVisualsByPlace[districtPhoto.id]} alt="" loading="lazy" />
                  : districtScene
                    ? <WorldPlaceScene place={districtScene} showCaption={false} />
                    : <><i /><i /><i /></>}
              </div>
              <span className="world-district-copy"><small>{String(index + 1).padStart(2, "0")} · DISTRICT</small><strong>{item.name}</strong><em>{item.subtitle}</em></span><ChevronRight size={16} />
            </button>
          );})}
        </div>
      </section>
      <WorldMapIllustration selectedDistrict={districtId} selectedPlaceId={selectedPlaceId} onSelectDistrict={chooseDistrict} onSelectPlace={choosePlaceFromMap} />
      <section className="world-places-section">
        <div className="world-section-heading"><div><span className="type-overline">{district.name.toUpperCase()}</span><h2>Places to discover</h2></div><span>{places.length} places</span></div>
        <p className="world-district-atmosphere">{district.atmosphere}</p>
        <div className="world-place-list">
          {places.map((place) => {
            const Icon = categoryIcons[place.category] ?? MapPin;
            const isSaved = savedCatalogIds.has(place.id);
            return <button key={place.id} type="button" className={"world-place-row" + (selectedPlaceId === place.id ? " is-selected" : "")} onClick={() => { setSelectedPlaceId(place.id); setNotice(null); }} aria-pressed={selectedPlaceId === place.id}>
              <span className={"world-place-thumb world-scene-" + place.scene}>{worldVisualsByPlace[place.id] ? <img src={worldVisualsByPlace[place.id]} alt="" loading="lazy" /> : <Icon size={22} />}</span>
              <span className="world-place-copy"><small>{place.category.toUpperCase()}</small><strong>{place.name}</strong><em>{place.signature}</em></span>
              {isSaved ? <Heart size={16} fill="currentColor" /> : <ChevronRight size={16} />}
            </button>;
          })}
        </div>
      </section>
      {selectedPlace && <section className="world-place-detail">
        {worldVisualsByPlace[selectedPlace.id] ? <img className="world-place-generated-photo" src={worldVisualsByPlace[selectedPlace.id]} alt={selectedPlace.name + " in " + district.name} /> : <WorldPlaceScene place={selectedPlace} />}
        <div className="world-place-detail-copy">
          <p>{selectedPlace.description}</p><span className="type-overline">THINGS TO DO HERE</span>
          <ul>{selectedPlace.activities.map((activity) => <li key={activity}>{activity}</li>)}</ul>
          {selectedSavedRecord && <p className="world-kept-note"><Check size={14} /> Kept in your Places collection</p>}
          {notice && <p className="world-feedback">{notice}</p>}
          {error && <p className="world-error" role="alert">{error}</p>}
          <div className="world-place-actions">
            <button type="button" className="world-photo-button" onClick={() => void generatePlacePhoto(selectedPlace)} disabled={loading || busyAction !== null}>
              {busyAction === "visual" ? <LoaderCircle size={16} className="world-spinning" /> : <ImageIcon size={16} />}
              {worldVisualsByPlace[selectedPlace.id] ? "Create another illustration" : "Create an illustration of this place"}
            </button>
            <button type="button" className="world-save-button" onClick={() => void savePlace(selectedPlace)} disabled={loading || busyAction !== null || Boolean(selectedSavedRecord)}>
              {busyAction === "save" ? <LoaderCircle size={16} className="world-spinning" /> : selectedSavedRecord ? <Check size={16} /> : <Heart size={16} />}
              {selectedSavedRecord ? "Saved" : "Keep this place"}
            </button>
            <button type="button" className="world-date-button" onClick={() => void planDate(selectedPlace)} disabled={busyAction !== null}>
              {busyAction === "date" ? <LoaderCircle size={16} className="world-spinning" /> : <CalendarDays size={16} />}
              Plan a date here <ArrowUpRight size={15} />
            </button>
          </div>
          {loading && <p className="world-loading">Checking your saved places…</p>}
        </div>
      </section>}
      <footer className="world-footer">
        <p>Opening a place does not create a memory. A date begins as an idea and only becomes lived when you actually experience it.</p>
        <button type="button" onClick={() => onOpen("dates")}><ArrowLeft size={15} /> Back to Dates</button>
      </footer>
    </section>
  );
}
