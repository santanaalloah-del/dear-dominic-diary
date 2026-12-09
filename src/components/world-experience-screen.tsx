import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, BookOpen, CalendarDays, Check, ChevronRight, Clapperboard, Coffee, Compass, Heart, LoaderCircle, MapPin, Music2, Store, Trees, Waves } from "lucide-react";
import { usePrivateDiario } from "@/components/private-diario";
import { createPlace, getDates, getPlaces, type DiarioItem } from "@/lib/diario-world";
import { createContextualDate } from "@/lib/date-flow";
import { WORLD_DISTRICTS, WORLD_PLACES, getWorldDistrict, getWorldPlacesInDistrict, type WorldPlace, type WorldDistrictId } from "@/lib/fictional-world";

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
  const [busyAction, setBusyAction] = useState<"save" | "date" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  const district = getWorldDistrict(districtId);
  const places = useMemo(() => getWorldPlacesInDistrict(districtId), [districtId]);
  const selectedPlace = places.find((place) => place.id === selectedPlaceId) ?? places[0] ?? null;
  const savedCatalogIds = useMemo(() => new Set(savedPlaces.map((place) => place.data?.world?.catalogId).filter((id): id is string => typeof id === "string")), [savedPlaces]);
  const selectedSavedRecord = selectedPlace ? savedPlaces.find((place) => place.data?.world?.catalogId === selectedPlace.id) ?? null : null;

  function chooseDistrict(nextId: WorldDistrictId) {
    setDistrictId(nextId);
    const firstPlace = getWorldPlacesInDistrict(nextId)[0];
    if (firstPlace) setSelectedPlaceId(firstPlace.id);
    setNotice(null);
  }

  async function savePlace(place: WorldPlace) {
    if (savedCatalogIds.has(place.id)) return;
    setBusyAction("save"); setError(null); setNotice(null);
    try {
      const latestPlaces = await getPlaces(session.user.id);
      const alreadySaved = latestPlaces.find((item) => item.data?.world?.catalogId === place.id);
      if (alreadySaved) {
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
        <p className="type-overline">THE WORLD · EXPLORATION</p>
        <h1>The city, still unfolding.</h1>
        <p className="intro-copy">A fictional place of our own. Choose a neighborhood, find somewhere to go, and keep the places you want to return to.</p>
      </header>
      <div className="world-preview-note"><span>TAKE YOUR TIME</span><p>Little corners to discover, places to return to, and more of the city waiting beyond them.</p></div>
      <section className="world-city-panorama" aria-label="Illustrated city overview">
        <div className="world-panorama-sky" /><div className="world-panorama-sun" />
        <div className="world-panorama-buildings"><i /><i /><i /><i /><i /></div><div className="world-panorama-water" />
        <div className="world-panorama-label"><Compass size={15} /> A city of our own</div>
      </section>
      <section className="world-district-section">
        <div className="world-section-heading"><div><span className="type-overline">CHOOSE AN AREA</span><h2>Neighborhoods</h2></div><span>{WORLD_DISTRICTS.length} areas</span></div>
        <div className="world-district-list">
          {WORLD_DISTRICTS.map((item, index) => (
            <button key={item.id} type="button" className={"world-district-choice" + (districtId === item.id ? " is-active" : "")} onClick={() => chooseDistrict(item.id)} aria-pressed={districtId === item.id}>
              <span className={"world-district-art district-art-" + item.scene}><i /><i /><i /></span>
              <span className="world-district-copy"><small>{String(index + 1).padStart(2, "0")} · DISTRICT</small><strong>{item.name}</strong><em>{item.subtitle}</em></span><ChevronRight size={16} />
            </button>
          ))}
        </div>
      </section>
      <section className="world-places-section">
        <div className="world-section-heading"><div><span className="type-overline">{district.name.toUpperCase()}</span><h2>Places to discover</h2></div><span>{places.length} places</span></div>
        <p className="world-district-atmosphere">{district.atmosphere}</p>
        <div className="world-place-list">
          {places.map((place) => {
            const Icon = categoryIcons[place.category] ?? MapPin;
            const isSaved = savedCatalogIds.has(place.id);
            return <button key={place.id} type="button" className={"world-place-row" + (selectedPlaceId === place.id ? " is-selected" : "")} onClick={() => { setSelectedPlaceId(place.id); setNotice(null); }} aria-pressed={selectedPlaceId === place.id}>
              <span className={"world-place-thumb world-scene-" + place.scene}><Icon size={22} /></span>
              <span className="world-place-copy"><small>{place.category.toUpperCase()}</small><strong>{place.name}</strong><em>{place.signature}</em></span>
              {isSaved
                ? savedPlaces.find((item) => item.data?.world?.catalogId === place.id)?.data?.placeStatus === "visited"
                  ? <Check size={16} />
                  : <Heart size={16} fill="currentColor" />
                : <ChevronRight size={16} />}
            </button>;
          })}
        </div>
      </section>
      {selectedPlace && <section className="world-place-detail">
        <div className={"world-place-illustration world-scene-" + selectedPlace.scene}><span>{selectedPlace.category}</span><strong>{selectedPlace.name}</strong></div>
        <div className="world-place-detail-copy">
          <p>{selectedPlace.description}</p><span className="type-overline">THINGS TO DO HERE</span>
          <ul>{selectedPlace.activities.map((activity) => <li key={activity}>{activity}</li>)}</ul>
          {selectedSavedRecord?.data?.placeStatus === "visited"
            ? <p className="world-kept-note"><Check size={14} /> Visited during a Date. This place is now part of your lived history.</p>
            : selectedSavedRecord
              ? <p className="world-kept-note"><Heart size={14} /> Kept in your Places collection · not yet visited</p>
              : null}
          {notice && <p className="world-feedback">{notice}</p>}
          {error && <p className="world-error" role="alert">{error}</p>}
          <div className="world-place-actions">
            <button type="button" className="world-save-button" onClick={() => void savePlace(selectedPlace)} disabled={loading || busyAction !== null || Boolean(selectedSavedRecord)}>
              {busyAction === "save" ? <LoaderCircle size={16} className="world-spinning" /> : selectedSavedRecord?.data?.placeStatus === "visited" ? <Check size={16} /> : selectedSavedRecord ? <Heart size={16} /> : <Heart size={16} />}
              {selectedSavedRecord?.data?.placeStatus === "visited" ? "Visited" : selectedSavedRecord ? "Saved" : "Keep this place"}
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
