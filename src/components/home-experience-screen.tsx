import { Activity, ArrowUpRight, BookOpen, CalendarDays, Camera, Compass, Mail, MessageCircle, Music2, Sparkles } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { usePrivateDiario } from "@/components/private-diario";
import { getPlaces } from "@/lib/diario-world";
import type { DiarioItem } from "@/lib/diario-world";
import { getDateFlowState } from "@/lib/date-flow";
import { getDates, getLetters, getSongs } from "@/lib/diario-world";
import { isUnreadDominicLetter } from "@/lib/letter-inbox";
import type { TimeMoodState } from "@/lib/time-mood";
import { refreshDominicStateIfDue, type DominicState } from "@/lib/dominic-state";

type Destination = "world" | "dates" | "diary" | "letters" | "gallery" | "more" | "music" | "chat";
type Props = { time: TimeMoodState; onOpen: (screen: Destination) => void };

function formatActivity(activity: string) {
  return activity.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatLocation(location: DominicState["location"]) {
  if (location === "out") return "Out in the city";
  return "In the " + (location === "living" ? "living room" : location);
}

const objects = [
  { id: "letters" as const, title: "Letters", note: "the things worth keeping", icon: Mail, className: "home-object-letter" },
  { id: "gallery" as const, title: "Photographs", note: "little pieces of a day", icon: Camera, className: "home-object-photo" },
  { id: "diary" as const, title: "The diary", note: "a page for what happened", icon: BookOpen, className: "home-object-diary" },
  { id: "music" as const, title: "The record player", note: "something in the background", icon: Music2, className: "home-object-music" },
];

export function HomeExperienceScreen({ time, onOpen }: Props) {
  const { session } = usePrivateDiario();
  const [worldSnapshot, setWorldSnapshot] = useState<{ activeDates: number; savedPlaces: number; unreadLetters: number; latestDominicSong: DiarioItem | null; nextDate: DiarioItem | null }>({ activeDates: 0, savedPlaces: 0, unreadLetters: 0, latestDominicSong: null, nextDate: null });
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [dominicState, setDominicState] = useState<DominicState | null>(null);
  const light = time.homeLight;

  useEffect(() => {
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const state = await refreshDominicStateIfDue(session.user.id);
        if (active) setDominicState(state);
      } catch (error) {
        console.warn("Dominic's current scene could not be refreshed:", error);
      } finally {
        refreshing = false;
      }
    };
    void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = window.setInterval(() => void refresh(), 5 * 60_000);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [session.user.id]);

  useEffect(() => {
    let active = true;
    Promise.all([getDates(session.user.id), getPlaces(session.user.id), getLetters(session.user.id), getSongs(session.user.id)])
      .then(([dates, places, letters, songs]) => {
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
          unreadLetters: letters.filter(isUnreadDominicLetter).length,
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
  const sceneStyle = {
    "--home-shadow-position": String(light.shadowPosition * 100) + "%",
    "--home-natural-light": light.naturalLight,
    "--home-warmth": light.warmth,
    "--home-night-depth": light.nightDepth,
  } as CSSProperties;

  return (
    <section className="home-experience-screen visual-polished">
      <header className="home-experience-heading">
        <p className="type-overline">OUR LITTLE WORLD · {time.dateLabel}</p>
        <div className="home-heading-row">
          <div><p className="home-greeting type-handwritten">{time.greeting}</p><h1>A place to come back to.</h1></div>
          <span className="home-time-stamp">{time.timeLabel}</span>
        </div>
        <p className="home-intro-copy">{time.homeLine}</p>
      </header>

      <div className="home-apartment-scene" data-home-phase={light.phase} style={sceneStyle}>
        <div className="home-scene-sky" />
        <div className="home-scene-window" aria-hidden="true"><span /><span /><i /></div>
        <div className="home-scene-sunbeam" style={{ left: String(8 + light.shadowPosition * 62) + "%", opacity: light.naturalLight, filter: "sepia(" + String(light.warmth * 0.22) + ")" }} />
        <div className="home-scene-night" style={{ opacity: light.nightDepth }} />
        <div className="home-scene-shelf" aria-hidden="true"><i /><i /><i /></div>
        <div className="home-scene-sofa" aria-hidden="true"><span /><i /></div>
        <div className="home-scene-lamp" aria-hidden="true"><i /><span /></div>
        <div className="home-scene-caption"><span className="type-overline">SCENE PREVIEW · {time.timeLabel}</span><p>The light changes. This place stays ours.</p><small className="home-layout-note">Atmosphere study only · the official apartment layout remains untouched.</small></div>
        <div className="home-scene-hotspots" aria-label="Objects in the home">
          {objects.map(({ id, title, icon: Icon, className }) => (
            <button key={id} type="button" className={className} onClick={() => onOpen(id)} aria-label={"Open " + title}><Icon size={17} strokeWidth={1.6} /></button>
          ))}
        </div>
      </div>

      {dominicState && (
        <section className="home-dominic-state" aria-label="Dominic's current scene">
          <div className="home-dominic-state-top">
            <span className="type-overline">DOMINIC'S DAY · CURRENT SCENE</span>
            <span className="home-dominic-state-mood">{dominicState.mood ?? "around"}</span>
          </div>
          <div className="home-dominic-state-content">
            <span className="home-dominic-state-icon"><Activity size={19} /></span>
            <div className="home-dominic-state-copy">
              <strong>{formatActivity(dominicState.activity)}</strong>
              <small>{formatLocation(dominicState.location)}</small>
            </div>
            <button type="button" onClick={() => onOpen("chat")}><MessageCircle size={15} /> Talk to him</button>
          </div>
        </section>
      )}

      <section className="home-object-index" aria-label="Things around the home">
        <div className="home-section-heading"><div><span className="type-overline">AROUND THE HOUSE</span><h2>Things to return to</h2></div><Sparkles size={18} /></div>
        <div className="home-object-grid">
          {objects.map(({ id, title, note, icon: Icon }) => (
            <button key={id} type="button" className="home-object-link" onClick={() => onOpen(id)}>
              <span className="home-object-icon"><Icon size={18} /></span>
              <span><strong>{title}</strong><small>{note}</small></span><ArrowUpRight size={15} />
            </button>
          ))}
        </div>
      </section>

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
          <button type="button" className={worldSnapshot.unreadLetters > 0 ? "has-unread-letters" : ""} onClick={() => onOpen("letters")}>
            <span className="home-snapshot-count">{snapshotLoading ? "—" : worldSnapshot.unreadLetters}</span>
            <span><strong>Unopened letters</strong><small>{worldSnapshot.unreadLetters > 0 ? "Something is waiting in the drawer" : "The letter drawer is quiet"}</small></span>
            <ArrowUpRight size={15} />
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
