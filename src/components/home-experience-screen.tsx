import { ArrowUpRight, BookOpen, CalendarDays, Compass, Heart, Image as ImageIcon, Mail, Music2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePrivateDiario } from "@/components/private-diario";
import { getSongs, getMemories, getGalleryPhotos, getLetters, type DiarioItem, type GalleryPhoto } from "@/lib/diario-world";
import { isUnreadDominicLetter } from "@/lib/letter-inbox";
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
  const [unreadLetterCount, setUnreadLetterCount] = useState(0);
  const [dailyNote, setDailyNote] = useState<string | null>(null);
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>([]);
  const [photoFrame, setPhotoFrame] = useState({ photoId: "", x: 50, y: 50, zoom: 1 });
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);
  const [photoAdjustOpen, setPhotoAdjustOpen] = useState(false);
  const selectedHomePhoto = galleryPhotos.find((photo) => photo.item.id === photoFrame.photoId) ?? null;

  useEffect(() => {
    let active = true;
    const storageKey = `diario-home-photo-frame-v1:${session.user.id}`;
    let saved: { photoId?: string; x?: number; y?: number; zoom?: number } = {};
    try {
      saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}");
    } catch {
      window.localStorage.removeItem(storageKey);
    }
    getGalleryPhotos(session.user.id)
      .then((photos) => {
        if (!active) return;
        setGalleryPhotos(photos);
        setPhotoFrame({
          photoId: typeof saved.photoId === "string" && photos.some((photo) => photo.item.id === saved.photoId) ? saved.photoId : "",
          x: Number.isFinite(saved.x) ? Math.min(100, Math.max(0, Number(saved.x))) : 50,
          y: Number.isFinite(saved.y) ? Math.min(100, Math.max(0, Number(saved.y))) : 50,
          zoom: Number.isFinite(saved.zoom) ? Math.min(2.2, Math.max(1, Number(saved.zoom))) : 1,
        });
      })
      .catch((error) => console.warn("Home gallery photos could not be loaded:", error));
    return () => { active = false; };
  }, [session.user.id]);

  useEffect(() => {
    if (!photoFrame.photoId) return;
    try {
      window.localStorage.setItem(
        `diario-home-photo-frame-v1:${session.user.id}`,
        JSON.stringify(photoFrame),
      );
    } catch (error) {
      console.warn("Home photo framing could not be saved:", error);
    }
  }, [photoFrame, session.user.id]);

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

  useEffect(() => {
    let active = true;
    getLetters(session.user.id)
      .then((letters) => {
        if (active) setUnreadLetterCount(letters.filter(isUnreadDominicLetter).length);
      })
      .catch((error) => console.warn("Home unopened letters could not be loaded:", error));
    return () => { active = false; };
  }, [session.user.id]);

  const isNight = time.hour >= 18 || time.hour < 5;

  useEffect(() => {
    let active = true;
    let refreshTimer: number | undefined;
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
  return (
    <section className="home-experience-screen visual-polished">
      <header className="home-experience-heading home-experience-heading-quiet">
        <p className="type-overline">OUR APARTMENT · {time.dateLabel}</p>
        <div className="home-heading-row">
          <p className="home-greeting type-handwritten">{time.greeting}</p>
          <span className="home-time-stamp">{time.timeLabel}</span>
        </div>
      </header>

      <section className="home-photo-frame-section" aria-label="Your photo on the Home page">
        <div className="home-photo-frame-heading">
          <div><span className="type-overline">A LITTLE PLACE OF OUR OWN</span><h2>Our photo</h2></div>
          <button type="button" className="home-photo-frame-action" onClick={() => setPhotoPickerOpen((open) => !open)}>
            <ImageIcon size={15} /> {selectedHomePhoto ? "Change photo" : "Choose photo"}
          </button>
        </div>
        <div className="home-photo-frame" aria-label="Square photo preview">
          {selectedHomePhoto ? (
            <img
              src={selectedHomePhoto.url}
              alt={selectedHomePhoto.item.title || "Selected Gallery photo"}
              style={{
                objectPosition: `${photoFrame.x}% ${photoFrame.y}%`,
                transform: `scale(${photoFrame.zoom})`,
              }}
            />
          ) : (
            <button type="button" className="home-photo-frame-empty" onClick={() => setPhotoPickerOpen(true)}>
              <ImageIcon size={30} strokeWidth={1.3} />
              <strong>Choose a photo from your Gallery</strong>
              <span>It will live right here on the Home page.</span>
            </button>
          )}
        </div>
        {selectedHomePhoto && (
          <div className="home-photo-frame-tools">
            <button type="button" className="home-photo-frame-action" onClick={() => setPhotoAdjustOpen((open) => !open)}>
              {photoAdjustOpen ? "Done adjusting" : "Adjust framing"}
            </button>
            {photoAdjustOpen && (
              <div className="home-photo-adjust-panel">
                <label>Horizontal position <input type="range" min="0" max="100" value={photoFrame.x} onChange={(event) => setPhotoFrame((current) => ({ ...current, x: Number(event.target.value) }))} /></label>
                <label>Vertical position <input type="range" min="0" max="100" value={photoFrame.y} onChange={(event) => setPhotoFrame((current) => ({ ...current, y: Number(event.target.value) }))} /></label>
                <label>Zoom <input type="range" min="1" max="2.2" step="0.01" value={photoFrame.zoom} onChange={(event) => setPhotoFrame((current) => ({ ...current, zoom: Number(event.target.value) }))} /></label>
                <button type="button" onClick={() => setPhotoFrame((current) => ({ ...current, x: 50, y: 50, zoom: 1 }))}>Reset framing</button>
              </div>
            )}
          </div>
        )}
        {photoPickerOpen && (
          <div className="home-photo-picker" role="dialog" aria-label="Choose a photo from Gallery">
            <div className="home-photo-picker-heading"><strong>Choose from your Gallery</strong><button type="button" onClick={() => setPhotoPickerOpen(false)} aria-label="Close photo picker">×</button></div>
            {galleryPhotos.length > 0 ? (
              <div className="home-photo-picker-grid">
                {galleryPhotos.map((photo) => (
                  <div
                    key={photo.item.id}
                    className={photoFrame.photoId === photo.item.id ? "selected" : ""}
                    role="button"
                    tabIndex={0}
                    aria-label={`Choose ${photo.item.title || "Gallery photo"}`}
                    aria-pressed={photoFrame.photoId === photo.item.id}
                    onClick={() => { setPhotoFrame((current) => ({ ...current, photoId: photo.item.id })); setPhotoPickerOpen(false); setPhotoAdjustOpen(true); }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setPhotoFrame((current) => ({ ...current, photoId: photo.item.id }));
                        setPhotoPickerOpen(false);
                        setPhotoAdjustOpen(true);
                      }
                    }}
                  >
                    <img src={photo.url} alt={photo.item.title || "Gallery photo"} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="home-photo-picker-empty">There are no photos in your Gallery yet. Add a photo there first, then come back to choose it here.</p>
            )}
            <button type="button" className="home-photo-picker-gallery-link" onClick={() => onOpen("gallery")}>Open Gallery</button>
          </div>
        )}
      </section>

      <section className="home-dominic-daily-note" aria-label={isNight ? "Good night note from Dominic" : "Good morning note from Dominic"}>
        <div className="home-daily-note-topline">
          <span className="type-overline">{"A LITTLE NOTE FROM DOMINIC"}</span>
          <span>{time.dateLabel}</span>
        </div>
        <div className="home-daily-note-paper">
          <p className="home-daily-note-greeting type-handwritten">{dailyNote ? (isNight ? "A thought before the day ends." : "Something I wanted to tell you.") : "A quiet page for now."}</p>
          <p className="home-daily-note-message type-handwritten">{dailyNote ?? "No note has arrived just yet. Come back in a little while."}</p>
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

      {unreadLetterCount > 0 && (
        <button type="button" className="home-world-link home-unopened-letters" onClick={() => onOpen("letters")}>
          <span className="home-world-link-icon"><Mail size={20} /></span>
          <span>
            <small>WAITING IN YOUR INBOX</small>
            <strong>Unopened letters</strong>
            <em>{unreadLetterCount} unopened</em>
          </span>
          <ArrowUpRight size={17} />
        </button>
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
