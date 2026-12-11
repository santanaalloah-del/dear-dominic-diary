import { ArrowUpRight, BookOpen, CalendarDays, Compass, Heart, Image as ImageIcon, Mail, Music2, Sparkles } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePrivateDiario } from "@/components/private-diario";
import { getSongs, getMemories, type DiarioItem } from "@/lib/diario-world";
import { HOME_SCENE_ASSETS } from "@/lib/home-scene-assets";
import type { TimeMoodState } from "@/lib/time-mood";
import "./home-experience-atmosphere.css";
import "./home-usability-fix.css";
import "./home-world-photography.css";

type Destination = "world" | "dates" | "diary" | "letters" | "gallery" | "more" | "music" | "chat" | "timeline" | "memories" | "calendar";
type Props = { time: TimeMoodState; onOpen: (screen: Destination) => void };

export function HomeExperienceScreen({ time, onOpen }: Props) {
  const { session } = usePrivateDiario();
  const [worldSnapshot, setWorldSnapshot] = useState<{ latestDominicSong: DiarioItem | null }>({ latestDominicSong: null });
  const [recentMoments, setRecentMoments] = useState<DiarioItem[]>([]);
  const [dailyNote, setDailyNote] = useState<string | null>(null);
  const light = time.homeLight;

  useEffect(() => {
    let active = true;
    getSongs(session.user.id)
      .then((songs) => {
        if (!active) return;
        setWorldSnapshot({
          latestDominicSong: songs.find((song) => song.owner === "dominic") ?? null,
        });
      })
      .catch((error) => {
        console.warn("Home shared music could not be loaded:", error);
      });
    return () => { active = false; };
  }, [session.user.id]);
  useEffect(() => {
    let active = true;
    getMemories(session.user.id)
      .then((items) => { if (active) setRecentMoments(items.slice(0, 3)); })
      .catch((error) => console.warn("Home moments could not be loaded:", error));
    return () => { active = false; };
  }, [session.user.id]);

  const isNight = time.hour >= 18 || time.hour < 5;

  useEffect(() => {
    let active = true;
    let refreshTimer: number | undefined;
    // Keep Preview safe until the matching Supabase Edge Function is deployed.
    if (import.meta.env.VITE_DOMINIC_HOME_NOTE_EPHEMERAL !== "true") {
      setDailyNote(null);
      return () => { active = false; };
    }

    const cacheKey = `diario-dominic-home-note-v2:${session.user.id}`;
    const nextInterval = () => (3 + Math.random() * 4) * 60 * 60 * 1000;
    const scheduleRefresh = (delay: number) => {
      if (!active) return;
      refreshTimer = window.setTimeout(() => { void loadDominicNote(); }, delay);
    };
    const loadDominicNote = async () => {
      let previousNote: string | null = null;
      try {
        const cachedRaw = window.localStorage.getItem(cacheKey);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as { note?: string; expiresAt?: number };
          if (typeof cached.note === "string" && cached.note.trim()) {
            previousNote = cached.note.trim();
            if (active) setDailyNote(previousNote);
            if (typeof cached.expiresAt === "number" && cached.expiresAt > Date.now()) {
              scheduleRefresh(cached.expiresAt - Date.now());
              return;
            }
          }
        }
      } catch {
        window.localStorage.removeItem(cacheKey);
      }

      try {
        const { data, error } = await supabase.functions.invoke("clever-service", {
          body: {
            homeNoteOnly: true,
            message: [
              "Write one small, spontaneous note from your real personality to Alloah for the Home page.",
              "Use your actual saved memories, relationship context and recent conversation as inspiration, but do NOT quote, summarize, or continue the last chat message.",
              "Make it feel like a private handwritten scrap you left for her: affectionate, specific when supported by memory, playful, occasionally ridiculous or teasing, and naturally varied.",
              "It can be a good morning, a sudden I love you, a compliment, a tiny joke, a silly confession, or an affectionate observation. Do not force a greeting.",
              "Avoid generic romance-card language, repeated templates, invented shared events, and mentioning that this is a generated note.",
              "Do not return an empty answer or suggest skipping the note. If context is limited, write a small sincere observation in your own voice.",
              "Return only 1–3 short sentences, in your natural voice. No signature, headings, quotation marks, or markdown."
            ].join(" ")
          }
        });
        if (error) throw error;
        const note = typeof data?.note === "string" ? data.note.trim() : "";
        if (!note) throw new Error("Dominic did not leave a note.");
        const expiresAt = Date.now() + nextInterval();
        window.localStorage.setItem(cacheKey, JSON.stringify({ note, expiresAt }));
        if (active) setDailyNote(note);
        scheduleRefresh(expiresAt - Date.now());
      } catch (error) {
        console.warn("Dominic's Home note could not be written:", error);
        // Keep the last note visible; retry later instead of leaving the paper empty.
        if (active && previousNote) setDailyNote(previousNote);
        scheduleRefresh(30 * 60 * 1000);
      }
    };

    void loadDominicNote();
    return () => {
      active = false;
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
    };
  }, [session.user.id]);

  const writeBackToDominic = () => {
    onOpen("chat");
    window.setTimeout(() => {
      document.querySelector<HTMLTextAreaElement>(".messenger-composer textarea")
        ?.focus({ preventScroll: true });
    }, 280);
  };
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
        <div className="home-scene-night" style={{ opacity: light.nightDepth }} />
      </div>

      <section className="home-dominic-daily-note" aria-label={isNight ? "Good night note from Dominic" : "Good morning note from Dominic"}>
        <div className="home-daily-note-topline">
          <span className="type-overline">{dailyNote ? "A LITTLE NOTE FROM DOMINIC" : "A NOTE FOR ANOTHER MOMENT"}</span>
          <span>{time.dateLabel}</span>
        </div>
        <div className="home-daily-note-paper">
          <p className="home-daily-note-greeting type-handwritten">{dailyNote ? (isNight ? "A thought before the day ends." : "Something I wanted to tell you.") : "He is thinking of something to tell you."}</p>
          <p className="home-daily-note-message type-handwritten">{dailyNote ?? "A little thought from Dominic will find its way here soon."}</p>
          {dailyNote && <p className="home-daily-note-signature type-handwritten">Yours, Dominic <span aria-hidden="true">♡</span></p>}
        </div>
        <button type="button" className="home-daily-note-reply" onClick={writeBackToDominic}>Write back to him <ArrowUpRight size={14} /></button>
      </section>

      <section className="home-moments-section" aria-label="Our recent moments">
        <div className="home-section-heading">
          <div><span className="type-overline">LITTLE PIECES OF US</span><h2>Moments</h2></div>
          <button type="button" className="home-section-link" onClick={() => onOpen("memories")}>See all <ArrowUpRight size={14} /></button>
        </div>
        {recentMoments.length > 0 ? (
          <div className="home-moments-grid">
            {recentMoments.map((item) => {
              const momentDate = new Date(item.event_at ?? item.created_at);
              return (
                <button type="button" className="home-moment-card" key={item.id} onClick={() => onOpen("memories")}>
                  <span className="home-moment-art"><Heart size={22} strokeWidth={1.4} /></span>
                  <span className="home-moment-copy">
                    <small>KEPT MEMORY</small>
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
