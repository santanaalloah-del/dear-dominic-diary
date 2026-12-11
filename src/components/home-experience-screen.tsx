import { ArrowUpRight, BookOpen, CalendarDays, Compass, Heart, Image as ImageIcon, Mail, Music2, Sparkles } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePrivateDiario } from "@/components/private-diario";
import { getSongs, type DiarioItem } from "@/lib/diario-world";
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
  const [worldSnapshot, setWorldSnapshot] = useState<{ latestDominicSong: DiarioItem | null }>({ latestDominicSong: null });
  const [recentMoments, setRecentMoments] = useState<ConnectedDiaryView[]>([]);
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
    getRecentRealMoments(session.user.id)
      .then((items) => { if (active) setRecentMoments(items.slice(0, 3)); })
      .catch((error) => console.warn("Home moments could not be loaded:", error));
    return () => { active = false; };
  }, [session.user.id]);

  const isNight = time.hour >= 18 || time.hour < 5;

  useEffect(() => {
    let active = true;
    const loadDominicNote = async () => {
      try {
        const { data: conversations, error: conversationError } = await supabase
          .from("conversations")
          .select("id,title,updated_at")
          .eq("user_id", session.user.id)
          .order("updated_at", { ascending: false });
        if (conversationError) throw conversationError;
        const conversation = conversations?.find((item) =>
          item.title?.toLowerCase().includes("dominic")
        ) ?? conversations?.[0];
        let query = supabase
          .from("messages")
          .select("content,created_at")
          .eq("user_id", session.user.id)
          .eq("role", "assistant")
          .order("created_at", { ascending: false })
          .limit(12);
        if (conversation?.id) query = query.eq("conversation_id", conversation.id);
        const { data: messages, error: messageError } = await query;
        if (messageError) throw messageError;
        const latestPersonalReply = (messages ?? [])
          .map((message) => (message.content ?? "")
            .replace(/<REPLY_TO\s*:[\s\S]*?>\s*/gi, "")
            .replace(/\[\s*message_id\s*:[^\]]+\]\s*/gi, "")
            .trim())
          .find((content) => content.length >= 24 && !content.startsWith("{"));
        if (active) setDailyNote(latestPersonalReply ?? null);
      } catch (error) {
        console.warn("Dominic's Home note could not be loaded:", error);
        if (active) setDailyNote(null);
      }
    };
    void loadDominicNote();
    return () => { active = false; };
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
        <div className="home-scene-sunbeam" style={{ left: String(8 + light.shadowPosition * 62) + "%", opacity: light.naturalLight, filter: "blur(3px) saturate(.86) sepia(" + String(light.warmth * 0.22) + ")" }} />
        <div className="home-scene-night" style={{ opacity: light.nightDepth }} />
      </div>

      <section className="home-dominic-daily-note" aria-label={isNight ? "Good night note from Dominic" : "Good morning note from Dominic"}>
        <div className="home-daily-note-topline">
          <span className="type-overline">{dailyNote ? "A NOTE FROM DOMINIC" : "A NOTE WAITING FOR YOU"}</span>
          <span>{time.dateLabel}</span>
        </div>
        <div className="home-daily-note-paper">
          <p className="home-daily-note-greeting type-handwritten">{dailyNote ? (isNight ? "A thought before the day ends." : "Something I wanted to tell you.") : "Our next note is still to come."}</p>
          <p className="home-daily-note-message type-handwritten">{dailyNote ?? "When Dominic sends you his next message, a piece of that real conversation will appear here. No made-up daily quote."}</p>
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
