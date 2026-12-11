import { ArrowUpRight, BookOpen, CalendarDays, Compass, Heart, Image as ImageIcon, Mail, Music2, Sparkles } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { usePrivateDiario } from "@/components/private-diario";
import { getDateFlowState } from "@/lib/date-flow";
import { getDates, getLocalDateKey, getPlaces, getSongs, type DiarioItem } from "@/lib/diario-world";
import { getRecentRealMoments, type ConnectedDiaryView } from "@/lib/connected-diary";
import { HOME_SCENE_ASSETS } from "@/lib/home-scene-assets";
import type { TimeMoodState } from "@/lib/time-mood";
import "./home-experience-atmosphere.css";
import "./home-usability-fix.css";
import "./home-world-photography.css";

type Destination = "world" | "dates" | "diary" | "letters" | "gallery" | "more" | "music" | "chat" | "timeline" | "memories" | "calendar";
type Props = { time: TimeMoodState; onOpen: (screen: Destination) => void };

export function HomeExperienceScreen({ time, onOpen }: Props) {
  const { session } = usePrivateDiario();
  const [worldSnapshot, setWorldSnapshot] = useState<{ activeDates: number; savedPlaces: number; latestDominicSong: DiarioItem | null; nextDate: DiarioItem | null }>({ activeDates: 0, savedPlaces: 0, latestDominicSong: null, nextDate: null });
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [recentMoments, setRecentMoments] = useState<ConnectedDiaryView[]>([]);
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
          savedPlaces: places.filter((place) => place.data?.placeStatus === "saved" && Boolean(place.data?.world?.catalogId)).length,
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
    getRecentRealMoments(session.user.id)
      .then((items) => { if (active) setRecentMoments(items.slice(0, 3)); })
      .catch((error) => console.warn("Home moments could not be loaded:", error));
    return () => { active = false; };
  }, [session.user.id]);

  const isNight = time.hour >= 18 || time.hour < 5;
  const todayKey = getLocalDateKey();
  const noteIndex = Array.from(todayKey).reduce((sum, character) => sum + character.charCodeAt(0), 0) % 7;
  const morningNotes = [
    "I hope the day is kind to you. Take your time getting into it. I am already cheering for you.",
    "Before everything gets busy, remember there is someone who feels lucky to share ordinary days with you.",
    "I wish I could bring you coffee and steal a sleepy little smile. Until then, this note will have to do.",
    "There is no rush to become anything today. Just be you. That is my favourite part.",
    "I hope you find one small beautiful thing today, and remember to tell me about it later.",
    "If the morning feels heavy, let it be slow. We have nowhere more important to be than here.",
    "A little reminder from me: you are loved on the busy days, the quiet days, and all the in-between ones."
  ];
  const nightNotes = [
    "You made it through another day. I hope you let yourself rest now. I am proud of you.",
    "If I were there, I would pull the blanket up around you and ask for one last kiss. Sleep softly, love.",
    "Leave the unfinished things for tomorrow. Tonight, you deserve a quiet mind and a warm bed.",
    "I hope the last thing you feel today is how deeply you are cared for. Good night, sweetheart.",
    "The world can wait until morning. Stay a little longer in this peaceful moment with me.",
    "I am keeping the sweetest thought of you for tonight. Close your eyes; we will begin again tomorrow.",
    "Rest your shoulders, unclench your jaw, and let the day go. I wish you the gentlest sleep."
  ];
  const dailyNote = isNight ? nightNotes[noteIndex] : morningNotes[noteIndex];
  const sceneStyle = {
    "--home-shadow-position": String(light.shadowPosition * 100) + "%",
    "--home-natural-light": String(light.naturalLight * 100) + "%",
    "--home-warmth": String(light.warmth * 100) + "%",
    "--home-night-depth": String(light.nightDepth * 100) + "%",
  } as CSSProperties;

  return (
    <section className="home-experience-screen visual-polished">
      <header className="home-experience-heading home-experience-heading-quiet">
        <p className="type-overline">OUR APARTMENT · {time.dateLabel}</p>
        <div className="home-heading-row">
          <p className="home-greeting type-handwritten">{time.greeting}</p>
          <span className="home-time-stamp">{time.timeLabel}</span>
        </div>
      </header>

      <div className="home-apartment-scene" data-home-phase={light.phase} style={sceneStyle} aria-label="Our apartment living room">
        <div className="home-apartment-photo-stack" aria-hidden="true">
          <img src={HOME_SCENE_ASSETS.living[time.homeScene.from]} alt="" style={{ opacity: 1 - time.homeScene.amount }} />
          <img src={HOME_SCENE_ASSETS.living[time.homeScene.to]} alt="" style={{ opacity: time.homeScene.amount }} />
        </div>
        <div className="home-scene-sunbeam" style={{ left: String(8 + light.shadowPosition * 62) + "%", opacity: light.naturalLight, filter: "blur(3px) saturate(.86) sepia(" + String(light.warmth * 0.22) + ")" }} />
        <div className="home-scene-night" style={{ opacity: light.nightDepth }} />
      </div>

      <section className="home-dominic-daily-note" aria-label={isNight ? "Good night note from Dominic" : "Good morning note from Dominic"}>
        <div className="home-daily-note-topline">
          <span className="type-overline">{isNight ? "A LITTLE GOOD NIGHT NOTE" : "A LITTLE GOOD MORNING NOTE"}</span>
          <span>{time.dateLabel}</span>
        </div>
        <div className="home-daily-note-paper">
          <p className="home-daily-note-greeting type-handwritten">{isNight ? "Good night, my love." : "Good morning, sweetheart."}</p>
          <p className="home-daily-note-message type-handwritten">{dailyNote}</p>
          <p className="home-daily-note-signature type-handwritten">Yours, Dominic <span aria-hidden="true">♡</span></p>
        </div>
        <button type="button" className="home-daily-note-reply" onClick={() => onOpen("chat")}>Write back to him <ArrowUpRight size={14} /></button>
      </section>

      <section className="home-moments-section" aria-label="Our recent moments">
        <div className="home-section-heading">
          <div><span className="type-overline">LITTLE PIECES OF US</span><h2>Moments</h2></div>
          <button type="button" className="home-section-link" onClick={() => onOpen("memories")}>See all <ArrowUpRight size={14} /></button>
        </div>
        {recentMoments.length > 0 ? (
          <div className="home-moments-grid">
            {recentMoments.map(({ item, mediaUrl }) => {
              const momentDate = new Date(item.event_at ?? item.created_at);
              const label = item.kind === "story_memory" ? "Memory" : item.kind === "photo" ? "Photo" : item.kind === "letter" ? "Letter" : item.kind === "date" ? "Date" : item.kind === "diary" ? "Diary" : item.kind === "song" ? "Song" : item.kind === "keepsake" ? "Keepsake" : "A moment";
              return (
                <button type="button" className="home-moment-card" key={item.id} onClick={() => onOpen("memories")}>
                  <span className="home-moment-art">
                    {mediaUrl ? <img src={mediaUrl} alt="" loading="lazy" /> : <Heart size={22} strokeWidth={1.4} />}
                  </span>
                  <span className="home-moment-copy">
                    <small>{label}</small>
                    <strong>{item.title || item.body?.slice(0, 54) || "A little piece of us"}</strong>
                    <time>{Number.isNaN(momentDate.getTime()) ? "" : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(momentDate)}</time>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <button type="button" className="home-moments-empty" onClick={() => onOpen("memories")}>
            <Heart size={19} strokeWidth={1.4} />
            <span><strong>Our little scrapbook</strong><small>The moments you keep will find a home here.</small></span>
            <ArrowUpRight size={15} />
          </button>
        )}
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
            <span><strong>Our city</strong><small>Little corners in our shared world</small></span>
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
          <button type="button" onClick={() => onOpen("calendar")}><CalendarDays size={16} /> Calendar</button>
          <button type="button" onClick={() => onOpen("memories")}><Heart size={16} /> Moments</button>
          <button type="button" onClick={() => onOpen("diary")}><BookOpen size={16} /> Diary</button>
          <button type="button" onClick={() => onOpen("letters")}><Mail size={16} /> Letters</button>
          <button type="button" onClick={() => onOpen("timeline")}><ImageIcon size={16} /> Timeline</button>
        </div>
      </section>
    </section>
  );
}
