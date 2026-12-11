import { ArrowUpRight, BookOpen, CalendarDays, Compass, MoonStar, Music2, Sparkles, Sunrise } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { usePrivateDiario } from "@/components/private-diario";
import { CozyApartmentIllustration } from "@/components/cozy-apartment-illustration";
import { getPlaces } from "@/lib/diario-world";
import type { DiarioItem } from "@/lib/diario-world";
import { getDateFlowState } from "@/lib/date-flow";
import { getDates, getLocalDateKey, getSongs, getTimelineItems, type DiarioItem } from "@/lib/diario-world";
import type { TimeMoodState } from "@/lib/time-mood";
import "./home-experience-atmosphere.css";
import "./home-usability-fix.css";
import "./home-world-photography.css";

type Destination = "world" | "dates" | "diary" | "letters" | "gallery" | "more" | "music" | "chat" | "timeline";
type Props = { time: TimeMoodState; onOpen: (screen: Destination) => void };

export function HomeExperienceScreen({ time, onOpen }: Props) {
  const { session } = usePrivateDiario();
  const [worldSnapshot, setWorldSnapshot] = useState<{ activeDates: number; savedPlaces: number; latestDominicSong: DiarioItem | null; nextDate: DiarioItem | null }>({ activeDates: 0, savedPlaces: 0, latestDominicSong: null, nextDate: null });
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [dayParts, setDayParts] = useState({ morning: 0, night: 0 });
  const light = time.homeLight;

  useEffect(() => {
    let active = true;
    Promise.all([getDates(session.user.id), getPlaces(session.user.id), getSongs(session.user.id)])
      .then(([dates, places, songs]) => {
        if (!active) return;
        const activeDates = dates.filter((date) => getDateFlowState(date) !== "past");
        const nextDate = [...activeDates].sort((a, b) => {
          const aTime = new Date(a.planned_for ?? a.created_at).getTime();
          const bTime = new Date(b.planned_for ?? b.created_at).getTime();
          return aTime - bTime;
        })[0] ?? null;
        setWorldSnapshot({
          activeDates: activeDates.length,
          savedPlaces: places.filter((place) => place.data?.placeStatus === "saved").length,
          latestDominicSong: songs.find((song) => song.owner === "dominic") ?? null,
          nextDate,
        });
      })
      .catch((error) => {
        console.warn("Home snapshot could not be loaded:", error);
      })
      .finally(() => {
        if (active) setSnapshotLoading(false);
      });
    return () => { active = false; };
  }, [session.user.id]);
  useEffect(() => {
    let active = true;
    getTimelineItems(session.user.id)
      .then((items) => {
        if (!active) return;
        const today = getLocalDateKey();
        const todaysItems = items.filter((item) => {
          const value = item.event_at ?? item.planned_for ?? item.created_at;
          if (!value) return false;
          const date = new Date(value);
          return !Number.isNaN(date.getTime()) && getLocalDateKey(date) === today;
        });
        const hourOf = (item: DiarioItem) => {
          const value = item.event_at ?? item.planned_for ?? item.created_at;
          return value ? new Date(value).getHours() : 12;
        };
        setDayParts({
          morning: todaysItems.filter((item) => hourOf(item) >= 5 && hourOf(item) < 18).length,
          night: todaysItems.filter((item) => hourOf(item) >= 18 || hourOf(item) < 5).length,
        });
      })
      .catch((error) => console.warn("Home day rhythm could not be loaded:", error));
    return () => { active = false; };
  }, [session.user.id]);

  const sceneStyle = {
    "--home-shadow-position": String(light.shadowPosition * 100) + "%",
    "--home-natural-light": String(light.naturalLight * 100) + "%",
    "--home-warmth": String(light.warmth * 100) + "%",
    "--home-night-depth": String(light.nightDepth * 100) + "%",
  } as CSSProperties;

  return (
    <section className="home-experience-screen visual-polished">
      <header className="home-experience-heading">
        <p className="type-overline">OUR APARTMENT · {time.dateLabel}</p>
        <div className="home-heading-row">
          <div><p className="home-greeting type-handwritten">{time.greeting}</p><h1>A place to come back to.</h1></div>
          <span className="home-time-stamp">{time.timeLabel}</span>
        </div>
        <p className="home-intro-copy">{time.homeLine}</p>
      </header>

      <div className="home-apartment-scene" data-home-phase={light.phase} style={sceneStyle}>
        <CozyApartmentIllustration className="home-apartment-photo" />
        <div className="home-scene-sunbeam" style={{ left: String(8 + light.shadowPosition * 62) + "%", opacity: light.naturalLight, filter: "blur(3px) saturate(.86) sepia(" + String(light.warmth * 0.22) + ")" }} />
        <div className="home-scene-night" style={{ opacity: light.nightDepth }} />
        <div className="home-scene-caption"><span className="type-overline">A QUIET MOMENT · {time.timeLabel}</span><p>The light changes. This place stays ours.</p></div>

      </div>

      <section className="home-world-snapshot" aria-label="Our world right now">
        <div className="home-section-heading"><div><span className="type-overline">OUR WORLD RIGHT NOW</span><h2>Little things in motion</h2></div><Sparkles size={17} /></div>
        <div className="home-snapshot-grid">
          <button type="button" onClick={() => onOpen("dates")}>
            <span className="home-snapshot-count">{snapshotLoading ? "—" : worldSnapshot.activeDates}</span>
            <span><strong>Dates in the making</strong><small>{worldSnapshot.nextDate?.title ?? "Room for a new plan"}</small></span>
            <ArrowUpRight size={15} />
          </button>
          <button type="button" onClick={() => onOpen("world")}>
            <span className="home-snapshot-count">{snapshotLoading ? "—" : worldSnapshot.savedPlaces}</span>
            <span><strong>Places we kept</strong><small>Little corners to return to</small></span>
            <ArrowUpRight size={15} />
          </button>

        </div>
      </section>

      <section className="home-day-rhythm" aria-label="Morning and night moments">
        <div className="home-section-heading">
          <div><span className="type-overline">THE DAY AT HOME</span><h2>Morning & night</h2></div>
          <Sparkles size={17} />
        </div>
        <div className="home-day-rhythm-grid">
          <button type="button" className="home-daypart-card morning" onClick={() => onOpen("timeline")}>
            <span className="home-daypart-art"><Sunrise size={24} /></span>
            <span className="home-daypart-copy"><small>THE DAY BEGINS</small><strong>Morning</strong><em>{dayParts.morning ? `${dayParts.morning} little moments` : "A gentle start"}</em></span>
            <ArrowUpRight size={16} />
          </button>
          <button type="button" className="home-daypart-card night" onClick={() => onOpen("timeline")}>
            <span className="home-daypart-art"><MoonStar size={23} /></span>
            <span className="home-daypart-copy"><small>WHEN THE LIGHT SOFTENS</small><strong>Night</strong><em>{dayParts.night ? `${dayParts.night} little moments` : "A quiet ending"}</em></span>
            <ArrowUpRight size={16} />
          </button>
        </div>
      </section>

      {worldSnapshot.latestDominicSong && (
        <section className="home-song-note" aria-label="A song Dominic shared">
          <div className="home-song-note-art">
            {typeof worldSnapshot.latestDominicSong.data?.coverUrl === "string" && worldSnapshot.latestDominicSong.data.coverUrl ? (
              <img src={worldSnapshot.latestDominicSong.data.coverUrl} alt="" />
            ) : <Music2 size={24} />}
          </div>
          <div className="home-song-note-copy">
            <span className="type-overline">A SONG FROM DOMINIC</span>
            <strong>{worldSnapshot.latestDominicSong.title}</strong>
            <small>{typeof worldSnapshot.latestDominicSong.data?.artist === "string" ? worldSnapshot.latestDominicSong.data.artist : "A song he wanted to share"}</small>
            {worldSnapshot.latestDominicSong.body && <p>{worldSnapshot.latestDominicSong.body}</p>}
          </div>
          <button type="button" onClick={() => onOpen("music")} aria-label="Open shared music"><ArrowUpRight size={17} /></button>
        </section>
      )}

      <section className="home-next-steps">
        <button type="button" className="home-world-link" onClick={() => onOpen("world")}>
          <span className="home-world-link-icon"><Compass size={20} /></span>
          <span><small>WHENEVER YOU FEEL LIKE GOING OUT</small><strong>Explore the city</strong></span><ArrowUpRight size={17} />
        </button>
        <div className="home-quick-links">
          <button type="button" onClick={() => onOpen("dates")}><CalendarDays size={16} /> Dates</button>
          <button type="button" onClick={() => onOpen("diary")}><BookOpen size={16} /> Diary</button>
          <button type="button" onClick={() => onOpen("more")}><ArrowUpRight size={16} /> More of us</button>
        </div>
      </section>
    </section>
  );
}
