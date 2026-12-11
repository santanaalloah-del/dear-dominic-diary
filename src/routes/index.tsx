// @ts-nocheck
import { getLetterDeliveryLocation, getLetterPresentationLabel } from "@/lib/letter-inbox";
import { createFileRoute } from "@tanstack/react-router";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowLeft,
  BookOpen,
  Box as BoxIcon,
  Calendar as CalendarIcon,
  ChevronRight,
  Clock,
  Disc3,
  Heart,
  Home,
  Image as ImageIcon,
  LampDesk,
  ListPlus,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Music2,
  Pause,
  Play,
  Send,
  Settings,
  Shirt,
  SkipBack,
  SkipForward,
} from "lucide-react";
import bedroomEmpty from "@/assets/bedroom-empty.jpeg";
import livingRoomEmpty from "@/assets/living-room-empty.jpeg";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { DiarioChat } from "@/components/diario-chat";
import { GalleryPinchImage } from "@/components/gallery-pinch-image";
import { PrivateDiario, usePrivateDiario } from "@/components/private-diario";
import { VisualReferencesScreen } from "@/components/visual-references-screen";
import { WardrobeExperienceScreen } from "@/components/wardrobe-screen";
import { ConnectedMemoriesScreen } from "@/components/connected-memories-screen";
import { ConnectedCalendarScreen } from "@/components/connected-calendar-screen";
import { ConnectedTimelineScreen } from "@/components/connected-timeline-screen";
import { ConnectedObjectDetailScreen } from "@/components/connected-object-detail-screen";
import {
  DiaryPageComposer,
  emptyDiaryComposition,
  readDiaryComposition,
  type DiaryComposition,
} from "@/components/diary-page-composer";
import "@/components/world-objects-interaction.css";
import "@/components/diary-world-visual-pass.css";
import "@/components/diary-visuals.css";
import { DatesExperienceScreen } from "@/components/dates-screen";
import { HomeExperienceScreen } from "@/components/home-experience-screen";
import { WorldExperienceScreen } from "@/components/world-experience-screen";
import "@/components/world-experience.css";
import {
  connectSpotify,
  consumeSpotifyConnectionError,
  disconnectSpotify,
  finishSpotifyConnection,
  isSpotifyConnected,
  SPOTIFY_REDIRECT_URI,
  storeSpotifyConnectionError,
  searchSpotifyTracks,
  getSpotifyTopTracks,
  getSpotifyPlaylists,
  getSpotifyLikedTracks,
  getSpotifyRecentlyPlayed,
  getSpotifyPlaylistTracks,
  type SpotifyPlaylist,
  type SpotifyTopRange,
  type SpotifyTrack,
} from "@/lib/spotify";
import {
  addSpotifyUriToQueue,
  getSpotifyQueue,
  initializeSpotifyPlayer,
  nextSpotifyTrack,
  pauseSpotifyPlayback,
  playSpotifyUri,
  previousSpotifyTrack,
  resumeSpotifyPlayback,
  subscribeSpotifyPlayer,
  seekSpotifyPlayback,
  type DiarioSpotifyState,
  type DiarioSpotifyTrack,
} from "@/lib/spotify-player";
import {
  useTimeMood,
  type TimeMoodState,
} from "@/lib/time-mood";
import { disableDiarioPush, enableDiarioPush, getDiarioNotificationPreferences, getDiarioPushStatus, saveDiarioNotificationPreferences, type DiarioNotificationPreferences } from "@/lib/push-notifications";
import {
  addItemToMemory,
  addClothingToLook,
  addPhotoToGalleryAlbum,
  archiveGalleryAlbum,
  archiveGalleryPhoto,
  addPhotosToLetter,
  getLetterPhotoIds,
  createClothing,
  createDate,
  createGalleryAlbum,
  createKeepsake,
  createLetter,
  openLetter,
  createLook,
   createMemory,
  createPlace,
  createSong,
  archiveSong,
setSongFavorite,
getCalendarItems,
  getDates,
  markDateAsLived,
  getDiaryPages,
  getDiarioSettings,
  getPlaces,
  markPlaceAsVisited,
  getSongs,
  getKeepsakes,
  setKeepsakeArchived,
  updateKeepsakeLocation,
  getLooks,
  getLookClothingIds,
  getWardrobeItems,
  getGalleryAlbumPhotoIds,
  getGalleryAlbums,
  getGalleryPhotos,
  getLetters,
  getLocalDateKey,
    getMemories,
  getMemoryItemIds,
  getTimelineItems,
  removeItemFromMemory,
  removePhotoFromGalleryAlbum,
saveDiaryPage,
  saveDiarioSettings,
  setGalleryPhotoFavorite,
  uploadGalleryPhoto,
  uploadDiarioItemImage,
  type DiarioItem,
  type GalleryPhoto,
  createVisualReference,
  getVisualReferences,
  setVisualReferenceFavorite,
  type VisualReferenceSubject,
  type VisualReferenceWithUrl,
} from "@/lib/diario-world";
import {
  hydrateDiaryItems,
} from "@/lib/connected-diary";

type Screen =
  | "chat"
  | "home"
  | "world"
  | "diary"
  | "more"
  | "letters"
  | "gallery"
  | "memories"
  | "calendar"
  | "timeline"
  | "music"
  | "dates"
  | "keepsakes"
  | "wardrobe"
  | "references"
  | "morning"
  | "night"
  | "settings";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Diário — a life that feels real" },
      {
        name: "description",
        content: "A private, living diary for a shared fictional world.",
      },
      { property: "og:title", content: "Diário — a life that feels real" },
      {
        property: "og:description",
        content: "A private, living diary for a shared fictional world.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Index,
});

const navItems: { id: Screen; label: string; icon: typeof Send }[] = [
  { id: "chat", label: "Chat", icon: Send },
  { id: "home", label: "Home", icon: Home },
  { id: "world", label: "City", icon: MapPin },
  { id: "diary", label: "Diary", icon: BookOpen },
  { id: "more", label: "More", icon: Menu },
];

const primaryScreens: Screen[] = [
  "chat",
  "home",
  "world",
  "diary",
  "more",
];

function Index() {
  return (
    <PrivateDiario>
      <DiarioApp />
    </PrivateDiario>
  );
}

function DiarioApp() {
  const [screen, setScreen] =
    useState<Screen>("home");

  const [worldDateToOpen, setWorldDateToOpen] =
    useState<string | null>(null);
  const [worldPlaceToOpen, setWorldPlaceToOpen] =
    useState<string | null>(null);

  const [
    screenHistory,
    setScreenHistory,
  ] =
    useState<Screen[]>([]);

  const scrollRef =
    useRef<HTMLDivElement>(
      null
    );

  const scrollPositions =
    useRef<
      Partial<
        Record<
          Screen,
          number
        >
      >
    >({});

  const time =
    useTimeMood();

  const detail =
    !primaryScreens.includes(
      screen
    );

  useEffect(() => {
    void finishSpotifyConnection().catch((error) => {
      console.error("Could not finish Spotify connection:", error);
      storeSpotifyConnectionError(error);
    });
  }, []);

  const saveCurrentScroll =
    () => {
      if (
        scrollRef.current
      ) {
        scrollPositions.current[
          screen
        ] =
          scrollRef.current
            .scrollTop;
      }
    };

  const openScreen =
    (
      nextScreen:
        Screen,
      targetId?: string
    ) => {
      setWorldDateToOpen(nextScreen === "dates" ? targetId ?? null : null);
      setWorldPlaceToOpen(nextScreen === "world" ? targetId ?? null : null);
      if (
        nextScreen ===
        screen
      ) {
        return;
      }

      saveCurrentScroll();

      setScreenHistory(
        (
          current
        ) =>
          [
            ...current,
            screen,
          ].slice(
            -50
          )
      );

      setScreen(
        nextScreen
      );
    };

  const goBack =
    () => {
      saveCurrentScroll();

      const history =
        [
          ...screenHistory,
        ];

      let previous =
        history.pop();

      while (
        previous ===
          screen &&
        history.length >
          0
      ) {
        previous =
          history.pop();
      }

      if (
        !previous
      ) {
        previous = "more";
      }

      setScreenHistory(
        history
      );

      setScreen(
        previous
      );
    };

  const shareToChat =
    (
      text:
        string,
      item?:
        DiarioItem,
      subtitle?:
        string
    ) => {
      if (
        typeof window !==
        "undefined"
      ) {
        if (
          item
        ) {
          window.localStorage
            .setItem(
              "diario-pending-chat-share-v1",

              JSON.stringify({
                text,

                itemId:
                  item.id,

                kind:
                  item.kind,

                title:
                  item.title ??
                  "Shared item",

                subtitle:
                  subtitle ??
                  null,
              })
            );

          window.localStorage
            .removeItem(
              "diario-pending-chat-message"
            );
        } else {
          window.localStorage
            .setItem(
              "diario-pending-chat-message",
              text
            );

          window.localStorage
            .removeItem(
              "diario-pending-chat-share-v1"
            );
        }
      }

      openScreen(
        "chat"
      );
    };

  useLayoutEffect(
    () => {
      const scrollElement =
        scrollRef.current;

      if (
        !scrollElement
      ) {
        return;
      }

      scrollElement.scrollTop =
        scrollPositions
          .current[
          screen
        ] ??
        0;
    },
    [
      screen,
    ]
  );

  return (
    <main
      className={`prototype-stage time-${time.mood}`}
      data-time-theme={
        time.mood
      }
    >
      <div
        className="phone-shell app-shell"
        data-detail={detail ? "true" : "false"}
        style={
          {
            "--day-progress":
              time.dayProgress,

          } as React.CSSProperties
        }
      >
        <div
          className="statusbar app-shell-statusbar"
          aria-hidden="true"
        >
          <span>
            {
              time.timeLabel
            }
          </span>

          <span className="brand-mark">
            Diário
          </span>

          <span>
            •••
          </span>
        </div>

        {detail && (
          <button
            className="back-button app-shell-back"
            onClick={
              goBack
            }
            aria-label="Go back"
          >
            <ArrowLeft
              size={
                20
              }
            />
          </button>
        )}

        <div
          ref={
            scrollRef
          }
          className={`screen-scroll app-shell-content screen-${screen}`}
          key={
            screen
          }
        >
          {screen ===
            "chat" && (
            <DiarioChat
              onOpen={
                openScreen
              }
            />
          )}

          {screen === "home" && (
            <HomeExperienceScreen time={time} onOpen={openScreen} />
          )}

          {screen === "world" && (
            <WorldExperienceScreen
              onOpen={openScreen}
              initialPlaceId={worldPlaceToOpen}
              onInitialPlaceHandled={() => setWorldPlaceToOpen(null)}
            />
          )}

          {screen ===
            "diary" && (
            <DiaryScreen />
          )}

          {screen ===
            "more" && (
            <MoreScreen
              onOpen={
                openScreen
              }
            />
          )}

          {screen ===
            "letters" && (
            <LettersScreen onShare={shareToChat} />
          )}

          {screen ===
            "gallery" && (
            <GalleryScreen />
          )}

          {screen ===
            "music" && (
            <MusicScreen />
          )}

          {(screen === "morning" || screen === "night") && (
            <MorningNightScreen
              time={time}
              onOpen={openScreen}
              initialView={screen === "morning" ? "morning" : "night"}
            />
          )}

          {screen ===
            "memories" && (
            <ConnectedMemoriesScreen />
          )}

          {screen ===
            "calendar" && (
            <ConnectedCalendarScreen />
          )}

          {screen ===
            "timeline" && (
            <ConnectedTimelineScreen />
          )}


          {screen ===
            "dates" && (
            <DatesExperienceScreen
              onOpen={
                openScreen
              }
              initialDateId={worldDateToOpen}
              onInitialDateHandled={() => setWorldDateToOpen(null)}
            />
          )}

          {screen ===
            "keepsakes" && (
            <KeepsakesScreen />
          )}

          {screen ===
            "wardrobe" && (
            <WardrobeExperienceScreen />
          )}

          {screen ===
            "references" && (
            <VisualReferencesScreen />
          )}


          {screen ===
            "settings" && (
            <SettingsScreen />
          )}
        </div>

        {!detail && (
          <BottomNav
            active={
              screen
            }
            onOpen={
              openScreen
            }
          />
        )}
      </div>
    </main>
  );
}

function ScreenIntro({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="screen-intro">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {children}
    </header>
  );
}

function MoreScreen({ onOpen }: { onOpen: (screen: Screen) => void }) {
  const { preferredName, signOut } = usePrivateDiario();
  const entries: { name: string; note: string; target: Screen; icon: ReactNode; kind: string }[] = [
    { name: "Moments", note: "a little scrapbook of real moments", target: "memories", icon: <Heart />, kind: "note" },
    { name: "Gallery", note: "photos, videos & context", target: "gallery", icon: <ImageIcon />, kind: "photo" },
    { name: "Music", note: "songs, playlists & the soundtrack of us", target: "music", icon: <Music2 />, kind: "music" },
    { name: "Photo references", note: "identity, poses & visual canon", target: "references", icon: <ImageIcon />, kind: "label" },
    { name: "Letters", note: "letters, notes & envelopes", target: "letters", icon: <Mail />, kind: "envelope" },
    { name: "Calendar", note: "days, plans & what happened", target: "calendar", icon: <CalendarIcon />, kind: "calendar" },
    { name: "Timeline", note: "our story in order", target: "timeline", icon: <Clock />, kind: "strip" },
    { name: "Dates", note: "plans, little adventures & memories", target: "dates", icon: <CalendarIcon />, kind: "ticket" },
    { name: "Keepsakes", note: "little things with a history", target: "keepsakes", icon: <BoxIcon />, kind: "keepsake" },
    { name: "Wardrobe", note: "looks for our days", target: "wardrobe", icon: <Shirt />, kind: "tag" },
    { name: "Settings", note: "make this place yours", target: "settings", icon: <Settings />, kind: "plain" },
  ];

  return (
    <section className="more-screen visual-polished">
      <ScreenIntro eyebrow={`Private space · ${preferredName}`} title="more of us">
        <p className="intro-copy">everything belongs to the same world.</p>
      </ScreenIntro>
      <div className="index-list richer-index">
        {entries.map((entry, index) => (
          <button key={entry.name} onClick={() => onOpen(entry.target)} className={`available index-object index-${entry.kind}`}>
            <span className="index-number">{String(index + 1).padStart(2, "0")}</span>
            <span className="index-icon">{entry.icon}</span>
            <div>
              <strong>{entry.name}</strong>
              <small>{entry.note}</small>
            </div>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
      <div className="more-signoff">
        <p className="index-signoff">same time. different light. always you.</p>
        <Button variant="ghost" size="sm" onClick={signOut}>
          <LogOut /> Leave for now
        </Button>
      </div>
    </section>
  );
}

function DiaryScreen() {
  const { session } = usePrivateDiario();
  const [composition, setComposition] = useState<DiaryComposition>(emptyDiaryComposition());
  const [galleryForPages, setGalleryForPages] = useState<Awaited<ReturnType<typeof getGalleryPhotos>>>([]);
  useEffect(() => {
    let current = true;
    getGalleryPhotos(session.user.id)
      .then(photos => { if (current) setGalleryForPages(photos); })
      .catch(error => console.warn("Diary gallery references unavailable", error));
    return () => { current = false; };
  }, [session.user.id]);

  const [owner, setOwner] =
    useState<"alloah" | "dominic">("alloah");

  const [pages, setPages] =
    useState<DiarioItem[]>([]);

  const [
  selectedDiaryPageId,
  setSelectedDiaryPageId,
] = useState<string | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [editing, setEditing] =
    useState(false);

  const [draft, setDraft] =
    useState("");

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const todayKey = getLocalDateKey();

  const todayPage =
    pages.find(
      (page) =>
        page.data?.local_date === todayKey
    ) ?? null;

  const pastPages =
    pages.filter(
      (page) =>
        page.data?.local_date !== todayKey
    );

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);
    setEditing(false);
    setDraft("");
    setComposition(emptyDiaryComposition());

    getDiaryPages(
      session.user.id,
      owner
    )
      .then((loadedPages) => {
        if (!active) return;

        setPages(loadedPages);
        setLoading(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load diary pages:",
          loadError
        );

        setError(
          "The diary could not be opened right now."
        );

        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [owner, session.user.id]);

  const startWriting = () => {
    setDraft(todayPage?.body ?? "");
    setComposition(readDiaryComposition(todayPage?.data?.page_composition));
    setEditing(true);
    setError(null);
  };

  const savePage = async () => {
    if (!draft.trim()) return;

    setSaving(true);
    setError(null);

    try {
      const savedPage =
        await saveDiaryPage({
          id: todayPage?.id,
          userId: session.user.id,
          owner: "alloah",
          body: draft,
          localDate: todayKey,
          previousData: todayPage?.data ?? {},
          composition: composition as unknown as Record<string, unknown>,
          eventAt:
            todayPage?.event_at ??
            new Date().toISOString(),
        });

      setPages((currentPages) => [
        savedPage,
        ...currentPages.filter(
          (page) =>
            page.id !== savedPage.id
        ),
      ]);

      setDraft(savedPage.body ?? "");
      setEditing(false);
    } catch (saveError) {
      console.error(
        "Could not save diary page:",
        saveError
      );

      setError(
        "Your page could not be saved. Try again."
      );
  } finally {
      setSaving(false);
    }
  };

  if (selectedDiaryPageId) {
    return (
      <ConnectedObjectDetailScreen
        itemId={selectedDiaryPageId}
        onOpenRelated={setSelectedDiaryPageId}
        onBack={() =>
          setSelectedDiaryPageId(null)
        }
      />
    );
  }

  return (
    <section className="diary-screen diary-live visual-polished">
      <ScreenIntro
        eyebrow="Private pages · written when they happen"
        title="Diary"
      >
        <p className="intro-copy">
          real days only. nothing becomes part of our history before it is lived.
        </p>
      </ScreenIntro>

      <div
        className="diary-owner-tabs"
        role="tablist"
        aria-label="Diary owner"
      >
        <button
          type="button"
          role="tab"
          aria-selected={
            owner === "alloah"
          }
          className={
            owner === "alloah"
              ? "active"
              : ""
          }
          onClick={() =>
            setOwner("alloah")
          }
        >
          Alloah
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            owner === "dominic"
          }
          className={
            owner === "dominic"
              ? "active"
              : ""
          }
          onClick={() =>
            setOwner("dominic")
          }
        >
          Dominic
        </button>
      </div>

      <article className="diary-today-card">
        <header className="diary-today-header">
          <div>
            <span>today</span>

            <strong>
              {owner === "alloah"
                ? "Your page"
                : "Dominic's page"}
            </strong>
          </div>

          <small>
            {owner === "alloah"
              ? "private"
              : "his space"}
          </small>
        </header>

        {loading ? (
          <div className="diary-empty-page">
            <p>
              Opening today's page…
            </p>
          </div>
        ) : editing &&
          owner === "alloah" ? (
          <div className="diary-empty-page diary-editor">
            <DiaryPageComposer
              editing
              body={draft}
              composition={composition}
              photos={galleryForPages}
              onBodyChange={setDraft}
              onCompositionChange={setComposition}
            />

            <div className="diary-editor-actions">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft(
                    todayPage?.body ?? ""
                  );
                }}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="button"
                className="diary-write-button"
                onClick={savePage}
                disabled={
                  saving ||
                  !draft.trim()
                }
              >
                {saving
                  ? "Saving…"
                  : "Save today's page"}
              </button>
            </div>
          </div>
        ) : todayPage ? (
          <div className="diary-empty-page diary-written-page">
            <DiaryPageComposer
              body={todayPage.body ?? ""}
              composition={readDiaryComposition(todayPage.data?.page_composition)}
              photos={galleryForPages}
            />

            {owner === "alloah" && (
              <button
                type="button"
                className="diary-write-button"
                onClick={startWriting}
              >
                Edit today's page
              </button>
            )}

            <button
  type="button"
  className="letter-connected-button"
  onClick={() =>
    setSelectedDiaryPageId(
      todayPage.id
    )
  }
>
  View connections
</button>
            
          </div>
        ) : (
          <div className="diary-empty-page">
            <div
              className="diary-page-mark"
              aria-hidden="true"
            >
              ✦
            </div>

            <h2>
              Nothing written here yet.
            </h2>

            <p>
              {owner === "alloah"
                ? "When you write about a real day, this page can later connect to its photos, music, places, letters and memories."
                : "His pages belong to him. They only appear here when something is actually written or shared in the world."}
            </p>

            {owner === "alloah" && (
              <button
                type="button"
                className="diary-write-button"
                onClick={startWriting}
              >
                Write today's page
              </button>
            )}
          </div>
        )}

        {error && (
          <p role="alert">
            {error}
          </p>
        )}

        <footer className="diary-page-footer">
          <span>
            {owner === "alloah"
              ? "Alloah's diary"
              : "Dominic's diary"}
          </span>

          <span>
            no invented history
          </span>
        </footer>
      </article>

      <section className="diary-archive-preview">
        <header>
          <span>archive</span>
          <strong>Past pages</strong>
        </header>

        {pastPages.length === 0 ? (
          <div className="diary-archive-empty">
            <p>
              Days will appear here after they are lived and written.
            </p>
          </div>
        ) : (
          <div className="diary-archive-list">
            {pastPages.map((page) => (
              <article
                key={page.id}
                className="diary-archive-item"
              >
                <small>
                  {page.event_at
                    ? new Intl.DateTimeFormat(
                        "en",
                        {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                          timeZone:
                            "America/Sao_Paulo",
                        }
                      ).format(
                        new Date(
                          page.event_at
                        )
                      )
                    : "Past page"}
                </small>

               <p>
  {page.body}
</p>

<button
  type="button"
  className="letter-connected-button"
  onClick={() =>
    setSelectedDiaryPageId(
      page.id
    )
  }
>
  View connections
</button>

</article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
function LettersScreen({ onShare }: { onShare: (text: string, item: DiarioItem, subtitle?: string) => void }) {
  const { session } = usePrivateDiario();

  const [letters, setLetters] =
    useState<DiarioItem[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [writing, setWriting] =
    useState(false);

  const [title, setTitle] =
    useState("");

  const [body, setBody] =
    useState("");

  const [presentation, setPresentation] =
    useState<"envelope" | "napkin_note" | "hand_delivered_note" | "left_at_home">("envelope");

  const [deliveryLocation, setDeliveryLocation] =
    useState("");

  const [galleryPhotos, setGalleryPhotos] =
    useState<GalleryPhoto[]>([]);

  const [selectedPhotoIds, setSelectedPhotoIds] =
    useState<string[]>([]);

  const [letterPhotosById, setLetterPhotosById] =
    useState<Record<string, GalleryPhoto[]>>({});

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);
  
const [activeLetterId, setActiveLetterId] =
  useState<string | null>(null);

  const [selectedLetterId, setSelectedLetterId] =
  useState<string | null>(null);
  
  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);

    getLetters(session.user.id)
      .then((loadedLetters) => {
        if (!active) return;

        setLetters(loadedLetters);
        setLoading(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load letters:",
          loadError
        );

        setError(
          "The letter drawer could not be opened right now."
        );

        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

  useEffect(() => {
    if (!writing) return;
    let active = true;
    getGalleryPhotos(session.user.id)
      .then((photos) => {
        if (active) setGalleryPhotos(photos);
      })
      .catch((photoError) => {
        console.error("Could not load Gallery photos for a letter:", photoError);
        if (active) setError("Gallery photos could not be loaded for this letter.");
      });
    return () => { active = false; };
  }, [writing, session.user.id]);

  const visibleLetters = letters;

  const loadLetterPhotos = async (letterId: string) => {
    try {
      const photoIds = await getLetterPhotoIds({ userId: session.user.id, letterId });
      if (photoIds.length === 0) {
        setLetterPhotosById((current) => ({ ...current, [letterId]: [] }));
        return;
      }
      const photos = await getGalleryPhotos(session.user.id);
      setLetterPhotosById((current) => ({
        ...current,
        [letterId]: photos.filter((photo) => photoIds.includes(photo.item.id)),
      }));
    } catch (photoError) {
      console.error("Could not load letter photographs:", photoError);
    }
  };

  const saveLetter = async () => {
    if (!body.trim()) return;

    setSaving(true);
    setError(null);

    try {
      const savedLetter =
        await createLetter({
          userId: session.user.id,
          owner: "alloah",
          title,
          body,
          presentation,
          deliveryLocation,
        });

      setLetters((currentLetters) => [
        savedLetter,
        ...currentLetters,
      ]);

      setTitle("");
      setBody("");
      setPresentation("envelope");
      setDeliveryLocation("");
      const photoIdsToAttach = [...selectedPhotoIds];
      setSelectedPhotoIds([]);
      setWriting(false);
      if (photoIdsToAttach.length > 0) {
        try {
          await addPhotosToLetter({
            userId: session.user.id,
            letterId: savedLetter.id,
            photoIds: photoIdsToAttach,
          });
        } catch (attachmentError) {
          console.error("Letter saved, but its photo attachments failed:", attachmentError);
          setError("Your letter was saved, but one or more photos could not be attached. You can try again by editing the letter.");
        }
      }
    } catch (saveError) {
      console.error(
        "Could not save letter:",
        saveError
      );

      setError(
        "Your letter could not be saved. Try again."
      );
    } finally {
      setSaving(false);
    }
  };
const handleOpenLetter = async (
  letter: DiarioItem
) => {
  const alreadyOpen =
    letter.data?.opened === true;

  if (alreadyOpen) {
    const shouldExpand = activeLetterId !== letter.id;
    setActiveLetterId(shouldExpand ? letter.id : null);
    if (shouldExpand) void loadLetterPhotos(letter.id);
    return;
  }

  try {
    const updated =
      await openLetter({
        userId: session.user.id,
        letterId: letter.id,
      });

    setLetters((current) =>
      current.map((item) =>
        item.id === updated.id
          ? updated
          : item
      )
    );

    setActiveLetterId(updated.id);
    void loadLetterPhotos(updated.id);
  } catch (openError) {
    console.error(
      "Could not open letter:",
      openError
    );

    setError(
      "The letter could not be opened."
    );
  }
};

  if (selectedLetterId) {
  return (
    <ConnectedObjectDetailScreen
      itemId={selectedLetterId}
      onOpenRelated={setSelectedLetterId}
      onBack={() => setSelectedLetterId(null)}
    />
  );
}
  
  return (
    <section className="letters-screen letters-live visual-polished">
      <ScreenIntro
        eyebrow="Letters · notes · things easier written"
        title="Letters"
      >
        <p className="intro-copy">
          letters only appear here after someone actually writes or sends one.
        </p>
      </ScreenIntro>

      {writing ? (
        <section className="letters-empty-stage letters-editor">
          <div className="letters-empty-copy">
            <small>
              new letter
            </small>

            <h2>
              Write a letter
            </h2>
          </div>

          <input
            type="text"
            value={title}
            onChange={(event) =>
              setTitle(
                event.target.value
              )
            }
            placeholder="Title"
          />

          <label className="letter-format-field">
            <span>How should this arrive?</span>
            <select value={presentation} onChange={(event) => setPresentation(event.target.value as typeof presentation)}>
              <option value="envelope">A sealed letter</option>
              <option value="napkin_note">A note on a napkin</option>
              <option value="hand_delivered_note">Handed to me</option>
              <option value="left_at_home">Left at home</option>
            </select>
          </label>
          {(presentation === "hand_delivered_note" || presentation === "left_at_home") && (
            <input
              type="text"
              value={deliveryLocation}
              onChange={(event) => setDeliveryLocation(event.target.value)}
              placeholder={presentation === "left_at_home" ? "Where was it left?" : "Where was it handed to you?"}
            />
          )}
          <textarea
            value={body}
            onChange={(event) =>
              setBody(
                event.target.value
              )
            }
            placeholder="Write your letter…"
            rows={12}
            autoFocus
          />
          <section className="letter-photo-picker" aria-label="Attach Gallery photographs">
            <header>
              <strong>Photographs to tuck inside</strong>
              <small>{selectedPhotoIds.length} selected</small>
            </header>
            {galleryPhotos.length === 0 ? (
              <p>Add real photographs to Gallery first, then you can tuck them into this letter.</p>
            ) : (
              <div className="letter-photo-picker-grid">
                {galleryPhotos.map((photo) => {
                  const selected = selectedPhotoIds.includes(photo.item.id);
                  return (
                    <button
                      type="button"
                      key={photo.item.id}
                      className={selected ? "is-selected" : ""}
                      aria-pressed={selected}
                      aria-label={selected ? "Remove photograph from letter" : "Add photograph to letter"}
                      onClick={() => setSelectedPhotoIds((current) =>
                        current.includes(photo.item.id)
                          ? current.filter((id) => id !== photo.item.id)
                          : [...current, photo.item.id]
                      )}
                    >
                      <img src={photo.url} alt="" loading="lazy" />
                      {selected && <span aria-hidden="true">✓</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <div className="diary-editor-actions">
            <button
              type="button"
              onClick={() => {
                setWriting(false);
                setTitle("");
                setBody("");
                setPresentation("envelope");
                setDeliveryLocation("");
                setSelectedPhotoIds([]);
                setError(null);
              }}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="button"
              className="letters-write-button"
              onClick={saveLetter}
              disabled={
                saving ||
                !body.trim()
              }
            >
              {saving
                ? "Saving…"
                : "Keep letter"}
            </button>
          </div>
        </section>
      ) : loading ? (
        <section className="letters-empty-stage">
          <p>
            Opening the letter drawer…
          </p>
        </section>
      ) : visibleLetters.length === 0 ? (
        <div className="letters-empty-stage">
          <div
            className="letters-empty-envelope"
            aria-hidden="true"
          >
            <span className="letters-envelope-flap" />

            <div className="letters-envelope-mark">
              <Mail
                size={23}
                strokeWidth={1.35}
              />
            </div>
          </div>

          <div className="letters-empty-copy">
            <small>
              letter box
            </small>

            <h2>
              No letters here yet.
            </h2>

            <p>
              Write something you want to keep. It becomes part of the letter drawer only after you save it.
            </p>
          </div>

          <button
            type="button"
            className="letters-write-button"
            onClick={() => setWriting(true)}
          >
            <span aria-hidden="true">＋</span>
            Write a letter
          </button>
        </div>
      ) : (
        <section className="letters-drawer letters-drawer-filled">
          <header>
            <div>
              <span>
                saved
              </span>

              <strong>
                Letter drawer
              </strong>
            </div>

            <small>
              {visibleLetters.length}{" "}
              {visibleLetters.length === 1
                ? "letter"
                : "letters"}
            </small>
          </header>

      <div className="letters-saved-list">
  {visibleLetters.map(
    (letter) => {
      const opened =
        letter.data?.opened === true;

      const expanded =
        activeLetterId ===
        letter.id;

      return (
        <article
          key={letter.id}
          className={`letters-saved-item ${
            opened
              ? "is-opened"
              : "is-sealed"
          } ${
            expanded
              ? "is-expanded"
              : ""
          } ${
            letter.data?.presentation === "napkin_note"
              ? "is-napkin-note"
              : letter.data?.presentation === "hand_delivered_note"
                ? "is-hand-delivered-note"
                : letter.data?.presentation === "left_at_home"
                  ? "is-left-at-home"
                  : "is-envelope-letter"
          }`}
        >
          <button
            type="button"
            className="letter-envelope-button"
            onClick={() =>
              handleOpenLetter(
                letter
              )
            }
          >
            <div
              className="letter-envelope-visual"
              aria-hidden="true"
            >
              <span className="letter-envelope-flap" />
              <Mail
                size={22}
                strokeWidth={1.35}
              />
            </div>

            <div className="letter-envelope-copy">
              <small>
                {getLetterPresentationLabel(letter)}
              </small>
              {getLetterDeliveryLocation(letter) && (
                <small className="letter-delivery-location">
                  At: {getLetterDeliveryLocation(letter)}
                </small>
              )}

              <strong>
                {letter.title ??
                  "Untitled letter"}
              </strong>

              <span>
                {opened
                  ? expanded
                    ? "Close letter"
                    : "Open again"
                  : "Tap to open"}
              </span>
            </div>
          </button>

{opened &&
  expanded && (
    <div className="letter-open-content">
      {(letterPhotosById[letter.id] ?? []).length > 0 && (
        <div className="letter-enclosed-photos">
          {(letterPhotosById[letter.id] ?? []).map((photo) => (
            <img key={photo.item.id} src={photo.url} alt="A photograph tucked inside this letter" loading="lazy" />
          ))}
        </div>
      )}
      <p>
        {letter.body}
      </p>

      {letter.event_at && (
        <time
          dateTime={letter.event_at}
        >
          {new Intl.DateTimeFormat(
            "en",
            {
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone:
                "America/Sao_Paulo",
            }
          ).format(
            new Date(
              letter.event_at
            )
          )}
        </time>
      )}

      <button
        type="button"
        className="letter-connected-button"
        onClick={() =>
          setSelectedLetterId(
            letter.id
          )
        }
      >
        View connections
      </button>

      <button
        type="button"
        className="letter-share-to-chat"
        onClick={() => onShare(
          "I wrote you a letter, Dominic. Please read the attached letter and tell me what you think when you are ready.",
          letter,
          "A letter for Dominic"
        )}
      >
        Send this letter to Dominic
      </button>
    </div>
  )}
        </article>
      );
    }
  )}
</div>

          <button
            type="button"
            className="letters-write-button"
            onClick={() => setWriting(true)}
          >
            <span aria-hidden="true">＋</span>
            Write another letter
          </button>
        </section>
      )}

      {error && (
        <p role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
function GalleryScreen() {
  const { session } = usePrivateDiario();

  const [galleryView, setGalleryView] =
    useState<
      "photos" | "albums" | "favorites"
    >("photos");

  const [photos, setPhotos] =
    useState<GalleryPhoto[]>([]);

    const [albums, setAlbums] =
    useState<DiarioItem[]>([]);

  const [creatingAlbum, setCreatingAlbum] =
    useState(false);

  const [albumTitle, setAlbumTitle] =
    useState("");

  const [selectedAlbum, setSelectedAlbum] =
    useState<DiarioItem | null>(null);

  const [albumPhotoIds, setAlbumPhotoIds] =
    useState<string[]>([]);

  const [editingAlbumPhotos, setEditingAlbumPhotos] =
    useState(false);

  const [loadingAlbum, setLoadingAlbum] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [uploading, setUploading] =
    useState(false);

  const [pendingUploadSource, setPendingUploadSource] =
    useState<"device_upload" | "chatgpt">("device_upload");

  const [error, setError] =
    useState<string | null>(null);
  
const [selectedPhotoId, setSelectedPhotoId] =
  useState<string | null>(null);

  const [selectionMode, setSelectionMode] =
    useState(false);

  const [selectedPhotoIds, setSelectedPhotoIds] =
    useState<string[]>([]);

  const [showAlbumPicker, setShowAlbumPicker] =
    useState(false);

  const [bulkAlbumId, setBulkAlbumId] =
    useState("");

  const [bulkAlbumTitle, setBulkAlbumTitle] =
    useState("");

  const [bulkBusy, setBulkBusy] =
    useState(false);

  const [confirmDeletePhotos, setConfirmDeletePhotos] =
    useState(false);

  const [confirmDeleteAlbum, setConfirmDeleteAlbum] =
    useState(false);
  
  const fileInputRef =
    useRef<HTMLInputElement>(null);

    const toggleFavorite = async (
    photo: GalleryPhoto
  ) => {
    const nextFavorite =
      photo.item.data?.favorite !== true;

    try {
      const updatedItem =
        await setGalleryPhotoFavorite({
          userId: session.user.id,
          photo: photo.item,
          favorite: nextFavorite,
        });

      setPhotos((currentPhotos) =>
        currentPhotos.map(
          (currentPhoto) =>
            currentPhoto.item.id ===
            updatedItem.id
              ? {
                  ...currentPhoto,
                  item: updatedItem,
                }
              : currentPhoto
        )
      );
    } catch (favoriteError) {
      console.error(
        "Could not update favorite:",
        favoriteError
      );

      setError(
        "The photo could not be updated. Try again."
      );
    }
  };
  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);

    getGalleryPhotos(
      session.user.id
    )
      .then((loadedPhotos) => {
        if (!active) return;

        setPhotos(loadedPhotos);
        setLoading(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load Gallery:",
          loadError
        );

        setError(
          "The Gallery could not be opened right now."
        );

        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

    useEffect(() => {
    let active = true;

    getGalleryAlbums(
      session.user.id
    )
      .then((loadedAlbums) => {
        if (!active) return;

        setAlbums(loadedAlbums);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load albums:",
          loadError
        );

        setError(
          "The albums could not be opened right now."
        );
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

  const saveAlbum = async () => {
    if (!albumTitle.trim()) {
      return;
    }

    setError(null);

    try {
      const savedAlbum =
        await createGalleryAlbum({
          userId: session.user.id,
          title: albumTitle,
        });

      setAlbums((currentAlbums) => [
        savedAlbum,
        ...currentAlbums,
      ]);

      setAlbumTitle("");
      setCreatingAlbum(false);
    } catch (albumError) {
      console.error(
        "Could not create album:",
        albumError
      );

      setError(
        "The album could not be created. Try again."
      );
    }
  };

  const openAlbum = async (
    album: DiarioItem
  ) => {
    setSelectedAlbum(album);
    setLoadingAlbum(true);
    setEditingAlbumPhotos(false);
    setError(null);

    try {
      const photoIds =
        await getGalleryAlbumPhotoIds({
          userId: session.user.id,
          albumId: album.id,
        });

      setAlbumPhotoIds(photoIds);
    } catch (albumError) {
      console.error(
        "Could not open album:",
        albumError
      );

      setError(
        "The album could not be opened. Try again."
      );
    } finally {
      setLoadingAlbum(false);
    }
  };

  const favoritePhotos =
    photos.filter(
      (photo) =>
        photo.item.data?.favorite === true
    );

  const visiblePhotos =
    galleryView === "favorites"
      ? favoritePhotos
      : photos;

  const viewerPhotos =
    galleryView === "albums" && selectedAlbum
      ? photos.filter((photo) => albumPhotoIds.includes(photo.item.id))
      : visiblePhotos;

  const selectedPhoto =
    photos.find((photo) => photo.item.id === selectedPhotoId) ?? null;

  const navigatePhoto = (direction: "next" | "previous") => {
    if (!selectedPhotoId || viewerPhotos.length < 2) return;
    const currentIndex = viewerPhotos.findIndex((photo) => photo.item.id === selectedPhotoId);
    if (currentIndex < 0) return;
    const offset = direction === "next" ? 1 : -1;
    const nextIndex = (currentIndex + offset + viewerPhotos.length) % viewerPhotos.length;
    setSelectedPhotoId(viewerPhotos[nextIndex].item.id);
  };

  const togglePhotoSelection = (photoId: string) => {
    setSelectionMode(true);
    setSelectedPhotoIds((current) =>
      current.includes(photoId)
        ? current.filter((id) => id !== photoId)
        : [...current, photoId]
    );
  };

  const clearPhotoSelection = () => {
    setSelectedPhotoIds([]);
    setSelectionMode(false);
    setShowAlbumPicker(false);
    setBulkAlbumId("");
    setBulkAlbumTitle("");
  };

  const addSelectedPhotosToAlbum = async () => {
    if (!bulkAlbumId || selectedPhotoIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    setError(null);
    try {
      await Promise.all(selectedPhotoIds.map((photoId) =>
        addPhotoToGalleryAlbum({ userId: session.user.id, albumId: bulkAlbumId, photoId })
      ));
      if (selectedAlbum?.id === bulkAlbumId) {
        setAlbumPhotoIds((current) => Array.from(new Set([...current, ...selectedPhotoIds])));
      }
      clearPhotoSelection();
    } catch (albumError) {
      console.error("Could not add selected photos to album:", albumError);
      setError("The selected photos could not be added to that album. Try again.");
    } finally {
      setBulkBusy(false);
    }
  };

  const createAlbumFromSelectedPhotos = async () => {
    if (!bulkAlbumTitle.trim() || selectedPhotoIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    setError(null);
    try {
      const album = await createGalleryAlbum({ userId: session.user.id, title: bulkAlbumTitle });
      setAlbums((current) => [album, ...current]);
      setBulkAlbumId(album.id);
      try {
        await Promise.all(selectedPhotoIds.map((photoId) =>
          addPhotoToGalleryAlbum({ userId: session.user.id, albumId: album.id, photoId })
        ));
      } catch (attachmentError) {
        console.error("Album created, but some photos were not attached:", attachmentError);
        setError("The album was created. Select it under existing albums and retry adding the selected photos.");
        setGalleryView("albums");
        return;
      }
      clearPhotoSelection();
      setSelectedPhotoId(null);
      setGalleryView("albums");
      await openAlbum(album);
    } catch (albumError) {
      console.error("Could not create album from selected photos:", albumError);
      setError("The album could not be created. Your selected photos remain in Gallery.");
    } finally {
      setBulkBusy(false);
    }
  };

  const archiveSelectedPhotos = async () => {
    if (selectedPhotoIds.length === 0 || bulkBusy) return;
    const ids = [...selectedPhotoIds];
    const selectedItems = photos.filter((photo) => ids.includes(photo.item.id));
    setBulkBusy(true);
    setError(null);
    try {
      await Promise.all(selectedItems.map((photo) =>
        archiveGalleryPhoto({ userId: session.user.id, photo: photo.item })
      ));
      setPhotos((current) => current.filter((photo) => !ids.includes(photo.item.id)));
      if (selectedPhotoId && ids.includes(selectedPhotoId)) setSelectedPhotoId(null);
      clearPhotoSelection();
      setConfirmDeletePhotos(false);
    } catch (archiveError) {
      console.error("Could not archive selected photos:", archiveError);
      setError("Some photos could not be archived. Your originals remain safe; try again.");
    } finally {
      setBulkBusy(false);
    }
  };

  const archiveSelectedAlbum = async () => {
    if (!selectedAlbum || bulkBusy) return;
    setBulkBusy(true);
    setError(null);
    try {
      await archiveGalleryAlbum({ userId: session.user.id, albumId: selectedAlbum.id });
      setAlbums((current) => current.filter((album) => album.id !== selectedAlbum.id));
      setSelectedAlbum(null);
      setAlbumPhotoIds([]);
      setEditingAlbumPhotos(false);
      setConfirmDeleteAlbum(false);
      clearPhotoSelection();
    } catch (albumError) {
      console.error("Could not archive album:", albumError);
      setError("The album could not be removed. The photos have not been deleted.");
    } finally {
      setBulkBusy(false);
    }
  };

  useEffect(() => {
    if (!selectedPhotoId) return;

    const handleViewerKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedPhotoId(null);
      if (event.key === "ArrowRight") navigatePhoto("next");
      if (event.key === "ArrowLeft") navigatePhoto("previous");
    };

    window.addEventListener("keydown", handleViewerKeys);
    return () => window.removeEventListener("keydown", handleViewerKeys);
  }, [selectedPhotoId, galleryView, selectedAlbum?.id, albumPhotoIds, photos]);

  const openGalleryUpload = (source: "device_upload" | "chatgpt") => {
    setPendingUploadSource(source);
    fileInputRef.current?.click();
  };

  const handleFiles =
    async (
      event: React.ChangeEvent<HTMLInputElement>
    ) => {
      const files =
        Array.from(
          event.target.files ?? []
        );

      if (files.length === 0) {
        return;
      }

      setUploading(true);
      setError(null);

      try {
        const uploadedPhotos =
          await Promise.all(
            files.map((file) =>
              uploadGalleryPhoto({
                userId:
                  session.user.id,
                file,
                source: pendingUploadSource,
              })
            )
          );

        setPhotos(
          (currentPhotos) => [
            ...uploadedPhotos,
            ...currentPhotos,
          ]
        );
      } catch (uploadError) {
        console.error(
          "Could not upload Gallery photo:",
          uploadError
        );

        setError(
          "One of the photos could not be added. Try again."
        );
      } finally {
        setUploading(false);
        setPendingUploadSource("device_upload");

        if (
          fileInputRef.current
        ) {
          fileInputRef.current.value =
            "";
        }
      }
    };

  const selectionTools = () => selectionMode ? (
    <>
      <div className="gallery-selection-toolbar" aria-label="Selected photo actions">
        <strong>{selectedPhotoIds.length} selected</strong>
        <button type="button" onClick={() => setShowAlbumPicker((current) => !current)} disabled={selectedPhotoIds.length === 0}>Add to album</button>
        <button type="button" onClick={() => setConfirmDeletePhotos(true)} disabled={selectedPhotoIds.length === 0}>Delete selected</button>
        <button type="button" onClick={clearPhotoSelection}>Done</button>
      </div>
      {showAlbumPicker && (
        <div className="gallery-bulk-album-panel">
          <label>
            <span>Choose an existing album</span>
            <select value={bulkAlbumId} onChange={(event) => setBulkAlbumId(event.target.value)}>
              <option value="">Choose album</option>
              {albums.map((album) => <option key={album.id} value={album.id}>{album.title}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => void addSelectedPhotosToAlbum()} disabled={!bulkAlbumId || bulkBusy}>
            {bulkBusy ? "Adding…" : "Add selected photos"}
          </button>
          <div className="gallery-bulk-new-album">
            <input value={bulkAlbumTitle} onChange={(event) => setBulkAlbumTitle(event.target.value)} placeholder="Or create a new album" />
            <button type="button" onClick={() => void createAlbumFromSelectedPhotos()} disabled={!bulkAlbumTitle.trim() || bulkBusy}>
              Create album with selected
            </button>
          </div>
        </div>
      )}
    </>
  ) : null;

  return (
    <section className="gallery-screen gallery-live visual-polished">
      <ScreenIntro
        eyebrow="Camera roll · albums · favorites"
        title="Gallery"
      >
        <p className="intro-copy">
          only photos that are actually taken, added or kept become part of
          this world.
        </p>
      </ScreenIntro>

      <div
        className="gallery-tabs gallery-live-tabs"
        role="tablist"
        aria-label="Gallery view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={
            galleryView === "photos"
          }
          className={
            galleryView === "photos"
              ? "active"
              : ""
          }
          onClick={() =>
            setGalleryView("photos")
          }
        >
          Photos
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            galleryView === "albums"
          }
          className={
            galleryView === "albums"
              ? "active"
              : ""
          }
          onClick={() =>
            setGalleryView("albums")
          }
        >
          Albums
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            galleryView === "favorites"
          }
          className={
            galleryView ===
            "favorites"
              ? "active"
              : ""
          }
          onClick={() =>
            setGalleryView(
              "favorites"
            )
          }
        >
          Favorites
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={handleFiles}
      />

         {galleryView === "albums" ? (
        selectedAlbum ? (
          <section className="gallery-library">
            <header>
              <div>
                <span>
                  album
                </span>

                <strong>
                  {selectedAlbum.title}
                </strong>
              </div>

              <div className="gallery-album-header-actions">
                <button type="button" onClick={() => { setSelectionMode(true); setSelectedPhotoIds([]); }}>
                  Select photos
                </button>
                <button type="button" onClick={() => setConfirmDeleteAlbum(true)}>
                  Delete album
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAlbum(null);
                    setAlbumPhotoIds([]);
                    setEditingAlbumPhotos(false);
                  }}
                >
                  Back to albums
                </button>
              </div>
            </header>

            {loadingAlbum ? (
              <div className="gallery-empty-stage">
                <p>
                  Opening album…
                </p>
              </div>
            ) : (
              <>
                {selectionTools()}
                <div className="gallery-photo-grid">
                  {photos
                    .filter((photo) =>
                      albumPhotoIds.includes(
                        photo.item.id
                      )
                    )
                    .map((photo) => (
                     <figure
  key={photo.item.id}
  className={selectedPhotoIds.includes(photo.item.id) ? "gallery-photo-item is-selected" : "gallery-photo-item"}
  onClick={() => selectionMode ? togglePhotoSelection(photo.item.id) : setSelectedPhotoId(photo.item.id)}
>
                        <img src={photo.url} alt="Album photograph" loading="lazy" />
                        <button
                          type="button"
                          className="gallery-photo-select-toggle"
                          aria-label={selectedPhotoIds.includes(photo.item.id) ? "Deselect photo" : "Select photo"}
                          aria-pressed={selectedPhotoIds.includes(photo.item.id)}
                          onClick={(event) => { event.stopPropagation(); togglePhotoSelection(photo.item.id); }}
                        >
                          {selectedPhotoIds.includes(photo.item.id) ? "✓" : ""}
                        </button>
                      </figure>
                    ))}
                </div>

                {editingAlbumPhotos ? (
                  <section className="gallery-library">
                    <header>
                      <div>
                        <span>
                          choose photos
                        </span>

                        <strong>
                          Add or remove
                        </strong>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setEditingAlbumPhotos(
                            false
                          )
                        }
                      >
                        Done
                      </button>
                    </header>

                    <div className="gallery-photo-grid">
                      {photos.map((photo) => {
                        const isInAlbum =
                          albumPhotoIds.includes(
                            photo.item.id
                          );

                        return (
                          <button
                            key={photo.item.id}
                            type="button"
                            className={
                              isInAlbum
                                ? "gallery-photo-item active"
                                : "gallery-photo-item"
                            }
                            onClick={async () => {
                              if (!selectedAlbum) {
                                return;
                              }

                              setError(null);

                              try {
                                if (isInAlbum) {
                                  await removePhotoFromGalleryAlbum({
                                    userId:
                                      session.user.id,
                                    albumId:
                                      selectedAlbum.id,
                                    photoId:
                                      photo.item.id,
                                  });

                                  setAlbumPhotoIds(
                                    (
                                      currentIds
                                    ) =>
                                      currentIds.filter(
                                        (id) =>
                                          id !==
                                          photo.item.id
                                      )
                                  );
                                } else {
                                  await addPhotoToGalleryAlbum({
                                    userId:
                                      session.user.id,
                                    albumId:
                                      selectedAlbum.id,
                                    photoId:
                                      photo.item.id,
                                  });

                                  setAlbumPhotoIds(
                                    (
                                      currentIds
                                    ) => [
                                      ...currentIds,
                                      photo.item.id,
                                    ]
                                  );
                                }
                              } catch (
                                albumPhotoError
                              ) {
                                console.error(
                                  "Could not update album photo:",
                                  albumPhotoError
                                );

                                setError(
                                  "The album could not be updated. Try again."
                                );
                              }
                            }}
                          >
                            <img
                              src={photo.url}
                              alt={
                                photo.item.title ??
                                "Gallery photo"
                              }
                              loading="lazy"
                            />

                            <span>
                              {isInAlbum
                                ? "Remove"
                                : "Add"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ) : (
                  <button
                    type="button"
                    className="gallery-add-button"
                    onClick={() =>
                      setEditingAlbumPhotos(
                        true
                      )
                    }
                  >
                    ＋ Add or remove photos
                  </button>
                )}
              </>
            )}
          </section>
        ) : (
        <section className="gallery-library">
          <header>
            <div>
              <span>
                albums
              </span>

              <strong>
                Your albums
              </strong>
            </div>

            <small>
              {albums.length}{" "}
              {albums.length === 1
                ? "album"
                : "albums"}
            </small>
          </header>

          {creatingAlbum ? (
            <div className="gallery-empty-stage">
              <div className="gallery-empty-copy">
                <small>
                  new album
                </small>

                <h2>
                  Name this album
                </h2>
              </div>

              <input
                type="text"
                value={albumTitle}
                onChange={(event) =>
                  setAlbumTitle(
                    event.target.value
                  )
                }
                placeholder="Album name"
                autoFocus
              />

              <div className="diary-editor-actions">
                <button
                  type="button"
                  onClick={() => {
                    setCreatingAlbum(false);
                    setAlbumTitle("");
                  }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="gallery-add-button"
                  onClick={saveAlbum}
                  disabled={
                    !albumTitle.trim()
                  }
                >
                  Create album
                </button>
              </div>
            </div>
          ) : albums.length === 0 ? (
            <div className="gallery-empty-stage">
              <div className="gallery-empty-copy">
                <small>
                  albums
                </small>

                <h2>
                  No albums yet.
                </h2>

                <p>
                  Albums organize real photos without duplicating them.
                </p>
              </div>

              <button
                type="button"
                className="gallery-add-button"
                onClick={() =>
                  setCreatingAlbum(true)
                }
              >
                <span aria-hidden="true">
                  ＋
                </span>
                Create album
              </button>
            </div>
          ) : (
            <>
              <div className="gallery-album-list">
                {albums.map((album) => (
                  <button
                    key={album.id}
                    type="button"
                    className="gallery-album-item"
                    onClick={() =>
                      openAlbum(album)
                    }
                  >
                    <small>
                      album
                    </small>

                    <strong>
                      {album.title}
                    </strong>
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="gallery-add-button"
                onClick={() =>
                  setCreatingAlbum(true)
                }
              >
                <span aria-hidden="true">
                  ＋
                </span>
                Create another album
              </button>
            </>
          )}
        </section>
        )
      ) : loading ? (
        <section className="gallery-empty-stage">
          <p>
            Opening the camera roll…
          </p>
        </section>
      ) : visiblePhotos.length ===
        0 ? (
        <section className="gallery-empty-stage">
          <div
            className="gallery-empty-icon"
            aria-hidden="true"
          >
            <ImageIcon
              size={28}
              strokeWidth={1.25}
            />
          </div>

          <div className="gallery-empty-copy">
            <small>
              {galleryView ===
              "favorites"
                ? "favorites"
                : "camera roll"}
            </small>

            <h2>
              {galleryView ===
              "favorites"
                ? "Nothing favorited yet."
                : "No photos here yet."}
            </h2>

            <p>
              {galleryView ===
              "favorites"
                ? "Photos you choose to favorite will collect here."
                : "Add a real photo from your library. It will be stored privately and become part of this world."}
            </p>
          </div>

          {galleryView ===
            "photos" && (
            <>
              <button
                type="button"
                className="gallery-add-button"
                onClick={() => openGalleryUpload("device_upload")}
                disabled={uploading}
              >
                <span aria-hidden="true">＋</span>
                {uploading ? "Adding…" : "Add photos"}
              </button>
              <button type="button" className="gallery-add-button gallery-add-button-secondary" onClick={() => openGalleryUpload("chatgpt")} disabled={uploading}>
                Import from ChatGPT
              </button>
            </>
          )}
        </section>
      ) : (
        <>
          <section className="gallery-library">
            <header>
              <div>
                <span>
                  library
                </span>

                <strong>
                  {galleryView ===
                  "favorites"
                    ? "Favorites"
                    : "Your photos"}
                </strong>
              </div>

              <div className="gallery-library-header-actions">
                <small>
                  {visiblePhotos.length}{" "}
                  {visiblePhotos.length === 1 ? "photo" : "photos"}
                </small>
                <button type="button" className="gallery-select-button" onClick={() => { setSelectionMode(true); setSelectedPhotoIds([]); }}>
                  Select
                </button>
              </div>
            </header>

            {selectionTools()}
            <div className="gallery-photo-grid">
              {visiblePhotos.map(
                (photo) => (
                <figure
  key={photo.item.id}
  className={selectedPhotoIds.includes(photo.item.id) ? "gallery-photo-item is-selected" : "gallery-photo-item"}
  onClick={() => selectionMode ? togglePhotoSelection(photo.item.id) : setSelectedPhotoId(photo.item.id)}
>
  <div className="gallery-photo-media">
                      <img
                        src={photo.url}
                        alt="Gallery photograph"
                        loading="lazy"
                      />
                      <button
                        type="button"
                        className="gallery-photo-select-toggle"
                        aria-label={selectedPhotoIds.includes(photo.item.id) ? "Deselect photo" : "Select photo"}
                        aria-pressed={selectedPhotoIds.includes(photo.item.id)}
                        onClick={(event) => { event.stopPropagation(); togglePhotoSelection(photo.item.id); }}
                      >
                        {selectedPhotoIds.includes(photo.item.id) ? "✓" : ""}
                      </button>

                      <button
                        type="button"
                        className={
                          photo.item.data
                            ?.favorite === true
                            ? "gallery-favorite-button active"
                            : "gallery-favorite-button"
                        }
                        aria-label={
                          photo.item.data
                            ?.favorite === true
                            ? "Remove from favorites"
                            : "Add to favorites"
                        }
                        aria-pressed={
                          photo.item.data
                            ?.favorite === true
                        }
                    onClick={(event) => {
  event.stopPropagation();

  void toggleFavorite(
    photo
  );
}}
                      >
                        <Heart
                          size={18}
                          fill={
                            photo.item.data
                              ?.favorite === true
                              ? "currentColor"
                              : "none"
                          }
                        />
                      </button>
                    </div>

                    <figcaption>
                      <small>
                        {photo.item
                          .event_at
                          ? new Intl.DateTimeFormat(
                              "en",
                              {
                                day: "numeric",
                                month:
                                  "short",
                                year:
                                  "numeric",
                                timeZone:
                                  "America/Sao_Paulo",
                              }
                            ).format(
                              new Date(
                                photo.item
                                  .event_at
                              )
                            )
                          : "Photo"}
                      </small>
                    </figcaption>
                  </figure>
                )
              )}
            </div>
          </section>

          {galleryView ===
            "photos" && (
            <>
              <button
                type="button"
                className="gallery-add-button"
                onClick={() => openGalleryUpload("device_upload")}
                disabled={uploading}
              >
                <span aria-hidden="true">＋</span>
                {uploading ? "Adding…" : "Add more photos"}
              </button>
              <button type="button" className="gallery-add-button gallery-add-button-secondary" onClick={() => openGalleryUpload("chatgpt")} disabled={uploading}>
                Import from ChatGPT
              </button>
            </>
          )}
        </>
      )}

      {error && (
        <p role="alert">
          {error}
        </p>
      )}

      {selectedPhoto && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Photograph viewer"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedPhotoId(null);
            }
          }}
        >
          <button
            type="button"
            className="gallery-lightbox-close"
            aria-label="Close photograph"
            onClick={() => setSelectedPhotoId(null)}
          >
            ×
          </button>

          <div
            className="gallery-lightbox-frame"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="gallery-viewer-controls">
              <button
                type="button"
                className={selectedPhotoIds.includes(selectedPhoto.item.id) ? "gallery-viewer-select active" : "gallery-viewer-select"}
                aria-pressed={selectedPhotoIds.includes(selectedPhoto.item.id)}
                onClick={() => togglePhotoSelection(selectedPhoto.item.id)}
              >
                {selectedPhotoIds.includes(selectedPhoto.item.id) ? "✓ Selected" : "Select"}
              </button>
              <div>
                <button type="button" aria-label="Previous photo" disabled={viewerPhotos.length < 2} onClick={() => navigatePhoto("previous")}>‹</button>
                <button type="button" aria-label="Next photo" disabled={viewerPhotos.length < 2} onClick={() => navigatePhoto("next")}>›</button>
              </div>
            </div>
            <GalleryPinchImage
              src={selectedPhoto.url}
              alt={selectedPhoto.item.title ?? "A photograph from our gallery"}
              onSwipe={navigatePhoto}
            />
            <div className="gallery-lightbox-caption">
              {selectedPhoto.item.title ?? "A moment we kept"}
              {typeof selectedPhoto.item.data?.source_label === "string" && <small>{selectedPhoto.item.data.source_label}</small>}
              <small>
                {selectedPhoto.item.event_at
                  ? new Intl.DateTimeFormat("en", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "America/Sao_Paulo",
                    }).format(new Date(selectedPhoto.item.event_at))
                  : "From our gallery"}
              </small>
            </div>
            {selectionMode && selectedPhotoIds.length > 0 && (
              <div className="gallery-viewer-bulk-actions">
                <strong>{selectedPhotoIds.length} selected</strong>
                <button type="button" onClick={() => setShowAlbumPicker((current) => !current)}>Add to album</button>
                <button type="button" onClick={() => setConfirmDeletePhotos(true)}>Remove selected</button>
                <button type="button" onClick={clearPhotoSelection}>Done</button>
              </div>
            )}
            {showAlbumPicker && (
              <div className="gallery-viewer-album-picker">
                <select value={bulkAlbumId} onChange={(event) => setBulkAlbumId(event.target.value)}>
                  <option value="">Choose existing album</option>
                  {albums.map((album) => <option key={album.id} value={album.id}>{album.title}</option>)}
                </select>
                <button type="button" onClick={() => void addSelectedPhotosToAlbum()} disabled={!bulkAlbumId || bulkBusy}>Add selected</button>
                <input value={bulkAlbumTitle} onChange={(event) => setBulkAlbumTitle(event.target.value)} placeholder="Or create a new album" />
                <button type="button" onClick={() => void createAlbumFromSelectedPhotos()} disabled={!bulkAlbumTitle.trim() || bulkBusy}>Create album with selected</button>
              </div>
            )}
          </div>
        </div>
      )}

      {confirmDeletePhotos && (
        <div className="gallery-confirm-overlay" role="alertdialog" aria-modal="true" aria-labelledby="gallery-delete-photos-title">
          <div className="gallery-confirm-card">
            <small>gallery</small>
            <h2 id="gallery-delete-photos-title">Remove {selectedPhotoIds.length} {selectedPhotoIds.length === 1 ? "photo" : "photos"}?</h2>
            <p>The photos will leave this Gallery view. Original files and their related memories or records will be kept safely.</p>
            <div>
              <button type="button" onClick={() => setConfirmDeletePhotos(false)} disabled={bulkBusy}>Cancel</button>
              <button type="button" onClick={() => void archiveSelectedPhotos()} disabled={bulkBusy}>
                {bulkBusy ? "Removing…" : "Remove photos"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteAlbum && selectedAlbum && (
        <div className="gallery-confirm-overlay" role="alertdialog" aria-modal="true" aria-labelledby="gallery-delete-album-title">
          <div className="gallery-confirm-card">
            <small>album</small>
            <h2 id="gallery-delete-album-title">Delete “{selectedAlbum.title}”?</h2>
            <p>Only this album and its organization links will be removed. Your original photos stay in Gallery.</p>
            <div>
              <button type="button" onClick={() => setConfirmDeleteAlbum(false)} disabled={bulkBusy}>Cancel</button>
              <button type="button" onClick={() => void archiveSelectedAlbum()} disabled={bulkBusy}>
                {bulkBusy ? "Removing…" : "Delete album"}
              </button>
            </div>
          </div>
        </div>
      )}
  
    </section>
  );
}

const referenceSubjects: {
  id: VisualReferenceSubject;
  label: string;
  note: string;
}[] = [
  {
    id: "alloah",
    label: "Alloah",
    note: "your face, body, mood, details",
  },
  {
    id: "dominic",
    label: "Dominic",
    note: "his face, style, expressions",
  },
  {
    id: "couple",
    label: "Couple",
    note: "poses and chemistry together",
  },
  {
    id: "pose",
    label: "Pose",
    note: "specific body language",
  },
  {
    id: "style",
    label: "Style",
    note: "vintage, camera, lighting",
  },
  {
    id: "place",
    label: "Place",
    note: "NY, apartment, cafés, streets",
  },
  {
    id: "wardrobe",
    label: "Wardrobe",
    note: "clothes and looks",
  },
  {
    id: "mood",
    label: "Mood",
    note: "atmosphere and emotion",
  },
];

function ReferencesScreen() {
  const { session } = usePrivateDiario();

  const [subject, setSubject] =
    useState<VisualReferenceSubject>("alloah");

  const [references, setReferences] =
    useState<VisualReferenceWithUrl[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [uploading, setUploading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [title, setTitle] =
    useState("");

  const [description, setDescription] =
    useState("");

  const fileInputRef =
    useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);

    getVisualReferences({
      userId: session.user.id,
      subject,
    })
      .then((loadedReferences) => {
        if (!active) return;

        setReferences(loadedReferences);
        setLoading(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load references:",
          loadError
        );

        setError(
          "The references could not be opened right now."
        );

        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id, subject]);

  async function handleReferenceUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      const createdReference =
        await createVisualReference({
          userId: session.user.id,
          file,
          subject,
          title,
          description,
        });

      setReferences((current) => [
        createdReference,
        ...current,
      ]);

      setTitle("");
      setDescription("");
      
} catch (uploadError) {
  console.error(
    "Could not upload reference:",
    uploadError
  );

  const message =
    uploadError instanceof Error
      ? uploadError.message
      : typeof uploadError === "object" &&
          uploadError !== null &&
          "message" in uploadError
        ? String(
            (uploadError as { message?: unknown })
              .message
          )
        : JSON.stringify(uploadError);

  setError(
    `Upload failed: ${message}`
  );
}
    finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function toggleReferenceFavorite(
    item: VisualReferenceWithUrl
  ) {
    const nextFavorite =
      item.reference.is_favorite !== true;

    try {
      const updatedReference =
        await setVisualReferenceFavorite({
          userId: session.user.id,
          referenceId: item.reference.id,
          favorite: nextFavorite,
        });

      setReferences((current) =>
        current.map((currentItem) =>
          currentItem.reference.id ===
          item.reference.id
            ? {
                ...currentItem,
                reference: updatedReference,
              }
            : currentItem
        )
      );
    } catch (favoriteError) {
      console.error(
        "Could not favorite reference:",
        favoriteError
      );

      setError(
        "This reference could not be updated."
      );
    }
  }

  const activeSubject =
    referenceSubjects.find(
      (item) => item.id === subject
    );

  return (
    <section className="references-screen">
      <ScreenIntro
        eyebrow="visual canon"
        title="References"
      >
        <p>
          Save the images that define how
          Alloah, Dominic, places, poses,
          outfits and the world should look.
        </p>
      </ScreenIntro>

      <div className="reference-subject-strip">
        {referenceSubjects.map((item) => (
          <button
            key={item.id}
            type="button"
            className={
              subject === item.id
                ? "active"
                : ""
            }
            onClick={() =>
              setSubject(item.id)
            }
          >
            <strong>
              {item.label}
            </strong>

            <small>
              {item.note}
            </small>
          </button>
        ))}
      </div>

      <section className="reference-upload-card">
        <div>
          <small>
            current board
          </small>

          <h2>
            {activeSubject?.label ??
              "References"}
          </h2>

          <p>
            {activeSubject?.note}
          </p>
        </div>

        <input
          value={title}
          onChange={(event) =>
            setTitle(event.target.value)
          }
          placeholder="Reference title"
        />

        <textarea
          value={description}
          onChange={(event) =>
            setDescription(
              event.target.value
            )
          }
          placeholder="Notes: lighting, pose, mood, details..."
        />

        <Button
          type="button"
          onClick={() =>
            fileInputRef.current?.click()
          }
          disabled={uploading}
        >
          <ImageIcon />
          {uploading
            ? "Uploading..."
            : "Upload reference"}
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={handleReferenceUpload}
        />
      </section>

      {error && (
        <p className="form-error">
          {error}
        </p>
      )}

      {loading ? (
        <p className="empty-copy">
          loading references...
        </p>
      ) : references.length === 0 ? (
        <section className="empty-state-card">
          <ImageIcon />

          <h2>
            No references yet.
          </h2>

          <p>
            Upload the first image for this
            board. This is what future
            realistic photos will learn from.
          </p>
        </section>
      ) : (
        <div className="reference-grid">
          {references.map((item) => (
            <article
              key={item.reference.id}
              className="reference-card"
            >
              <img
                src={item.url}
                alt={
                  item.reference.title ??
                  "Visual reference"
                }
              />

              <div>
                <strong>
                  {item.reference.title ??
                    "Untitled reference"}
                </strong>

                {item.reference.description && (
                  <p>
                    {
                      item.reference
                        .description
                    }
                  </p>
                )}

                <button
                  type="button"
                  className={
                    item.reference.is_favorite
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    void toggleReferenceFavorite(
                      item
                    )
                  }
                >
                  <Heart
                    size={16}
                    fill={
                      item.reference
                        .is_favorite
                        ? "currentColor"
                        : "none"
                    }
                  />

                  {item.reference.is_favorite
                    ? "Favorite"
                    : "Mark favorite"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function WardrobeScreen() {
  const { session } = usePrivateDiario();

  const [wardrobeOwner, setWardrobeOwner] =
    useState<
      "mine" | "dominic"
    >("mine");

  const [wardrobeView, setWardrobeView] =
    useState<
      "closet" | "looks"
    >("closet");

  const [
    selectedWardrobeObjectId,
    setSelectedWardrobeObjectId,
  ] = useState<string | null>(null);

  const [wardrobeItems, setWardrobeItems] =
    useState<DiarioItem[]>([]);

  const [savedLooks, setSavedLooks] =
    useState<DiarioItem[]>([]);

  const [loadingWardrobe, setLoadingWardrobe] =
    useState(true);

  const [wardrobeError, setWardrobeError] =
    useState<string | null>(null);

  const [addingClothing, setAddingClothing] =
    useState(false);

  const [addingLook, setAddingLook] =
    useState(false);

  const [clothingName, setClothingName] =
    useState("");

  const [clothingCategory, setClothingCategory] =
    useState("top");

  const [clothingNote, setClothingNote] =
    useState("");

  const [lookName, setLookName] =
    useState("");

  const [lookNote, setLookNote] =
    useState("");

  const [
  selectedLookClothingIds,
  setSelectedLookClothingIds,
] = useState<string[]>([]);

const [
  lookClothingByLookId,
  setLookClothingByLookId,
] = useState<
  Record<string, string[]>
>({});
  
  useEffect(() => {
    let active = true;

    setLoadingWardrobe(true);
    setWardrobeError(null);

    Promise.all([
      getWardrobeItems(
        session.user.id
      ),
      getLooks(
        session.user.id
      ),
    ])
      .then(
        ([
          loadedClothing,
          loadedLooks,
        ]) => {
          if (!active) return;

          setWardrobeItems(
            loadedClothing
          );

          setSavedLooks(
            loadedLooks
          );

          setLoadingWardrobe(
            false
          );
        }
      )
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load Wardrobe:",
          loadError
        );

        setWardrobeError(
          "The wardrobe could not be opened."
        );

        setLoadingWardrobe(
          false
        );
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);
useEffect(() => {
  let active = true;

  const loadLookClothing =
    async () => {
      if (
        savedLooks.length === 0
      ) {
        setLookClothingByLookId({});
        return;
      }

      try {
        const entries =
          await Promise.all(
            savedLooks.map(
              async (look) => {
                const ids =
                  await getLookClothingIds({
                    userId:
                      session.user.id,
                    lookId: look.id,
                  });

                return [
                  look.id,
                  ids,
                ] as const;
              }
            )
          );

        if (!active) return;

        setLookClothingByLookId(
          Object.fromEntries(entries)
        );
      } catch (loadError) {
        console.error(
          "Could not load look clothing:",
          loadError
        );
      }
    };

  void loadLookClothing();

  return () => {
    active = false;
  };
}, [
  savedLooks,
  session.user.id,
]);
  const dbOwner =
    wardrobeOwner === "mine"
      ? "alloah"
      : "dominic";

  const visibleItems =
    wardrobeItems.filter(
      (item) =>
        item.owner === dbOwner
    );

  const visibleLooks =
    savedLooks.filter(
      (look) =>
        look.owner === dbOwner
    );

  const saveClothing = async () => {
    if (!clothingName.trim()) {
      return;
    }

    setWardrobeError(null);

    try {
      const savedItem =
        await createClothing({
          userId: session.user.id,
          owner: dbOwner,
          title: clothingName,
          category:
            clothingCategory,
          note:
            clothingNote,
        });

      setWardrobeItems(
        (currentItems) => [
          savedItem,
          ...currentItems,
        ]
      );

      setClothingName("");
      setClothingCategory(
        "top"
      );
      setClothingNote("");
      setAddingClothing(false);
    } catch (saveError) {
      console.error(
        "Could not save clothing:",
        saveError
      );

      setWardrobeError(
        "The clothing item could not be saved."
      );
    }
  };

  const saveLook = async () => {
    if (!lookName.trim()) {
      return;
    }

    setWardrobeError(null);

    try {
      const savedLook =
        await createLook({
          userId: session.user.id,
          owner: dbOwner,
          title: lookName,
          note:
            lookNote,
        });

      await Promise.all(
  selectedLookClothingIds.map(
    (clothingId) =>
      addClothingToLook({
        userId: session.user.id,
        lookId: savedLook.id,
        clothingId,
      })
  )
);

setLookClothingByLookId(
  (current) => ({
    ...current,
    [savedLook.id]:
      selectedLookClothingIds,
  })
);
      
      setSavedLooks(
        (currentLooks) => [
          savedLook,
          ...currentLooks,
        ]
      );

  setLookName("");
setLookNote("");
setSelectedLookClothingIds([]);
setAddingLook(false);
    } catch (saveError) {
      console.error(
        "Could not save look:",
        saveError
      );

      setWardrobeError(
        "The look could not be saved."
      );
    }
  };

  if (selectedWardrobeObjectId) {
    return (
      <ConnectedObjectDetailScreen
        itemId={selectedWardrobeObjectId}
        onOpenRelated={
          setSelectedWardrobeObjectId
        }
        onBack={() =>
          setSelectedWardrobeObjectId(
            null
          )
        }
      />
    );
  }

  return (
    <section className="wardrobe-screen wardrobe-live">
      <ScreenIntro
        eyebrow="Clothes · looks · getting ready"
        title="Wardrobe"
      >
        <p className="intro-copy">
          clothes belong to the person who owns them.
          Looks only become part of the world after
          they are actually kept.
        </p>
      </ScreenIntro>

      <div
        className="wardrobe-owner-tabs"
        role="tablist"
        aria-label="Wardrobe owner"
      >
        <button
          type="button"
          role="tab"
          aria-selected={
            wardrobeOwner === "mine"
          }
          className={
            wardrobeOwner === "mine"
              ? "active"
              : ""
          }
          onClick={() =>
            setWardrobeOwner("mine")
          }
        >
          Mine
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            wardrobeOwner === "dominic"
          }
          className={
            wardrobeOwner === "dominic"
              ? "active"
              : ""
          }
          onClick={() =>
            setWardrobeOwner(
              "dominic"
            )
          }
        >
          Dominic
        </button>
      </div>

      <div
        className="wardrobe-view-tabs"
        role="tablist"
        aria-label="Wardrobe view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={
            wardrobeView === "closet"
          }
          className={
            wardrobeView === "closet"
              ? "active"
              : ""
          }
          onClick={() =>
            setWardrobeView(
              "closet"
            )
          }
        >
          Closet
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            wardrobeView === "looks"
          }
          className={
            wardrobeView === "looks"
              ? "active"
              : ""
          }
          onClick={() =>
            setWardrobeView(
              "looks"
            )
          }
        >
          Looks
        </button>
      </div>

      {loadingWardrobe ? (
        <section className="wardrobe-empty">
          <p>
            Opening the wardrobe…
          </p>
        </section>
      ) : wardrobeView ===
        "closet" ? (
        <section className="wardrobe-closet">
          <header>
            <div>
              <span>
                closet
              </span>

              <strong>
                {wardrobeOwner ===
                "mine"
                  ? "My clothes"
                  : "Dominic's clothes"}
              </strong>
            </div>

            <small>
              {visibleItems.length}{" "}
              {visibleItems.length ===
              1
                ? "item"
                : "items"}
            </small>
          </header>

          {addingClothing ? (
            <div className="wardrobe-empty">
              <small>
                new clothing
              </small>

              <h2>
                Add clothing
              </h2>

              <input
                type="text"
                value={clothingName}
                onChange={(event) =>
                  setClothingName(
                    event.target.value
                  )
                }
                placeholder="Name"
                autoFocus
              />

              <select
                value={
                  clothingCategory
                }
                onChange={(event) =>
                  setClothingCategory(
                    event.target.value
                  )
                }
              >
                <option value="top">
                  Top
                </option>

                <option value="bottom">
                  Bottom
                </option>

                <option value="dress">
                  Dress
                </option>

                <option value="outerwear">
                  Outerwear
                </option>

                <option value="shoes">
                  Shoes
                </option>

                <option value="accessory">
                  Accessory
                </option>

                <option value="other">
                  Other
                </option>
              </select>

              <textarea
                value={clothingNote}
                onChange={(event) =>
                  setClothingNote(
                    event.target.value
                  )
                }
                placeholder="A note about it…"
                rows={4}
              />

              <div className="diary-editor-actions">
                <button
                  type="button"
                  onClick={() => {
                    setAddingClothing(
                      false
                    );
                    setClothingName("");
                    setClothingCategory(
                      "top"
                    );
                    setClothingNote("");
                  }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="wardrobe-add-button"
                  disabled={
                    !clothingName.trim()
                  }
                  onClick={
                    saveClothing
                  }
                >
                  Save clothing
                </button>
              </div>
            </div>
          ) : visibleItems.length ===
            0 ? (
            <div className="wardrobe-empty">
              <div
                className="wardrobe-empty-icon"
                aria-hidden="true"
              >
                <Shirt
                  size={27}
                  strokeWidth={1.3}
                />
              </div>

              <small>
                empty wardrobe
              </small>

              <h2>
                No clothes added yet.
              </h2>

              <p>
                Real clothes can be added
                here over time.
              </p>

              <button
                type="button"
                className="wardrobe-add-button"
                onClick={() =>
                  setAddingClothing(
                    true
                  )
                }
              >
                <span aria-hidden="true">
                  ＋
                </span>

                Add clothing
              </button>
            </div>
          ) : (
            <>
              <div className="wardrobe-item-grid">
                {visibleItems.map(
                  (item) => {
                    const category =
                      typeof item.data
                        ?.category ===
                      "string"
                        ? item.data
                            .category
                        : "other";

                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="wardrobe-item"
                        onClick={() =>
                          setSelectedWardrobeObjectId(
                            item.id
                          )
                        }
                      >
                        <div
                          className="wardrobe-item-image"
                          aria-hidden="true"
                        >
                          <Shirt
                            size={23}
                            strokeWidth={
                              1.25
                            }
                          />
                        </div>

                        <span>
                          <strong>
                            {item.title ??
                              "Untitled"}
                          </strong>

                          <small>
                            {category}
                          </small>

                          {item.body && (
                            <small>
                              {item.body}
                            </small>
                          )}
                        </span>
                      </button>
                    );
                  }
                )}
              </div>

              <button
                type="button"
                className="wardrobe-add-button"
                onClick={() =>
                  setAddingClothing(
                    true
                  )
                }
              >
                <span aria-hidden="true">
                  ＋
                </span>

                Add clothing
              </button>
            </>
          )}
        </section>
      ) : (
        <section className="wardrobe-looks">
          <header>
            <div>
              <span>
                saved looks
              </span>

              <strong>
                {wardrobeOwner ===
                "mine"
                  ? "My looks"
                  : "Dominic's looks"}
              </strong>
            </div>

            <small>
              {visibleLooks.length}{" "}
              {visibleLooks.length ===
              1
                ? "look"
                : "looks"}
            </small>
          </header>

          {addingLook ? (
            <div className="wardrobe-look-empty">
              <small>
                new look
              </small>

              <h2>
                Keep a look
              </h2>

              <input
                type="text"
                value={lookName}
                onChange={(event) =>
                  setLookName(
                    event.target.value
                  )
                }
                placeholder="Look name"
                autoFocus
              />

              <textarea
                value={lookNote}
                onChange={(event) =>
                  setLookNote(
                    event.target.value
                  )
                }
                placeholder="What is this look for?"
                rows={4}
              />
<div className="wardrobe-item-grid">
  {visibleItems.map((item) => {
    const selected =
      selectedLookClothingIds.includes(
        item.id
      );

    return (
      <button
        key={item.id}
        type="button"
        className={
          selected
            ? "wardrobe-item active"
            : "wardrobe-item"
        }
        onClick={() =>
          setSelectedLookClothingIds(
            (current) =>
              current.includes(
                item.id
              )
                ? current.filter(
                    (id) =>
                      id !== item.id
                  )
                : [
                    ...current,
                    item.id,
                  ]
          )
        }
      >
        <Shirt
          size={20}
          strokeWidth={1.3}
        />

        <span>
          <strong>
            {item.title ??
              "Untitled"}
          </strong>

          <small>
            {selected
              ? "Selected"
              : "Add to look"}
          </small>
        </span>
      </button>
    );
  })}
</div>
              <div className="diary-editor-actions">
                <button
                  type="button"
onClick={() => {
  setAddingLook(false);
  setLookName("");
  setLookNote("");
  setSelectedLookClothingIds([]);
}}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="wardrobe-create-look"
                  disabled={
                    !lookName.trim()
                  }
                  onClick={
                    saveLook
                  }
                >
                  Keep look
                </button>
              </div>
            </div>
          ) : visibleLooks.length ===
            0 ? (
            <div className="wardrobe-look-empty">
              <ImageIcon
                size={24}
                strokeWidth={1.3}
              />

              <p>
                No looks kept yet.
              </p>

              <small>
                A look only becomes part
                of the world after you
                choose to keep it.
              </small>

              <button
                type="button"
                className="wardrobe-create-look"
                onClick={() =>
                  setAddingLook(
                    true
                  )
                }
              >
                <span aria-hidden="true">
                  ＋
                </span>

                Create a look
              </button>
            </div>
          ) : (
            <>
              <div className="wardrobe-look-list">
   {visibleLooks.map(
  (look) => {
    const clothingIds =
      lookClothingByLookId[
        look.id
      ] ?? [];

    const clothing =
      wardrobeItems.filter(
        (item) =>
          clothingIds.includes(
            item.id
          )
      );

    return (
      <button
        key={look.id}
        type="button"
        className="wardrobe-look"
        onClick={() =>
          setSelectedWardrobeObjectId(
            look.id
          )
        }
      >
        <div>
          <span>
            saved look
          </span>

          <strong>
            {look.title ??
              "Untitled look"}
          </strong>

          {look.body && (
            <small>
              {look.body}
            </small>
          )}

          <small>
            {clothing.length === 0
              ? "No clothing attached"
              : clothing
                  .map(
                    (item) =>
                      item.title ??
                      "Untitled"
                  )
                  .join(" · ")}
          </small>
        </div>
      </button>
    );
  }
)}
              </div>

              <button
                type="button"
                className="wardrobe-create-look"
                onClick={() =>
                  setAddingLook(
                    true
                  )
                }
              >
                <span aria-hidden="true">
                  ＋
                </span>

                Create a look
              </button>
            </>
          )}
        </section>
      )}

      {wardrobeError && (
        <p role="alert">
          {wardrobeError}
        </p>
      )}

      <section className="wardrobe-date-link">
        <CalendarIcon
          size={19}
          strokeWidth={1.35}
        />

        <div>
          <strong>
            Getting ready for a Date
          </strong>

          <p>
            A saved look can later be attached
            to a planned Date without duplicating
            the clothing it refers to.
          </p>
        </div>
      </section>

      <section className="wardrobe-rule">
        <p>
          Clothes are owned items. Looks are
          combinations or references. Keeping a
          look never creates duplicate clothing.
        </p>
      </section>
    </section>
  );
}
function PlacesScreen() {
  const {
    session,
  } =
    usePrivateDiario();

  const [
    placeView,
    setPlaceView,
  ] =
    useState<
      | "all"
      | "saved"
      | "visited"
    >("all");

  const [
    places,
    setPlaces,
  ] =
    useState<
      DiarioItem[]
    >([]);

  const [
    selectedPlaceId,
    setSelectedPlaceId,
  ] =
    useState<
      string | null
    >(null);

  const [
    connectionDetailId,
    setConnectionDetailId,
  ] =
    useState<
      string | null
    >(null);

  const [
    loadingPlaces,
    setLoadingPlaces,
  ] =
    useState(true);

  const [
    placeError,
    setPlaceError,
  ] =
    useState<
      string | null
    >(null);

  const [
    addingPlace,
    setAddingPlace,
  ] =
    useState(false);

  const [
    placeName,
    setPlaceName,
  ] =
    useState("");

  const [
    placeNeighborhood,
    setPlaceNeighborhood,
  ] =
    useState("");

  const [
    placeType,
    setPlaceType,
  ] =
    useState("place");

  const [
    placeStatus,
    setPlaceStatus,
  ] =
    useState<
      | "saved"
      | "visited"
    >("saved");

  const [
    placeNote,
    setPlaceNote,
  ] =
    useState("");

  const [
    editingPlace,
    setEditingPlace,
  ] =
    useState(false);

  const [
    editPlaceName,
    setEditPlaceName,
  ] =
    useState("");

  const [
    editNeighborhood,
    setEditNeighborhood,
  ] =
    useState("");

  const [
    editPlaceType,
    setEditPlaceType,
  ] =
    useState("place");

  const [
    editPlaceNote,
    setEditPlaceNote,
  ] =
    useState("");

  const [
    linkedDates,
    setLinkedDates,
  ] =
    useState<
      DiarioItem[]
    >([]);

  const [
    dateChoices,
    setDateChoices,
  ] =
    useState<
      DiarioItem[]
    >([]);

  const [
    editingDates,
    setEditingDates,
  ] =
    useState(false);

  const [
    loadingPlaceDates,
    setLoadingPlaceDates,
  ] =
    useState(false);

  const [
    savingPlace,
    setSavingPlace,
  ] =
    useState(false);

  const selectedPlace =
    places.find(
      (
        place
      ) =>
        place.id ===
        selectedPlaceId
    ) ??
    null;

  useEffect(() => {
  const openInList = (
    event: Event
  ) => {
    const placeId = (
      event as CustomEvent<{
        placeId?: string;
      }>
    ).detail?.placeId;

    if (!placeId) {
      return;
    }

    setSelectedPlaceId(
      placeId
    );

    setEditingPlace(
      false
    );

    setEditingDates(
      false
    );

    setAddingPlace(
      false
    );
  };

  window.addEventListener(
    PLACE_LIST_OPEN_EVENT,
    openInList
  );

  return () => {
    window.removeEventListener(
      PLACE_LIST_OPEN_EVENT,
      openInList
    );
  };
}, []);

  const statusOf = (
    place:
      DiarioItem
  ):
    | "saved"
    | "visited" => {
    return place.data
      ?.placeStatus ===
      "visited"
      ? "visited"
      : "saved";
  };

  const replacePlace = (
    updated:
      DiarioItem
  ) => {
    setPlaces(
      (
        current
      ) =>
        current.map(
          (
            place
          ) =>
            place.id ===
            updated.id
              ? updated
              : place
        )
    );
  };

  const refreshPlaces =
    async () => {
      setLoadingPlaces(
        true
      );

      setPlaceError(
        null
      );

      try {
        const loaded =
          await getPlaces(
            session.user.id
          );

        setPlaces(
          loaded.filter((place) => !place.data?.world?.catalogId)
        );
      } catch (
        loadError
      ) {
        console.error(
          "Could not load Places:",
          loadError
        );

        setPlaceError(
          "Places could not be opened."
        );
      } finally {
        setLoadingPlaces(
          false
        );
      }
    };

  const refreshPlaceDates =
    async (
      placeId:
        string
    ) => {
      setLoadingPlaceDates(
        true
      );

      try {
        const {
          getPlaceDates,
          getPlaceDateCandidates,
        } =
          await import(
            "@/lib/place-flow"
          );

        const [
          connected,
          candidates,
        ] =
          await Promise.all([
            getPlaceDates({
              userId:
                session.user.id,

              placeId,
            }),

            getPlaceDateCandidates(
              session.user.id
            ),
          ]);

        setLinkedDates(
          connected.map(
            (
              item
            ) =>
              item.date
          )
        );

        setDateChoices(
          candidates
        );
      } catch (
        loadError
      ) {
        console.error(
          "Could not load Place Dates:",
          loadError
        );

        setPlaceError(
          "Dates connected to this place could not be opened."
        );
      } finally {
        setLoadingPlaceDates(
          false
        );
      }
    };

  useEffect(() => {
    void refreshPlaces();
  }, [
    session.user.id,
  ]);

  useEffect(() => {
    if (
      !selectedPlaceId
    ) {
      setLinkedDates(
        []
      );

      setDateChoices(
        []
      );

      return;
    }

    void refreshPlaceDates(
      selectedPlaceId
    );
  }, [
    selectedPlaceId,
    session.user.id,
  ]);

  const visiblePlaces =
    placeView ===
    "all"
      ? places
      : places.filter(
          (
            place
          ) =>
            statusOf(
              place
            ) ===
            placeView
        );

  const resetNewPlace =
    () => {
      setAddingPlace(
        false
      );

      setPlaceName(
        ""
      );

      setPlaceNeighborhood(
        ""
      );

      setPlaceType(
        "place"
      );

      setPlaceStatus(
        "saved"
      );

      setPlaceNote(
        ""
      );
    };

  const savePlace =
    async () => {
      if (
        !placeName.trim()
      ) {
        return;
      }

      setSavingPlace(
        true
      );

      setPlaceError(
        null
      );

      try {
        const savedPlace =
          await createPlace({
            userId:
              session.user.id,

            title:
              placeName,

            neighborhood:
              placeNeighborhood,

            placeType,

            placeStatus,

            note:
              placeNote,
          });

        setPlaces(
          (
            current
          ) => [
            savedPlace,
            ...current,
          ]
        );

        resetNewPlace();

        setSelectedPlaceId(
          savedPlace.id
        );
      } catch (
        saveError
      ) {
        console.error(
          "Could not save place:",
          saveError
        );

        setPlaceError(
          "The place could not be saved."
        );
      } finally {
        setSavingPlace(
          false
        );
      }
    };

  const markAsVisited =
    async (
      place:
        DiarioItem
    ) => {
      setSavingPlace(
        true
      );

      setPlaceError(
        null
      );

      try {
        const updatedPlace =
          await markPlaceAsVisited({
            userId:
              session.user.id,

            place,
          });

        replacePlace(
          updatedPlace
        );
      } catch (
        updateError
      ) {
        console.error(
          "Could not mark place as visited:",
          updateError
        );

        setPlaceError(
          "The place could not be marked as visited."
        );
      } finally {
        setSavingPlace(
          false
        );
      }
    };

  const beginEditPlace =
    (
      place:
        DiarioItem
    ) => {
      setEditPlaceName(
        place.title ??
        ""
      );

      setEditNeighborhood(
        typeof place
          .data
          ?.neighborhood ===
        "string"
          ? place
              .data
              .neighborhood
          : ""
      );

      setEditPlaceType(
        typeof place
          .data
          ?.placeType ===
        "string"
          ? place
              .data
              .placeType
          : "place"
      );

      setEditPlaceNote(
        place.body ??
        ""
      );

      setEditingPlace(
        true
      );
    };

  const savePlaceEdit =
    async () => {
      if (
        !selectedPlace
      ) {
        return;
      }

      setSavingPlace(
        true
      );

      setPlaceError(
        null
      );

      try {
        const {
          updatePlaceDetails,
        } =
          await import(
            "@/lib/place-flow"
          );

        const updatedPlace =
          await updatePlaceDetails({
            userId:
              session.user.id,

            place:
              selectedPlace,

            title:
              editPlaceName,

            neighborhood:
              editNeighborhood,

            placeType:
              editPlaceType,

            note:
              editPlaceNote,
          });

        replacePlace(
          updatedPlace
        );

        setEditingPlace(
          false
        );
      } catch (
        updateError
      ) {
        console.error(
          "Could not edit place:",
          updateError
        );

        setPlaceError(
          "The place could not be updated."
        );
      } finally {
        setSavingPlace(
          false
        );
      }
    };

  const toggleDate =
    async (
      date:
        DiarioItem
    ) => {
      if (
        !selectedPlace
      ) {
        return;
      }

      setSavingPlace(
        true
      );

      setPlaceError(
        null
      );

      try {
        const {
          toggleDatePlace,
        } =
          await import(
            "@/lib/place-flow"
          );

        const result =
          await toggleDatePlace({
            userId:
              session.user.id,

            place:
              selectedPlace,

            date,
          });

        if (
          result.place.id ===
          selectedPlace.id
        ) {
          replacePlace(
            result.place
          );
        }

        await refreshPlaceDates(
          selectedPlace.id
        );
      } catch (
        connectionError
      ) {
        console.error(
          "Could not connect Date to Place:",
          connectionError
        );

        setPlaceError(
          "The Date could not be connected to this place."
        );
      } finally {
        setSavingPlace(
          false
        );
      }
    };

  const dateStateLabel =
    (
      date:
        DiarioItem
    ) => {
      if (
        date.data
          ?.flow_state ===
        "live"
      ) {
        return "Happening now";
      }

      if (
        date.data
          ?.flow_state ===
          "past" ||
        date.event_at
      ) {
        return "Lived";
      }

      if (
        date.planned_for
      ) {
        return "Planned";
      }

      return "Idea";
    };

  const dateMomentLabel =
    (
      date:
        DiarioItem
    ) => {
      const moment =
        date.event_at ??
        date.planned_for;

      if (
        !moment
      ) {
        return "No day set";
      }

      try {
        return new Intl.DateTimeFormat(
          "en-US",
          {
            month:
              "short",

            day:
              "numeric",

            year:
              "numeric",
          }
        ).format(
          new Date(
            moment
          )
        );
      } catch {
        return "";
      }
    };

  if (
    connectionDetailId
  ) {
    return (
      <ConnectedObjectDetailScreen
        itemId={
          connectionDetailId
        }
        onOpenRelated={
          setConnectionDetailId
        }
        onBack={() =>
          setConnectionDetailId(
            null
          )
        }
      />
    );
  }

  if (
    selectedPlace
  ) {
    const status =
      statusOf(
        selectedPlace
      );

    const neighborhood =
      typeof selectedPlace
        .data
        ?.neighborhood ===
      "string"
        ? selectedPlace
            .data
            .neighborhood
        : "";

    const type =
      typeof selectedPlace
        .data
        ?.placeType ===
      "string"
        ? selectedPlace
            .data
            .placeType
        : "place";

    const linkedIds =
      new Set(
        linkedDates.map(
          (
            date
          ) =>
            date.id
        )
      );

    return (
      <section className="places-screen places-live">
        <button
          type="button"
          className="letter-connected-button"
          onClick={() => {
            setSelectedPlaceId(
              null
            );

            setEditingPlace(
              false
            );

            setEditingDates(
              false
            );
          }}
        >
          <ArrowLeft
            size={15}
          />{" "}
          Back to Places
        </button>

        <ScreenIntro
          eyebrow={`${status} · ${type}`}
          title={
            selectedPlace.title ??
            "Untitled place"
          }
        >
          <p className="intro-copy">
            {neighborhood ||
              "A place in our shared world."}
          </p>
        </ScreenIntro>

        
        
        <section className="date-card place-detail-card">
          <header>
            <div>
              <span>
                place
              </span>

              <strong>
                Details
              </strong>
            </div>

            <MapPin
              size={18}
            />
          </header>

          {editingPlace ? (
            <>
              <input
                type="text"
                value={
                  editPlaceName
                }
                onChange={(
                  event
                ) =>
                  setEditPlaceName(
                    event
                      .target
                      .value
                  )
                }
                placeholder="Place name"
              />

              <input
                type="text"
                value={
                  editNeighborhood
                }
                onChange={(
                  event
                ) =>
                  setEditNeighborhood(
                    event
                      .target
                      .value
                  )
                }
                placeholder="Neighborhood / area"
              />

              <select
                value={
                  editPlaceType
                }
                onChange={(
                  event
                ) =>
                  setEditPlaceType(
                    event
                      .target
                      .value
                  )
                }
              >
                <option value="place">
                  Place
                </option>

                <option value="restaurant">
                  Restaurant
                </option>

                <option value="cafe">
                  Café
                </option>

                <option value="bar">
                  Bar
                </option>

                <option value="park">
                  Park
                </option>

                <option value="museum">
                  Museum
                </option>

                <option value="store">
                  Store
                </option>

                <option value="venue">
                  Venue
                </option>

                <option value="other">
                  Other
                </option>
              </select>

              <textarea
                value={
                  editPlaceNote
                }
                onChange={(
                  event
                ) =>
                  setEditPlaceNote(
                    event
                      .target
                      .value
                  )
                }
                placeholder="A note about this place…"
                rows={4}
              />

              <div className="diary-editor-actions">
                <button
                  type="button"
                  onClick={() =>
                    setEditingPlace(
                      false
                    )
                  }
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="gallery-add-button"
                  disabled={
                    savingPlace ||
                    !editPlaceName.trim()
                  }
                  onClick={() =>
                    void savePlaceEdit()
                  }
                >
                  Save
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="date-place">
                <MapPin
                  size={16}
                />

                <span>
                  {type}

                  {neighborhood
                    ? ` · ${neighborhood}`
                    : ""}
                </span>
              </div>

              {selectedPlace.body && (
                <p>
                  {selectedPlace.body}
                </p>
              )}

              {status ===
                "visited" &&
                selectedPlace.event_at && (
                  <time>
                    Visited{" "}
                    {new Intl.DateTimeFormat(
                      "en-US",
                      {
                        month:
                          "long",

                        day:
                          "numeric",

                        year:
                          "numeric",
                      }
                    ).format(
                      new Date(
                        selectedPlace.event_at
                      )
                    )}
                  </time>
                )}

              <div className="diary-editor-actions">
                <button
                  type="button"
                  onClick={() =>
                    beginEditPlace(
                      selectedPlace
                    )
                  }
                >
                  Edit
                </button>

                {status ===
                  "saved" && (
                  <button
                    type="button"
                    className="gallery-add-button"
                    disabled={
                      savingPlace
                    }
                    onClick={() =>
                      void markAsVisited(
                        selectedPlace
                      )
                    }
                  >
                    Mark as visited
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        <section className="date-life-cycle place-history-sheet">
          <header>
            <span>
              history here
            </span>

            <strong>
              Dates at this place
            </strong>
          </header>

          {loadingPlaceDates ? (
            <p>
              Opening connected Dates…
            </p>
          ) : linkedDates.length ===
            0 ? (
            <p>
              No Date is connected to this
              place yet.
            </p>
          ) : (
            <div className="dates-list">
              {linkedDates.map(
                (
                  date
                ) => (
                  <article
                    key={
                      date.id
                    }
                    className="date-card"
                  >
                    <header>
                      <div>
                        <span>
                          {dateStateLabel(
                            date
                          )}
                        </span>

                        <strong>
                          {date.title ??
                            "Untitled Date"}
                        </strong>
                      </div>

                      <CalendarIcon
                        size={17}
                      />
                    </header>

                    <time>
                      {dateMomentLabel(
                        date
                      )}
                    </time>

                    {date.body && (
                      <p>
                        {date.body}
                      </p>
                    )}

                    <button
                      type="button"
                      className="letter-connected-button"
                      onClick={() =>
                        setConnectionDetailId(
                          date.id
                        )
                      }
                    >
                      Open Date
                    </button>
                  </article>
                )
              )}
            </div>
          )}

          <button
            type="button"
            className="gallery-add-button"
            onClick={() =>
              setEditingDates(
                (
                  value
                ) =>
                  !value
              )
            }
          >
            {editingDates
              ? "Done"
              : "＋ Connect a Date"}
          </button>

          {editingDates && (
            <div className="dates-list">
              {dateChoices.length ===
              0 ? (
                <p>
                  No Dates exist yet.
                </p>
              ) : (
                dateChoices.map(
                  (
                    date
                  ) => {
                    const connected =
                      linkedIds.has(
                        date.id
                      );

                    return (
                      <article
                        key={
                          date.id
                        }
                        className="date-card"
                      >
                        <header>
                          <div>
                            <span>
                              {dateStateLabel(
                                date
                              )}
                            </span>

                            <strong>
                              {date.title ??
                                "Untitled Date"}
                            </strong>
                          </div>

                          <ChevronRight
                            size={16}
                          />
                        </header>

                        <time>
                          {dateMomentLabel(
                            date
                          )}
                        </time>

                        <button
                          type="button"
                          className="gallery-add-button"
                          disabled={
                            savingPlace
                          }
                          onClick={() =>
                            void toggleDate(
                              date
                            )
                          }
                        >
                          {connected
                            ? "Remove"
                            : "Connect"}
                        </button>
                      </article>
                    );
                  }
                )
              )}
            </div>
          )}
        </section>

        <section className="date-life-cycle">
          <header>
            <span>
              connected world
            </span>

            <strong>
              Same Place everywhere
            </strong>
          </header>

          <p>
            Dates, Memories, Chat and other
            objects can point back to this same
            Place instead of creating another
            copy.
          </p>

          <button
            type="button"
            className="letter-connected-button"
            onClick={() =>
              setConnectionDetailId(
                selectedPlace.id
              )
            }
          >
            View all connections
          </button>
        </section>

        {placeError && (
          <p role="alert">
            {placeError}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="places-screen places-live">
      <ScreenIntro
        eyebrow="Saved · visited · part of the city"
        title="Places"
      >
        <p className="intro-copy">
          save somewhere for later,
          connect it to a Date, and let
          the same Place become part of
          your lived history when you
          actually go there.
        </p>
      </ScreenIntro>

      <div
        className="dates-tabs"
        role="tablist"
        aria-label="Places view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={
            placeView ===
            "all"
          }
          className={
            placeView ===
            "all"
              ? "active"
              : ""
          }
          onClick={() =>
            setPlaceView(
              "all"
            )
          }
        >
          All
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            placeView ===
            "saved"
          }
          className={
            placeView ===
            "saved"
              ? "active"
              : ""
          }
          onClick={() =>
            setPlaceView(
              "saved"
            )
          }
        >
          Saved
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            placeView ===
            "visited"
          }
          className={
            placeView ===
            "visited"
              ? "active"
              : ""
          }
          onClick={() =>
            setPlaceView(
              "visited"
            )
          }
        >
          Visited
        </button>
      </div>

      {addingPlace ? (
        <section className="dates-empty">
          <small>
            new place
          </small>

          <h2>
            Add a place
          </h2>

          <input
            type="text"
            value={
              placeName
            }
            onChange={(
              event
            ) =>
              setPlaceName(
                event
                  .target
                  .value
              )
            }
            placeholder="Place name"
            autoFocus
          />

          <input
            type="text"
            value={
              placeNeighborhood
            }
            onChange={(
              event
            ) =>
              setPlaceNeighborhood(
                event
                  .target
                  .value
              )
            }
            placeholder="Neighborhood / area"
          />

          <select
            value={
              placeType
            }
            onChange={(
              event
            ) =>
              setPlaceType(
                event
                  .target
                  .value
              )
            }
          >
            <option value="place">
              Place
            </option>

            <option value="restaurant">
              Restaurant
            </option>

            <option value="cafe">
              Café
            </option>

            <option value="bar">
              Bar
            </option>

            <option value="park">
              Park
            </option>

            <option value="museum">
              Museum
            </option>

            <option value="store">
              Store
            </option>

            <option value="venue">
              Venue
            </option>

            <option value="other">
              Other
            </option>
          </select>

          <select
            value={
              placeStatus
            }
            onChange={(
              event
            ) =>
              setPlaceStatus(
                event
                  .target
                  .value as
                  | "saved"
                  | "visited"
              )
            }
          >
            <option value="saved">
              Saved for later
            </option>

            <option value="visited">
              Already visited
            </option>
          </select>

          <textarea
            value={
              placeNote
            }
            onChange={(
              event
            ) =>
              setPlaceNote(
                event
                  .target
                  .value
              )
            }
            placeholder="A note about this place…"
            rows={4}
          />

          <div className="diary-editor-actions">
            <button
              type="button"
              onClick={
                resetNewPlace
              }
            >
              Cancel
            </button>

            <button
              type="button"
              className="gallery-add-button"
              disabled={
                savingPlace ||
                !placeName.trim()
              }
              onClick={() =>
                void savePlace()
              }
            >
              Save place
            </button>
          </div>
        </section>
      ) : loadingPlaces ? (
        <section className="dates-empty">
          <p>
            Opening places…
          </p>
        </section>
      ) : visiblePlaces.length ===
        0 ? (
        <section className="dates-empty">
          <MapPin
            size={27}
            strokeWidth={1.3}
          />

          <small>
            {placeView ===
            "visited"
              ? "visited places"
              : placeView ===
                  "saved"
                ? "saved places"
                : "places"}
          </small>

          <h2>
            No places here yet.
          </h2>

          <p>
            Places Dominic saves in Chat
            and places you add yourself
            live in the same collection.
          </p>

          <button
            type="button"
            className="gallery-add-button"
            onClick={() =>
              setAddingPlace(
                true
              )
            }
          >
            ＋ Add place
          </button>
        </section>
      ) : (
        <>
          <div className="dates-list places-index">
            {visiblePlaces.map(
              (
                place
              ) => {
                const status =
                  statusOf(
                    place
                  );

                const neighborhood =
                  typeof place
                    .data
                    ?.neighborhood ===
                  "string"
                    ? place
                        .data
                        .neighborhood
                    : "";

                const type =
                  typeof place
                    .data
                    ?.placeType ===
                  "string"
                    ? place
                        .data
                        .placeType
                    : "place";

                return (
                  <article
                    key={
                      place.id
                    }
                    className="date-card place-index-card"
                    data-place-status={status}
                    data-place-type={type}
                    onClick={() =>
                      setSelectedPlaceId(
                        place.id
                      )
                    }
                  >
                    <header>
                      <div>
                        <span>
                          {status}
                        </span>

                        <strong>
                          {place.title ??
                            "Untitled place"}
                        </strong>
                      </div>

                      <ChevronRight
                        size={17}
                      />
                    </header>

                    <div className="date-place">
                      <MapPin
                        size={15}
                      />

                      <span>
                        {type}

                        {neighborhood
                          ? ` · ${neighborhood}`
                          : ""}
                      </span>
                    </div>

                    {place.body && (
                      <p>
                        {place.body}
                      </p>
                    )}

                    {status ===
                      "visited" &&
                      place.event_at && (
                        <time>
                          Visited{" "}
                          {new Intl.DateTimeFormat(
                            "en-US",
                            {
                              month:
                                "long",

                              day:
                                "numeric",

                              year:
                                "numeric",
                            }
                          ).format(
                            new Date(
                              place.event_at
                            )
                          )}
                        </time>
                      )}
                  </article>
                );
              }
            )}
          </div>

          <button
            type="button"
            className="gallery-add-button"
            onClick={() =>
              setAddingPlace(
                true
              )
            }
          >
            ＋ Add another place
          </button>
        </>
      )}

      {placeError && (
        <p role="alert">
          {placeError}
        </p>
      )}

      <section className="date-life-cycle">
        <header>
          <span>
            place history
          </span>

          <strong>
            One Place, many moments
          </strong>
        </header>

        <div>
          <article>
            <MapPin
              size={18}
              strokeWidth={1.35}
            />

            <span>
              <strong>
                Save
              </strong>

              <small>
                somewhere for later
              </small>
            </span>
          </article>

          <article>
            <CalendarIcon
              size={18}
              strokeWidth={1.35}
            />

            <span>
              <strong>
                Date
              </strong>

              <small>
                connect a real plan
              </small>
            </span>
          </article>

          <article>
            <Heart
              size={18}
              strokeWidth={1.35}
            />

            <span>
              <strong>
                Visit
              </strong>

              <small>
                becomes lived history
              </small>
            </span>
          </article>
        </div>
      </section>
    </section>
  );
}

function KeepsakeIllustration({ kind }: { kind: string }) {
  const type = kind.toLowerCase();
  return (
    <svg className="keepsake-illustration" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <ellipse cx="48" cy="82" rx="25" ry="5" fill="currentColor" opacity=".12" />
      {type === "flower" ? (
        <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M48 49 C46 60 51 69 47 79" fill="none" />
          <path d="M48 66 C35 55 29 65 43 72 M48 57 C61 47 69 57 53 65" fill="#9baf82" />
          <g fill="#c87986">
            <ellipse cx="48" cy="32" rx="8" ry="15" />
            <ellipse cx="48" cy="32" rx="8" ry="15" transform="rotate(72 48 32)" />
            <ellipse cx="48" cy="32" rx="8" ry="15" transform="rotate(144 48 32)" />
            <ellipse cx="48" cy="32" rx="8" ry="15" transform="rotate(216 48 32)" />
            <ellipse cx="48" cy="32" rx="8" ry="15" transform="rotate(288 48 32)" />
          </g>
          <circle cx="48" cy="32" r="5" fill="#e9c77c" />
        </g>
      ) : type === "ticket" || type === "receipt" ? (
        <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M22 27 Q28 27 28 21 H68 Q68 27 74 27 V68 Q68 68 68 74 H28 Q28 68 22 68 Z" fill="#f7e8bd" />
          <path d="M36 38 H61 M36 47 H56 M36 56 H51" fill="none" strokeDasharray="2 3" />
          <path d="M31 21 V74" fill="none" strokeDasharray="2 4" opacity=".45" />
        </g>
      ) : type === "drink" ? (
        <g stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
          <path d="M33 31 H65 L61 72 Q60 77 55 77 H43 Q38 77 37 72 Z" fill="#f1d6c1" />
          <path d="M54 30 L64 14 M37 45 H63 M41 83 H59" fill="none" strokeLinecap="round" />
          <path d="M37 45 H63" fill="none" stroke="#b66e75" strokeWidth="5" opacity=".7" />
        </g>
      ) : type === "dessert" || type === "food" || type === "snack" ? (
        <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M21 67 Q48 82 75 67 L70 75 Q48 87 26 75 Z" fill="#ead5c1" />
          <path d="M31 60 L36 37 Q48 28 60 37 L65 60 Z" fill="#e8b6ad" />
          <path d="M34 48 Q48 55 62 48" fill="none" />
          <path d="M47 34 C42 26 51 22 55 29" fill="none" stroke="#9baf82" />
          <circle cx="48" cy="36" r="3" fill="#b74f5c" />
        </g>
      ) : type === "gift" || type === "souvenir" || type === "purchase" ? (
        <g stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
          <path d="M25 42 H71 V75 H25 Z" fill="#d8a2a0" />
          <path d="M21 34 H75 V45 H21 Z" fill="#f0d7c4" />
          <path d="M48 34 V75" fill="none" stroke="#8d4550" strokeWidth="4" />
          <path d="M48 34 C28 31 30 17 41 21 C47 23 48 34 48 34 Z M48 34 C68 31 66 17 55 21 C49 23 48 34 48 34 Z" fill="#b96c79" />
        </g>
      ) : type === "photo" ? (
        <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M26 17 H70 V78 H26 Z" fill="#fff9ef" />
          <path d="M32 24 H64 V58 H32 Z" fill="#d7b7a7" />
          <circle cx="55" cy="35" r="6" fill="#e8c77c" stroke="none" />
          <path d="M32 57 L43 44 L51 52 L57 47 L64 56" fill="#91a27e" stroke="none" />
          <path d="M39 68 H57" fill="none" strokeDasharray="2 3" />
        </g>
      ) : (
        <g stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
          <path d="M29 35 L48 24 L67 35 V70 L48 81 L29 70 Z" fill="#e7d0bc" />
          <path d="M29 35 L48 46 L67 35 M48 46 V81" fill="none" />
          <path d="M39 29 Q48 15 57 29 M39 55 Q48 47 57 55" fill="none" stroke="#b96c79" />
        </g>
      )}
    </svg>
  );
}

function KeepsakesScreen() {
  const { session } = usePrivateDiario();

  const [keepsakeView, setKeepsakeView] =
    useState<"all" | "home" | "stored" | "gone" | "archived">("all");

  const [keepsakes, setKeepsakes] =
    useState<DiarioItem[]>([]);

  const [selectedKeepsakeId, setSelectedKeepsakeId] =
    useState<string | null>(null);

  const [connectionDetailId, setConnectionDetailId] =
    useState<string | null>(null);

  const [loadingKeepsakes, setLoadingKeepsakes] =
    useState(true);

  const [keepsakeError, setKeepsakeError] =
    useState<string | null>(null);

  const [addingKeepsake, setAddingKeepsake] =
    useState(false);

  const [savingKeepsake, setSavingKeepsake] =
    useState(false);

  const [editingKeepsake, setEditingKeepsake] =
    useState(false);

  const [managingConnections, setManagingConnections] =
    useState(false);

  const [loadingConnections, setLoadingConnections] =
    useState(false);

  const [keepsakeTitle, setKeepsakeTitle] =
    useState("");

  const [keepsakeType, setKeepsakeType] =
    useState("object");

  const [keepsakeLocation, setKeepsakeLocation] =
    useState<"home" | "stored" | "gone">("home");

  const [keepsakeRoom, setKeepsakeRoom] =
    useState("");

  const [keepsakeOrigin, setKeepsakeOrigin] =
    useState("");

  const [keepsakeNote, setKeepsakeNote] =
    useState("");

  const [keepsakeImageFile, setKeepsakeImageFile] =
    useState<File | null>(null);

  const [keepsakePreviewUrl, setKeepsakePreviewUrl] =
    useState<string | null>(null);

  const [keepsakeMediaById, setKeepsakeMediaById] =
    useState<Record<string, string>>({});




  const [editTitle, setEditTitle] =
    useState("");

  const [editType, setEditType] =
    useState("object");

  const [editLocation, setEditLocation] =
    useState<"home" | "stored" | "gone">("home");

  const [editRoom, setEditRoom] =
    useState("");

  const [editOrigin, setEditOrigin] =
    useState("");

  const [editNote, setEditNote] =
    useState("");

  const [
    editKeepsakeImageFile,
    setEditKeepsakeImageFile,
  ] = useState<File | null>(null);

  const [
    editKeepsakePreviewUrl,
    setEditKeepsakePreviewUrl,
  ] = useState<string | null>(null);

  const [connections, setConnections] =
    useState<DiarioItem[]>([]);

  const [connectionChoices, setConnectionChoices] =
    useState<DiarioItem[]>([]);

  const selectedKeepsake =
    keepsakes.find(
      (item) =>
        item.id === selectedKeepsakeId
    ) ?? null;

  const locationOf = (
    item: DiarioItem
  ): "home" | "stored" | "gone" => {
    if (item.data?.location === "gone") {
      return "gone";
    }

    return item.data?.location === "stored"
      ? "stored"
      : "home";
  };

  const replaceKeepsake = (
    updated: DiarioItem
  ) => {
    setKeepsakes((current) =>
      current.map((item) =>
        item.id === updated.id
          ? updated
          : item
      )
    );
  };

  const refreshKeepsakes = async () => {
    setLoadingKeepsakes(true);
    setKeepsakeError(null);

    try {
      const loaded =
        await getKeepsakes(
          session.user.id,
          true
        );

      setKeepsakes(loaded);
    } catch (error) {
      console.error(
        "Could not load Keepsakes:",
        error
      );

      setKeepsakeError(
        "Keepsakes could not be opened."
      );
    } finally {
      setLoadingKeepsakes(false);
    }
  };

  const refreshConnections = async (
    keepsakeId: string
  ) => {
    setLoadingConnections(true);

    try {
      const {
        getKeepsakeConnections,
        getKeepsakeConnectionCandidates,
      } = await import(
        "@/lib/keepsake-flow"
      );

      const [
        loadedConnections,
        loadedChoices,
      ] = await Promise.all([
        getKeepsakeConnections({
          userId: session.user.id,
          keepsakeId,
        }),

        getKeepsakeConnectionCandidates(
          session.user.id
        ),
      ]);

      setConnections(
        loadedConnections.map(
          (connection) =>
            connection.item
        )
      );

      setConnectionChoices(
        loadedChoices
      );
    } catch (error) {
      console.error(
        "Could not load Keepsake connections:",
        error
      );

      setKeepsakeError(
        "The keepsake history could not be opened."
      );
    } finally {
      setLoadingConnections(false);
    }
  };

  useEffect(() => {
    void refreshKeepsakes();
  }, [session.user.id]);

  useEffect(() => {
    if (!keepsakeImageFile) {
      setKeepsakePreviewUrl(null);
      return;
    }

    const url =
      URL.createObjectURL(
        keepsakeImageFile
      );

    setKeepsakePreviewUrl(
      url
    );

    return () => {
      URL.revokeObjectURL(
        url
      );
    };
  }, [keepsakeImageFile]);

  useEffect(() => {
    let active = true;

    if (!keepsakes.length) {
      setKeepsakeMediaById({});
      return;
    }

    hydrateDiaryItems(
      keepsakes
    )
      .then((views) => {
        if (!active) {
          return;
        }

        setKeepsakeMediaById(
          Object.fromEntries(
            views
              .filter(
                (view) =>
                  Boolean(
                    view.mediaUrl
                  )
              )
              .map((view) => [
                view.item.id,
                view.mediaUrl as string,
              ])
          )
        );
      })
      .catch((mediaError) => {
        console.error(
          "Could not hydrate Keepsake images:",
          mediaError
        );
      });

    return () => {
      active = false;
    };
  }, [keepsakes]);

  // Keepsakes use local illustrations by default; no automatic paid image generation.
  // Existing stored object visuals remain available and are never removed.

  useEffect(() => {
    if (!editKeepsakeImageFile) {
      setEditKeepsakePreviewUrl(
        null
      );
      return;
    }

    const url =
      URL.createObjectURL(
        editKeepsakeImageFile
      );

    setEditKeepsakePreviewUrl(
      url
    );

    return () => {
      URL.revokeObjectURL(
        url
      );
    };
  }, [editKeepsakeImageFile]);

  useEffect(() => {
    if (!selectedKeepsakeId) {
      setConnections([]);
      setConnectionChoices([]);
      return;
    }

    void refreshConnections(
      selectedKeepsakeId
    );
  }, [
    selectedKeepsakeId,
    session.user.id,
  ]);

  const visibleKeepsakes =
    keepsakes.filter((item) => {
      if (keepsakeView === "archived") return item.status === "archived";
      if (item.status !== "active") return false;
      return keepsakeView === "all" || locationOf(item) === keepsakeView;
    });

  const activeKeepsakes = keepsakes.filter((item) => item.status === "active");

  const homeKeepsakes =
    activeKeepsakes.filter(
      (item) =>
        locationOf(item) === "home"
    );

  const storedKeepsakes =
    activeKeepsakes.filter(
      (item) =>
        locationOf(item) === "stored"
    );

  const consumedKeepsakes =
    activeKeepsakes.filter(
      (item) =>
        locationOf(item) === "gone"
    );

  const resetNewKeepsake = () => {
    setAddingKeepsake(false);
    setKeepsakeTitle("");
    setKeepsakeType("object");
    setKeepsakeLocation("home");
    setKeepsakeRoom("");
    setKeepsakeOrigin("");
    setKeepsakeNote("");
    setKeepsakeImageFile(null);
  };

  const saveKeepsake = async () => {
    if (!keepsakeTitle.trim()) {
      return;
    }

    setSavingKeepsake(true);
    setKeepsakeError(null);

    try {
      const storagePath =
        keepsakeImageFile
          ? await uploadDiarioItemImage({
              userId:
                session.user.id,
              file:
                keepsakeImageFile,
              folder:
                "keepsakes",
            })
          : null;

      const saved =
        await createKeepsake({
          userId:
            session.user.id,

          title:
            keepsakeTitle,

          keepsakeType,

          location:
            keepsakeLocation,

          room:
            keepsakeLocation === "home"
              ? keepsakeRoom
              : undefined,

          origin:
            keepsakeOrigin,

          note:
            keepsakeNote,

          storagePath,
        });

      setKeepsakes((current) => [
        saved,
        ...current,
      ]);

      resetNewKeepsake();

      setSelectedKeepsakeId(
        saved.id
      );
    } catch (error) {
      console.error(
        "Could not create Keepsake:",
        error
      );

      setKeepsakeError(
        "The keepsake could not be saved."
      );
    } finally {
      setSavingKeepsake(false);
    }
  };

  const beginEditing = (
    item: DiarioItem
  ) => {
    setEditTitle(
      item.title ?? ""
    );

    setEditType(
      typeof item.data?.keepsakeType ===
        "string"
        ? item.data.keepsakeType
        : "object"
    );

    setEditLocation(
      locationOf(item)
    );

    setEditRoom(
      typeof item.data?.room ===
        "string"
        ? item.data.room
        : ""
    );

    setEditOrigin(
      typeof item.data?.origin ===
        "string"
        ? item.data.origin
        : ""
    );

    setEditNote(
      item.body ?? ""
    );

    setEditKeepsakeImageFile(
      null
    );

    setEditingKeepsake(true);
  };

  const saveEdit = async () => {
    if (!selectedKeepsake) {
      return;
    }

    setSavingKeepsake(true);
    setKeepsakeError(null);

    try {
      const {
        updateKeepsakeDetails,
      } = await import(
        "@/lib/keepsake-flow"
      );

      const nextStoragePath =
        editKeepsakeImageFile
          ? await uploadDiarioItemImage({
              userId:
                session.user.id,
              file:
                editKeepsakeImageFile,
              folder:
                "keepsakes",
            })
          : undefined;

      const updated =
        await updateKeepsakeDetails({
          userId:
            session.user.id,

          keepsake:
            selectedKeepsake,

          title:
            editTitle,

          keepsakeType:
            editType,

          location:
            editLocation,

          room:
            editRoom,

          origin:
            editOrigin,

          note:
            editNote,

          storagePath:
            nextStoragePath,
        });

      replaceKeepsake(updated);
      setEditKeepsakeImageFile(
        null
      );
      setEditingKeepsake(false);
    } catch (error) {
      console.error(
        "Could not update Keepsake:",
        error
      );

      setKeepsakeError(
        "The keepsake could not be updated."
      );
    } finally {
      setSavingKeepsake(false);
    }
  };

  const moveKeepsake = async (
    item: DiarioItem
  ) => {
    const nextLocation =
      locationOf(item) === "home"
        ? "stored"
        : "home";

    setSavingKeepsake(true);
    setKeepsakeError(null);

    try {
      const updated =
        await updateKeepsakeLocation({
          userId:
            session.user.id,

          keepsake:
            item,

          location:
            nextLocation,
        });

      replaceKeepsake(updated);
    } catch (error) {
      console.error(
        "Could not move Keepsake:",
        error
      );

      setKeepsakeError(
        "The keepsake could not be moved."
      );
    } finally {
      setSavingKeepsake(false);
    }
  };

  const archiveKeepsake = async (item: DiarioItem, archived: boolean) => {
    if (!archived && !window.confirm("Return this keepsake to your collection?")) return;
    if (archived && !window.confirm("Move this item out of the keepsake box? It will stay safely archived and can be restored later.")) return;
    setSavingKeepsake(true);
    setKeepsakeError(null);
    try {
      const updated = await setKeepsakeArchived({
        userId: session.user.id,
        keepsake: item,
        archived,
      });
      replaceKeepsake(updated);
      if (selectedKeepsakeId === item.id) setSelectedKeepsakeId(null);
    } catch (error) {
      console.error("Could not archive Keepsake:", error);
      setKeepsakeError("This keepsake could not be moved right now.");
    } finally {
      setSavingKeepsake(false);
    }
  };

  const toggleConnection = async (
  item: DiarioItem
) => {
  if (!selectedKeepsake) {
    return;
  }

  setSavingKeepsake(true);
  setKeepsakeError(null);

  try {
    const {
      toggleKeepsakeConnection,
    } = await import(
      "@/lib/keepsake-flow"
    );

    const connected =
      await toggleKeepsakeConnection({
        userId:
          session.user.id,

        keepsakeId:
          selectedKeepsake.id,

        target:
          item,
      });

    setConnections(
      (current) => {
        if (connected) {
          const alreadyThere =
            current.some(
              (existing) =>
                existing.id ===
                item.id
            );

          if (alreadyThere) {
            return current;
          }

          return [
            ...current,
            item,
          ];
        }

        return current.filter(
          (existing) =>
            existing.id !==
            item.id
        );
      }
    );
  } catch (error) {
    console.error(
      "Could not update Keepsake connection:",
      error
    );

    setKeepsakeError(
      "The connection could not be updated."
    );
  } finally {
    setSavingKeepsake(false);
  }
};

const openConnectionManager =
  async () => {
    if (!selectedKeepsake) {
      return;
    }

    if (managingConnections) {
      setManagingConnections(
        false
      );

      return;
    }

    await refreshConnections(
      selectedKeepsake.id
    );

    setManagingConnections(
      true
    );
  };
  const kindLabel = (
    item: DiarioItem
  ) => {
    if (item.kind === "date") {
      return "Date";
    }

    if (
      item.kind ===
      "story_memory"
    ) {
      return "Memory";
    }

    if (item.kind === "place") {
      return "Place";
    }

    return "Moment";
  };

  if (connectionDetailId) {
    return (
      <ConnectedObjectDetailScreen
        itemId={
          connectionDetailId
        }
        onOpenRelated={
          setConnectionDetailId
        }
        onBack={() =>
          setConnectionDetailId(
            null
          )
        }
      />
    );
  }

  if (selectedKeepsake) {
    const location =
      locationOf(
        selectedKeepsake
      );

    const type =
      typeof selectedKeepsake
        .data?.keepsakeType ===
      "string"
        ? selectedKeepsake
            .data.keepsakeType
        : "object";

    const room =
      typeof selectedKeepsake
        .data?.room ===
      "string"
        ? selectedKeepsake
            .data.room
        : "";

    const origin =
      typeof selectedKeepsake
        .data?.origin ===
      "string"
        ? selectedKeepsake
            .data.origin
        : "";

    const connectedIds =
      new Set(
        connections.map(
          (item) =>
            item.id
        )
      );

    return (
      <section className="keepsakes-screen keepsakes-live">
        <button
          type="button"
          className="letter-connected-button"
          onClick={() => {
            setSelectedKeepsakeId(
              null
            );

            setEditingKeepsake(
              false
            );

            setManagingConnections(
              false
            );
          }}
        >
          <ArrowLeft size={15} />
          {" "}
          Back to Keepsakes
        </button>

        <ScreenIntro
          eyebrow={`${type} · ${location}`}
          title={
            selectedKeepsake.title ??
            "Untitled keepsake"
          }
        >
          <p className="intro-copy">
            one physical object with one
            history, connected everywhere
            without creating copies.
          </p>
        </ScreenIntro>

        <button
          type="button"
          className="keepsake-detail-visual"
          onClick={() =>
            setConnectionDetailId(
              selectedKeepsake.id
            )
          }
        >
          {keepsakeMediaById[selectedKeepsake.id] ? (
            <img
              src={keepsakeMediaById[selectedKeepsake.id]}
              alt={selectedKeepsake.title ?? "Keepsake"}
            />
          ) : (
            <KeepsakeIllustration kind={type} />
          )}
          <span>
            {keepsakeMediaById[selectedKeepsake.id] ? "view object" : "illustrated object"}
          </span>
        </button>

        <section className="date-card keepsake-detail-card">
          <header>
            <div>
              <span>
                object
              </span>

              <strong>
                Details
              </strong>
            </div>

            <BoxIcon size={18} />
          </header>

          {editingKeepsake ? (
            <>
              <label className="keepsake-image-picker keepsake-edit-image-picker">
                <span>
                  {editKeepsakePreviewUrl ? (
                    <img
                      src={
                        editKeepsakePreviewUrl
                      }
                      alt="New keepsake preview"
                    />
                  ) : keepsakeMediaById[
                      selectedKeepsake.id
                    ] ? (
                    <img
                      src={
                        keepsakeMediaById[
                          selectedKeepsake.id
                        ]
                      }
                      alt="Current keepsake"
                    />
                  ) : (
                    <>
                      <ImageIcon
                        size={22}
                        strokeWidth={1.2}
                      />
                      <strong>
                        Replace the visual
                      </strong>
                      <small>
                        optional · keep the generated one or use your real photo
                      </small>
                    </>
                  )}
                </span>

                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setEditKeepsakeImageFile(
                      event.target
                        .files?.[0] ??
                        null
                    )
                  }
                />
              </label>

              <input
                type="text"
                value={editTitle}
                onChange={(event) =>
                  setEditTitle(
                    event.target.value
                  )
                }
                placeholder="Name"
              />

              <select
                value={editType}
                onChange={(event) =>
                  setEditType(
                    event.target.value
                  )
                }
              >
                <option value="object">
                  Object
                </option>

                <option value="food">
                  Food
                </option>

                <option value="drink">
                  Drink
                </option>

                <option value="dessert">
                  Dessert
                </option>

                <option value="snack">
                  Snack
                </option>

                <option value="souvenir">
                  Souvenir
                </option>

                <option value="purchase">
                  Purchase
                </option>

                <option value="ticket">
                  Ticket
                </option>

                <option value="flower">
                  Flower
                </option>

                <option value="photo">
                  Photo
                </option>

                <option value="gift">
                  Gift
                </option>

                <option value="note">
                  Note
                </option>

                <option value="receipt">
                  Receipt
                </option>

                <option value="other">
                  Other
                </option>
              </select>

              <select
                value={editLocation}
                onChange={(event) =>
                  setEditLocation(
                    event.target.value as
                      | "home"
                      | "stored"
                      | "gone"
                  )
                }
              >
                <option value="home">
                  At home
                </option>

                <option value="stored">
                  Stored away
                </option>

                <option value="gone">
                  Consumed / part of the moment
                </option>
              </select>

              {editLocation ===
                "home" && (
                <input
                  type="text"
                  value={editRoom}
                  onChange={(event) =>
                    setEditRoom(
                      event.target.value
                    )
                  }
                  placeholder="Room"
                />
              )}

              <input
                type="text"
                value={editOrigin}
                onChange={(event) =>
                  setEditOrigin(
                    event.target.value
                  )
                }
                placeholder="Where did it come from?"
              />

              <textarea
                value={editNote}
                onChange={(event) =>
                  setEditNote(
                    event.target.value
                  )
                }
                placeholder="Why does it matter?"
                rows={4}
              />

              <div className="diary-editor-actions">
                <button
                  type="button"
                  onClick={() =>
                    setEditingKeepsake(
                      false
                    )
                  }
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="gallery-add-button"
                  disabled={
                    savingKeepsake ||
                    !editTitle.trim()
                  }
                  onClick={() =>
                    void saveEdit()
                  }
                >
                  Save
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="date-place">
                <BoxIcon size={16} />

                <span>
                  {type}
                  {" · "}
                  {location === "home"
                    ? "At home"
                    : location === "gone"
                      ? "Consumed / only in the moment"
                      : "Stored"}
                </span>
              </div>

              {room && (
                <p>
                  Room:{" "}
                  <strong>
                    {room}
                  </strong>
                </p>
              )}

              {origin && (
                <p>
                  From:{" "}
                  <strong>
                    {origin}
                  </strong>
                </p>
              )}

              {selectedKeepsake.body && (
                <p>
                  {selectedKeepsake.body}
                </p>
              )}

              <div className="diary-editor-actions">
                <button
                  type="button"
                  onClick={() =>
                    beginEditing(
                      selectedKeepsake
                    )
                  }
                >
                  Edit
                </button>

                <button
                  type="button"
                  disabled={savingKeepsake}
                  onClick={() => void archiveKeepsake(selectedKeepsake, selectedKeepsake.status !== "archived")}
                >
                  {selectedKeepsake.status === "archived" ? "Restore to box" : "Remove from box"}
                </button>

                {location !== "gone" && (
                  <button
                    type="button"
                    className="gallery-add-button"
                    disabled={
                      savingKeepsake
                    }
                    onClick={() =>
                      void moveKeepsake(
                        selectedKeepsake
                      )
                    }
                  >
                    {location === "home"
                      ? "Store away"
                      : "Bring home"}
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        <section className="date-life-cycle keepsake-history-sheet">
          <header>
            <span>
              history
            </span>

            <strong>
              Where this object belongs
            </strong>
          </header>

          {loadingConnections ? (
            <p>
              Opening its history…
            </p>
          ) : connections.length ===
            0 ? (
            <p>
              Nothing is connected to this
              Keepsake yet.
            </p>
          ) : (
            <div className="dates-list">
              {connections.map(
                (item) => (
                  <article
                    key={item.id}
                    className="date-card"
                  >
                    <div
                      className="keepsake-card-visual"
                      aria-hidden="true"
                    >
                      {keepsakeMediaById[
                        item.id
                      ] ? (
                        <img
                          src={
                            keepsakeMediaById[
                              item.id
                            ]
                          }
                          alt=""
                        />
                      ) : (
                        <BoxIcon
                          size={23}
                          strokeWidth={1.2}
                        />
                      )}
                    </div>

                    <header>
                      <div>
                        <span>
                          {kindLabel(item)}
                        </span>

                        <strong>
                          {item.title ??
                            `Untitled ${kindLabel(
                              item
                            )}`}
                        </strong>
                      </div>

                      {item.kind ===
                      "place" ? (
                        <MapPin
                          size={17}
                        />
                      ) : item.kind ===
                        "date" ? (
                        <CalendarIcon
                          size={17}
                        />
                      ) : (
                        <Heart
                          size={17}
                        />
                      )}
                    </header>

                    <button
                      type="button"
                      className="letter-connected-button"
                      onClick={() =>
                        setConnectionDetailId(
                          item.id
                        )
                      }
                    >
                      Open
                    </button>
                  </article>
                )
              )}
            </div>
          )}

         <button
  type="button"
  className="gallery-add-button"
  disabled={
    loadingConnections
  }
  onClick={() =>
    void openConnectionManager()
  }
>
  {loadingConnections
    ? "Refreshing…"
    : managingConnections
      ? "Done"
      : "＋ Connect to our world"}
</button>

          {managingConnections && (
            <div className="dates-list">
              {connectionChoices.length ===
              0 ? (
                <p>
                  No Dates, Memories or
                  Places exist yet.
                </p>
              ) : (
                connectionChoices.map(
                  (item) => {
                    const connected =
                      connectedIds.has(
                        item.id
                      );

                    return (
                      <article
                        key={item.id}
                        className="date-card"
                      >
                        <header>
                          <div>
                            <span>
                              {kindLabel(
                                item
                              )}
                            </span>

                            <strong>
                              {item.title ??
                                `Untitled ${kindLabel(
                                  item
                                )}`}
                            </strong>
                          </div>

                          <ChevronRight
                            size={16}
                          />
                        </header>

                        <button
                          type="button"
                          className="gallery-add-button"
                          disabled={
                            savingKeepsake
                          }
                          onClick={() =>
                            void toggleConnection(
                              item
                            )
                          }
                        >
                          {connected
                            ? "Remove"
                            : "Connect"}
                        </button>
                      </article>
                    );
                  }
                )
              )}
            </div>
          )}
        </section>

        <section className="date-life-cycle">
          <header>
            <span>
              same original
            </span>

            <strong>
              One object everywhere
            </strong>
          </header>

          <p>
            A Date, Memory and Place can
            all point to this same Keepsake.
            Removing a connection never
            removes the original object.
          </p>

          <button
            type="button"
            className="letter-connected-button"
            onClick={() =>
              setConnectionDetailId(
                selectedKeepsake.id
              )
            }
          >
            View all connections
          </button>
        </section>

        {keepsakeError && (
          <p role="alert">
            {keepsakeError}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="keepsakes-screen keepsakes-live">
      <ScreenIntro
        eyebrow="Objects that stayed"
        title="Keepsakes"
      >
        <p className="intro-copy">
          tickets, gifts, notes and little
          physical things can keep their
          location, origin and history.
        </p>
      </ScreenIntro>

      <div
        className="keepsakes-tabs"
        role="tablist"
        aria-label="Keepsake location"
      >
        <button
          type="button"
          className={
            keepsakeView === "all"
              ? "active"
              : ""
          }
          onClick={() =>
            setKeepsakeView("all")
          }
        >
          All
        </button>

        <button
          type="button"
          className={
            keepsakeView === "home"
              ? "active"
              : ""
          }
          onClick={() =>
            setKeepsakeView("home")
          }
        >
          At home
        </button>

        <button
          type="button"
          className={
            keepsakeView === "stored"
              ? "active"
              : ""
          }
          onClick={() =>
            setKeepsakeView("stored")
          }
        >
          Stored
        </button>

        <button
          type="button"
          className={
            keepsakeView === "gone"
              ? "active"
              : ""
          }
          onClick={() =>
            setKeepsakeView("gone")
          }
        >
          Traces
        </button>

        <button
          type="button"
          className={keepsakeView === "archived" ? "active" : ""}
          onClick={() => setKeepsakeView("archived")}
        >
          Archived
        </button>
      </div>

      <section className="keepsakes-summary">
        <div>
          <span>
            at home
          </span>

          <strong>
            {homeKeepsakes.length}
          </strong>
        </div>

        <div>
          <span>
            stored
          </span>

          <strong>
            {storedKeepsakes.length}
          </strong>
        </div>


        <div>
          <span>
            consumed
          </span>

          <strong>
            {consumedKeepsakes.length}
          </strong>
        </div>
      </section>

      {addingKeepsake ? (
        <section className="keepsakes-empty">
          <small>
            new keepsake
          </small>

          <h2>
            Keep an object
          </h2>

          <label className="keepsake-image-picker">
            <span>
              {keepsakePreviewUrl ? (
                <img
                  src={
                    keepsakePreviewUrl
                  }
                  alt="Keepsake preview"
                />
              ) : (
                <>
                  <ImageIcon
                    size={24}
                    strokeWidth={1.2}
                  />

                  <strong>
                    Use your own photo
                  </strong>

                  <small>
                    optional · each object gets its own illustrated keepsake art
                  </small>
                </>
              )}
            </span>

            <input
              type="file"
              accept="image/*"
              onChange={(event) =>
                setKeepsakeImageFile(
                  event.target
                    .files?.[0] ??
                    null
                )
              }
            />
          </label>

          <input
            type="text"
            value={keepsakeTitle}
            onChange={(event) =>
              setKeepsakeTitle(
                event.target.value
              )
            }
            placeholder="Name"
            autoFocus
          />

          <select
            value={keepsakeType}
            onChange={(event) =>
              setKeepsakeType(
                event.target.value
              )
            }
          >
            <option value="object">
              Object
            </option>

            <option value="food">
              Food
            </option>

            <option value="drink">
              Drink
            </option>

            <option value="dessert">
              Dessert
            </option>

            <option value="snack">
              Snack
            </option>

            <option value="souvenir">
              Souvenir
            </option>

            <option value="purchase">
              Purchase
            </option>

            <option value="ticket">
              Ticket
            </option>

            <option value="flower">
              Flower
            </option>

            <option value="photo">
              Photo
            </option>

            <option value="gift">
              Gift
            </option>

            <option value="note">
              Note
            </option>

            <option value="receipt">
              Receipt
            </option>

            <option value="other">
              Other
            </option>
          </select>

          <select
            value={keepsakeLocation}
            onChange={(event) =>
              setKeepsakeLocation(
                event.target.value as
                  | "home"
                  | "stored"
                  | "gone"
              )
            }
          >
            <option value="home">
              At home
            </option>

            <option value="stored">
              Stored away
            </option>

            <option value="gone">
              Consumed / part of the moment
            </option>
          </select>

          {keepsakeLocation ===
            "home" && (
            <input
              type="text"
              value={keepsakeRoom}
              onChange={(event) =>
                setKeepsakeRoom(
                  event.target.value
                )
              }
              placeholder="Room"
            />
          )}

          <input
            type="text"
            value={keepsakeOrigin}
            onChange={(event) =>
              setKeepsakeOrigin(
                event.target.value
              )
            }
            placeholder="Where did it come from?"
          />

          <textarea
            value={keepsakeNote}
            onChange={(event) =>
              setKeepsakeNote(
                event.target.value
              )
            }
            placeholder="Why keep it?"
            rows={4}
          />

          <div className="diary-editor-actions">
            <button
              type="button"
              onClick={
                resetNewKeepsake
              }
            >
              Cancel
            </button>

            <button
              type="button"
              className="gallery-add-button"
              disabled={
                savingKeepsake ||
                !keepsakeTitle.trim()
              }
              onClick={() =>
                void saveKeepsake()
              }
            >
              Keep object
            </button>
          </div>
        </section>
      ) : loadingKeepsakes ? (
        <section className="keepsakes-empty">
          <p>
            Opening keepsakes…
          </p>
        </section>
      ) : visibleKeepsakes.length ===
        0 ? (
        <section className="keepsakes-empty">
          <section className="keepsakes-memory-box keepsakes-memory-box-empty" aria-hidden="true">
            <header className="keepsakes-box-lid">
              <div>
                <small>OUR LITTLE BOX</small>
                <strong>things that stayed</strong>
              </div>
              <span>0</span>
            </header>
            <div className="keepsakes-box-tray">
              <div className="keepsakes-empty-box-object">
                <KeepsakeIllustration kind="gift" />
              </div>
            </div>
            <footer><span>letters · little gifts · tiny traces</span></footer>
          </section>

          <small>
            {keepsakeView === "archived"
              ? "kept out of sight"
              : keepsakeView === "gone"
                ? "things we had"
                : keepsakeView === "stored"
                  ? "stored away"
                  : keepsakeView === "home"
                    ? "at home"
                    : "objects"}
          </small>

          <h2>
            {keepsakeView === "archived"
              ? "Nothing tucked away."
              : keepsakeView === "all"
                ? "A little box, waiting for its first surprise."
                : "Nothing here yet."}
          </h2>

          <p>
            {keepsakeView === "archived"
              ? "Archived objects stay safe here until you want them back."
              : keepsakeView === "all"
                ? "Letters, small gifts and keepsakes Dominic chooses to leave for you will live here. You can also keep an object yourself."
                : "Keep a real object and connect it to the moment it belongs to."}
          </p>

          {keepsakeView !== "archived" && (
            <button
              type="button"
              className="gallery-add-button"
              onClick={() => setAddingKeepsake(true)}
            >
              ＋ Keep an object
            </button>
          )}
        </section>
      ) : (
        <>
          <section className="keepsakes-memory-box">
            <header className="keepsakes-box-lid">
              <div>
                <small>
                  OUR LITTLE BOX
                </small>

                <strong>
                  things that stayed
                </strong>
              </div>

              <span>
                {visibleKeepsakes.length}
              </span>
            </header>

            <div className="keepsakes-box-tray">
              <div className="dates-list keepsakes-archive">
            {visibleKeepsakes.map(
              (item) => {
                const location =
                  locationOf(item);

                const type =
                  typeof item.data
                    ?.keepsakeType ===
                  "string"
                    ? item.data
                        .keepsakeType
                    : "object";

                const origin =
                  typeof item.data
                    ?.origin ===
                  "string"
                    ? item.data
                        .origin
                    : "";

                return (
                  <article
                    key={item.id}
                    className="date-card keepsake-index-card"
                    data-keepsake-type={type}
                    data-keepsake-location={location}
                    onClick={() =>
                      setSelectedKeepsakeId(
                        item.id
                      )
                    }
                  >
                    <div
                      className={
                        keepsakeMediaById[
                          item.id
                        ]
                          ? "keepsake-index-visual has-image"
                          : "keepsake-index-visual illustrated"
                      }
                      aria-hidden="true"
                    >
                      {keepsakeMediaById[
                        item.id
                      ] ? (
                        <img
                          src={
                            keepsakeMediaById[
                              item.id
                            ]
                          }
                          alt=""
                        />
                      ) : (
                        <>
                          <KeepsakeIllustration kind={type} />
                        </>
                      )}
                    </div>

                    <header>
                      <div>
                        <span>
                          {type}
                        </span>

                        <strong>
                          {item.title ??
                            "Untitled keepsake"}
                        </strong>
                      </div>

                      <ChevronRight
                        size={17}
                      />
                    </header>

                    <div className="date-place">
                      <BoxIcon size={15} />
                      <span>
                        {item.status === "archived"
                          ? "Archived"
                          : location === "home"
                            ? "At home"
                            : location === "gone"
                              ? "Only the trace stayed"
                              : "Stored"}
                        {origin ? ` · From ${origin}` : ""}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="keepsake-archive-action"
                      disabled={savingKeepsake}
                      onClick={(event) => {
                        event.stopPropagation();
                        void archiveKeepsake(item, item.status !== "archived");
                      }}
                    >
                      {item.status === "archived" ? "Restore" : "Put away"}
                    </button>

                    {item.body && (
                      <p>
                        {item.body}
                      </p>
                    )}
                  </article>
                );
              }
            )}
              </div>
            </div>

            <footer>
              <span>
                receipts · wrappers · gifts · traces
              </span>
            </footer>
          </section>

          <button
            type="button"
            className="gallery-add-button"
            onClick={() =>
              setAddingKeepsake(
                true
              )
            }
          >
            ＋ Keep another object
          </button>
        </>
      )}

      {keepsakeError && (
        <p role="alert">
          {keepsakeError}
        </p>
      )}

      <section className="date-life-cycle">
        <header>
          <span>
            object history
          </span>

          <strong>
            One object, many meanings
          </strong>
        </header>

        <div>
          <article>
            <MapPin size={18} />

            <span>
              <strong>
                Place
              </strong>

              <small>
                where it came from
              </small>
            </span>
          </article>

          <article>
            <CalendarIcon
              size={18}
            />

            <span>
              <strong>
                Date
              </strong>

              <small>
                when it became ours
              </small>
            </span>
          </article>

          <article>
            <Heart size={18} />

            <span>
              <strong>
                Memory
              </strong>

              <small>
                why it matters
              </small>
            </span>
          </article>
        </div>
      </section>
    </section>
  );
}
      
function DatesScreen() {
  const { session } = usePrivateDiario();

  const [dateView, setDateView] =
    useState<
      "all" | "planned" | "lived"
    >("all");

  const [dates, setDates] =
    useState<DiarioItem[]>([]);

  const [selectedDateId, setSelectedDateId] =
  useState<string | null>(null);

  const [loadingDates, setLoadingDates] =
    useState(true);

  const [dateError, setDateError] =
    useState<string | null>(null);

  const [planningDate, setPlanningDate] =
    useState(false);

  const [dateTitle, setDateTitle] =
    useState("");

  const [datePlace, setDatePlace] =
    useState("");

  const [dateDay, setDateDay] =
    useState("");

  const [dateNote, setDateNote] =
    useState("");

  useEffect(() => {
    let active = true;

    setLoadingDates(true);
    setDateError(null);

    getDates(session.user.id)
      .then((loadedDates) => {
        if (!active) return;

        setDates(loadedDates);
        setLoadingDates(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load Dates:",
          loadError
        );

        setDateError(
          "Dates could not be opened right now."
        );

        setLoadingDates(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

  const visibleDates =
    dates.filter((date) => {
      const isLived =
        Boolean(date.event_at);

      if (dateView === "planned") {
        return !isLived;
      }

      if (dateView === "lived") {
        return isLived;
      }

      return true;
    });

  const saveDate = async () => {
    if (
      !dateTitle.trim() ||
      !datePlace.trim() ||
      !dateDay
    ) {
      return;
    }

    setDateError(null);

    try {
      const savedDate =
        await createDate({
          userId: session.user.id,
          title: dateTitle,
          place: datePlace,
          plannedFor:
            `${dateDay}T19:00:00-03:00`,
          note: dateNote,
        });

      setDates((currentDates) =>
        [...currentDates, savedDate].sort(
          (first, second) => {
            const firstDate =
              first.planned_for ??
              first.event_at ??
              first.created_at;

            const secondDate =
              second.planned_for ??
              second.event_at ??
              second.created_at;

            return (
              new Date(
                firstDate
              ).getTime() -
              new Date(
                secondDate
              ).getTime()
            );
          }
        )
      );

      setDateTitle("");
      setDatePlace("");
      setDateDay("");
      setDateNote("");
      setPlanningDate(false);
    } catch (saveError) {
      console.error(
        "Could not create Date:",
        saveError
      );

      setDateError(
        "The date could not be planned."
      );
    }
  };
const markAsLived = async (
  date: DiarioItem
) => {
  setDateError(null);

  try {
    const updatedDate =
      await markDateAsLived({
        userId: session.user.id,
        dateId: date.id,
      });

    setDates((currentDates) =>
      currentDates.map(
        (currentDate) =>
          currentDate.id ===
          updatedDate.id
            ? updatedDate
            : currentDate
      )
    );
  } catch (updateError) {
    console.error(
      "Could not mark Date as lived:",
      updateError
    );

    setDateError(
      "The date could not be marked as lived."
    );
  }
};

  if (selectedDateId) {
  return (
    <ConnectedObjectDetailScreen
      itemId={selectedDateId}
      onOpenRelated={setSelectedDateId}
      onBack={() => setSelectedDateId(null)}
    />
  );
}
  
  return (
    <section className="dates-screen dates-live">
      <ScreenIntro
        eyebrow="Plans · places · days together"
        title="Dates"
      >
        <p className="intro-copy">
          a date begins as a plan and can
          later become a real lived moment.
        </p>
      </ScreenIntro>

      <div
        className="dates-tabs"
        role="tablist"
        aria-label="Dates view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={
            dateView === "all"
          }
          className={
            dateView === "all"
              ? "active"
              : ""
          }
          onClick={() =>
            setDateView("all")
          }
        >
          All
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            dateView === "planned"
          }
          className={
            dateView === "planned"
              ? "active"
              : ""
          }
          onClick={() =>
            setDateView("planned")
          }
        >
          Planned
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            dateView === "lived"
          }
          className={
            dateView === "lived"
              ? "active"
              : ""
          }
          onClick={() =>
            setDateView("lived")
          }
        >
          Lived
        </button>
      </div>

{!planningDate && (
  <button
    type="button"
    className="dates-sticky-add"
    onClick={() => setPlanningDate(true)}
  >
    ＋ Plan another date
  </button>
)}
      {planningDate ? (
        <section className="dates-empty">
          <small>
            new date
          </small>

          <h2>
            Plan a date
          </h2>

          <input
            type="text"
            value={dateTitle}
            onChange={(event) =>
              setDateTitle(
                event.target.value
              )
            }
            placeholder="What are we doing?"
            autoFocus
          />

          <input
            type="text"
            value={datePlace}
            onChange={(event) =>
              setDatePlace(
                event.target.value
              )
            }
            placeholder="Place"
          />

          <input
            type="date"
            value={dateDay}
            onChange={(event) =>
              setDateDay(
                event.target.value
              )
            }
          />

          <textarea
            value={dateNote}
            onChange={(event) =>
              setDateNote(
                event.target.value
              )
            }
            placeholder="A note, idea or little plan…"
            rows={4}
          />

          <div className="diary-editor-actions">
            <button
              type="button"
              onClick={() => {
                setPlanningDate(false);
                setDateTitle("");
                setDatePlace("");
                setDateDay("");
                setDateNote("");
              }}
            >
              Cancel
            </button>

            <button
              type="button"
              className="gallery-add-button"
              onClick={saveDate}
              disabled={
                !dateTitle.trim() ||
                !datePlace.trim() ||
                !dateDay
              }
            >
              Save date
            </button>
          </div>
        </section>
      ) : loadingDates ? (
        <section className="dates-empty">
          <p>
            Opening dates…
          </p>
        </section>
      ) : visibleDates.length === 0 ? (
        <section className="dates-empty">
          <CalendarIcon
            size={27}
            strokeWidth={1.3}
          />

          <small>
            {dateView === "lived"
              ? "lived dates"
              : "plans"}
          </small>

          <h2>
            {dateView === "lived"
              ? "No lived dates yet."
              : "Nothing planned yet."}
          </h2>

          <p>
            Plans only become shared history
            after they actually happen.
          </p>

        </section>
      ) : (
        <>
          <div className="dates-list">
            {visibleDates.map(
              (date) => {
                const isLived =
                  Boolean(
                    date.event_at
                  );

                const dateTime =
                  date.event_at ??
                  date.planned_for ??
                  date.created_at;

                const place =
                  typeof date.data
                    ?.place ===
                  "string"
                    ? date.data.place
                    : "Place not set";

                return (
                  <article
                    key={date.id}
                    className={`date-card ${
                      isLived
                        ? "date-lived"
                        : "date-planned"
                    }`}
                  >
                    <header>
                      <div>
                        <span>
                          {isLived
                            ? "lived"
                            : "planned"}
                        </span>

                        <strong>
                          {date.title ??
                            "Untitled date"}
                        </strong>
                      </div>

                      <ChevronRight
                        size={17}
                      />
                    </header>

                    <div className="date-place">
                      <MapPin
                        size={16}
                      />

                      <span>
                        {place}
                      </span>
                    </div>

                    <time>
                      {new Intl.DateTimeFormat(
                        "en-US",
                        {
                          weekday:
                            "short",
                          month:
                            "long",
                          day:
                            "numeric",
                          year:
                            "numeric",
                        }
                      ).format(
                        new Date(
                          dateTime
                        )
                      )}
                    </time>

                    {date.body && (
                      <p>
                        {date.body}
                      </p>
                    )}
                    {!isLived && (
  <button
    type="button"
    className="gallery-add-button"
    onClick={() =>
      void markAsLived(date)
    }
  >
    Mark as lived
  </button>
)}

                    <button
  type="button"
  className="letter-connected-button"
  onClick={() =>
    setSelectedDateId(date.id)
  }
>
  View connections
</button>
                    
                  </article>
                );
              }
            )}
          </div>

        </>
      )}

      {dateError && (
        <p role="alert">
          {dateError}
        </p>
      )}

      <section className="date-life-cycle">
        <header>
          <span>
            how a date lives
          </span>

          <strong>
            One moment, connected everywhere
          </strong>
        </header>

        <div>
          <article>
            <CalendarIcon
              size={18}
              strokeWidth={1.35}
            />

            <span>
              <strong>
                Plan
              </strong>

              <small>
                place, day and idea
              </small>
            </span>
          </article>

          <article>
            <Shirt
              size={18}
              strokeWidth={1.35}
            />

            <span>
              <strong>
                Get ready
              </strong>

              <small>
                outfit and preparation
              </small>
            </span>
          </article>

          <article>
            <MapPin
              size={18}
              strokeWidth={1.35}
            />

            <span>
              <strong>
                Live
              </strong>

              <small>
                what actually happened
              </small>
            </span>
          </article>

          <article>
            <ImageIcon
              size={18}
              strokeWidth={1.35}
            />

            <span>
              <strong>
                Keep
              </strong>

              <small>
                photos, songs and objects
              </small>
            </span>
          </article>
        </div>
      </section>
    </section>
  );
}
function MusicScreen({
  onShareToChat,
}: {
  onShareToChat?: (
    text: string,
    item?: DiarioItem,
    subtitle?: string
  ) => void;
}) {
  const { session } = usePrivateDiario();

  const [musicView, setMusicView] =
    useState<
      "mine" | "dominic" | "ours"
    >("ours");

  const [musicSection, setMusicSection] =
  useState<
    "library" | "playlists" | "recent" | "queue" | "favorites"
  >("library");

  const [songs, setSongs] =
    useState<DiarioItem[]>([]);

  const [selectedSongId, setSelectedSongId] =
  useState<string | null>(null);

  const [loadingSongs, setLoadingSongs] =
    useState(true);

  const [musicError, setMusicError] =
    useState<string | null>(null);

  const [spotifyConnectError, setSpotifyConnectError] =
    useState<string | null>(null);

  useEffect(() => {
    const consumePendingSpotifyError = () => {
      const pending = consumeSpotifyConnectionError();
      if (pending) setSpotifyConnectError(pending);
    };
    consumePendingSpotifyError();
    window.addEventListener("diario:spotify-connection-error", consumePendingSpotifyError);
    return () => window.removeEventListener("diario:spotify-connection-error", consumePendingSpotifyError);
  }, []);

  const [spotifyPlayerState, setSpotifyPlayerState] =
  useState<DiarioSpotifyState | null>(null);

  const [
  localSpotifyPositionMs,
  setLocalSpotifyPositionMs,
] = useState(0);
  
const [spotifyPlayerLoading, setSpotifyPlayerLoading] =
  useState(false);

  const [spotifyQueue, setSpotifyQueue] =
  useState<DiarioSpotifyTrack[]>([]);

const [spotifyQueueOpen, setSpotifyQueueOpen] =
  useState(false);

const [spotifyQueueLoading, setSpotifyQueueLoading] =
  useState(false);

  const [addingSong, setAddingSong] =
    useState(false);

  const [songTitle, setSongTitle] =
    useState("");

  const [songArtist, setSongArtist] =
    useState("");

  const [songAlbum, setSongAlbum] =
    useState("");

  const [songNote, setSongNote] =
    useState("");
const [spotifyQuery, setSpotifyQuery] =
  useState("");

const [spotifyResults, setSpotifyResults] =
  useState<SpotifyTrack[]>([]);

const [searchingSpotify, setSearchingSpotify] =
  useState(false);

  const [
  selectedSpotifyTrack,
  setSelectedSpotifyTrack,
] = useState<SpotifyTrack | null>(null);

  const [spotifyTopRange, setSpotifyTopRange] =
  useState<SpotifyTopRange>(
    "short_term"
  );

const [spotifyTopTracks, setSpotifyTopTracks] =
  useState<SpotifyTrack[]>([]);

const [loadingSpotifyTop, setLoadingSpotifyTop] =
  useState(false);

const [spotifyPlaylists, setSpotifyPlaylists] = useState<SpotifyPlaylist[]>([]);
const [spotifyLikedTracks, setSpotifyLikedTracks] = useState<SpotifyTrack[]>([]);
const [spotifyRecentTracks, setSpotifyRecentTracks] = useState<SpotifyTrack[]>([]);
const [selectedSpotifyPlaylist, setSelectedSpotifyPlaylist] = useState<SpotifyPlaylist | null>(null);
const [spotifyPlaylistTracks, setSpotifyPlaylistTracks] = useState<SpotifyTrack[]>([]);
const [spotifyLibraryLoading, setSpotifyLibraryLoading] = useState(false);

  
const searchSpotify = async () => {
  if (!spotifyQuery.trim()) return;

  setSearchingSpotify(true);
  setMusicError(null);

  try {
    const results =
      await searchSpotifyTracks(
        spotifyQuery
      );

    setSpotifyResults(results);
 } catch (error) {
  console.error(error);

  setMusicError(
    error instanceof Error
      ? error.message
      : "Could not search Spotify."
  );
} finally {
    setSearchingSpotify(false);
  }
};

  const chooseSpotifyTrack = (
  track: SpotifyTrack
) => {
  setSelectedSpotifyTrack(track);
  setSongTitle(track.name);
  setSongArtist(
    track.artists.join(", ")
  );
  setSongAlbum(track.album);
  setSpotifyResults([]);
  setSpotifyQuery(track.name);
};

  useEffect(() => {
  if (musicView !== "mine" || !isSpotifyConnected()) return;
  let active = true;
  setSpotifyLibraryLoading(true);
  Promise.all([
    getSpotifyPlaylists(),
    getSpotifyLikedTracks(),
    getSpotifyRecentlyPlayed(),
  ]).then(([playlists, liked, recent]) => {
    if (!active) return;
    setSpotifyPlaylists(playlists);
    setSpotifyLikedTracks(liked);
    setSpotifyRecentTracks(recent);
  }).catch((error) => {
    console.error("Could not load Spotify library:", error);
    if (active) setMusicError("Reconnect Spotify once so the Diário can read your playlists, Liked Songs and recent music.");
  }).finally(() => {
    if (active) setSpotifyLibraryLoading(false);
  });
  return () => { active = false; };
}, [musicView]);

  useEffect(() => {
  if (!isSpotifyConnected()) return;
  void initializeSpotifyPlayer().catch((error) => {
    console.warn("Spotify player is waiting for a user gesture:", error);
  });
}, []);

  useEffect(() => {
  let active = true;

  const loadTopTracks = async () => {
    setLoadingSpotifyTop(true);

    try {
      const tracks =
        await getSpotifyTopTracks(
          spotifyTopRange
        );

      if (!active) return;

      setSpotifyTopTracks(tracks);
    } catch (error) {
      console.error(
        "Could not load Spotify top tracks:",
        error
      );

      if (!active) return;

      setSpotifyTopTracks([]);
    } finally {
      if (active) {
        setLoadingSpotifyTop(false);
      }
    }
  };

  void loadTopTracks();

  return () => {
    active = false;
  };
}, [spotifyTopRange]);
  
  useEffect(() => {
  const unsubscribe =
    subscribeSpotifyPlayer((state) => {
      setSpotifyPlayerState(state);
    });

  return unsubscribe;
}, []);

  useEffect(() => {
  setLocalSpotifyPositionMs(
    spotifyPlayerState?.positionMs ?? 0
  );
}, [
  spotifyPlayerState?.positionMs,
  spotifyPlayerState?.track?.uri,
]);

useEffect(() => {
  if (
    !spotifyPlayerState ||
    spotifyPlayerState.paused ||
    spotifyPlayerState.durationMs <= 0
  ) {
    return;
  }

  const interval = window.setInterval(() => {
    setLocalSpotifyPositionMs((position) =>
      Math.min(
        position + 1000,
        spotifyPlayerState.durationMs
      )
    );
  }, 1000);

  return () =>
    window.clearInterval(interval);
}, [
  spotifyPlayerState?.paused,
  spotifyPlayerState?.durationMs,
  spotifyPlayerState?.track?.uri,
]);

const spotifyProgressPercent =
  spotifyPlayerState?.durationMs
    ? Math.min(
        100,
        (localSpotifyPositionMs /
          spotifyPlayerState.durationMs) *
          100
      )
    : 0;

const seekSpotifyToPercent = async (
  percent: number
) => {
  if (!spotifyPlayerState?.durationMs) return;

  const safePercent = Math.max(
    0,
    Math.min(100, percent)
  );

  const nextPosition = Math.round(
    spotifyPlayerState.durationMs *
      (safePercent / 100)
  );

  setLocalSpotifyPositionMs(nextPosition);

  try {
    await seekSpotifyPlayback(nextPosition);
  } catch (error) {
    console.error(error);

    setMusicError(
      "Could not move through this song."
    );
  }
};
  
  useEffect(() => {
    let active = true;

    setLoadingSongs(true);
    setMusicError(null);

    getSongs(
      session.user.id
    )
      .then((loadedSongs) => {
        if (!active) return;

        setSongs(
          loadedSongs
        );

        setLoadingSongs(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load Music:",
          loadError
        );

        setMusicError(
          "Music could not be opened."
        );

        setLoadingSongs(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

  const ownerForView =
    musicView === "mine"
      ? "alloah"
      : musicView === "dominic"
        ? "dominic"
        : "shared";

  const getSpotifyUriFromUrl = (
  url: string | null
) => {
  if (!url) return null;

  const match = url.match(
    /open\.spotify\.com\/track\/([A-Za-z0-9]+)/
  );

  return match?.[1]
    ? `spotify:track:${match[1]}`
    : null;
};
  
  const visibleSongs =
    songs.filter(
      (song) =>
        song.owner ===
        ownerForView
    );

  const favoriteSongs =
  visibleSongs.filter(
    (song) =>
      song.data?.favorite === true
  );

const displayedSongs =
  musicSection === "favorites"
    ? favoriteSongs
    : visibleSongs;

const playlistTitle =
  musicView === "mine"
    ? "My library"
    : musicView === "dominic"
      ? "Dominic's library"
      : "Our playlist";

  const refreshSpotifyQueue = async () => {
  setSpotifyQueueLoading(true);

  try {
    const queue = await getSpotifyQueue();

    setSpotifyQueue(
      queue.queue as DiarioSpotifyTrack[]
    );
  } catch (error) {
    console.error(error);

    setMusicError(
      error instanceof Error
        ? error.message
        : "Could not load Spotify queue."
    );
  } finally {
    setSpotifyQueueLoading(false);
  }
};
  
 const startListeningToSong = async ({
  song,
  artist,
  coverUrl,
  spotifyUrl,
  spotifyUri,
  owner,
}: {
  song: DiarioItem;
  artist: string;
  coverUrl: string | null;
  spotifyUrl: string | null;
  spotifyUri: string | null;
  owner: "alloah" | "dominic" | "together";
}) => {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(
    "diario-active-listening-track-v1",
    JSON.stringify({
      title: song.title ?? "Untitled song",
      artist,
      coverUrl,
      spotifyUrl,
      owner,
    })
  );

  window.dispatchEvent(
    new Event("diario-active-listening-track")
  );

  if (!spotifyUri) {
    if (spotifyUrl) {
      window.open(
        spotifyUrl,
        "_blank",
        "noopener,noreferrer"
      );
    }

    return;
  }

  setSpotifyPlayerLoading(true);
  setMusicError(null);

 try {
  await Promise.race([
    (async () => {
      await initializeSpotifyPlayer();
      await playSpotifyUri(spotifyUri);

      await resumeSpotifyPlayback().catch(
        (resumeError) => {
          console.warn(
            "Spotify resume needed another user interaction:",
            resumeError
          );
        }
      );

      await refreshSpotifyQueue();
    })(),
    new Promise((_, reject) => {
      window.setTimeout(() => {
        reject(
          new Error(
            "Spotify took too long to start. Tap play again or open Spotify and choose Diário Player."
          )
        );
      }, 12000);
    }),
  ]);
} catch (error) {
    console.error(error);

   const message =
  error instanceof Error
    ? error.message
    : "Spotify player could not start.";

setMusicError(
  `${message} ${
    spotifyUrl
      ? "Opening Spotify as fallback."
      : ""
  }`
);

if (spotifyUrl) {
  window.open(
    spotifyUrl,
    "_blank",
    "noopener,noreferrer"
  );
}
   
  } finally {
    setSpotifyPlayerLoading(false);
  }
};

  const toggleSongFavorite = async (
  song: DiarioItem
) => {
  setMusicError(null);

  try {
    const updatedSong =
      await setSongFavorite({
        userId: session.user.id,
        song,
        favorite:
          song.data?.favorite !== true,
      });

    setSongs((currentSongs) =>
      currentSongs.map((currentSong) =>
        currentSong.id === updatedSong.id
          ? updatedSong
          : currentSong
      )
    );
  } catch (favoriteError) {
    console.error(
      "Could not favorite song:",
      favoriteError
    );

    setMusicError(
      "This song could not be favorited."
    );
  }
};

  const removeSavedSong = async (song: DiarioItem) => {
  const title = song.title ?? "this song";
  if (!window.confirm(`Remove “${title}” from the Diário record shelf?`)) return;

  setMusicError(null);
  try {
    await archiveSong({ userId: session.user.id, songId: song.id });
    setSongs((currentSongs) => currentSongs.filter((item) => item.id !== song.id));
  } catch (error) {
    console.error("Could not remove song:", error);
    setMusicError("This song could not be removed.");
  }
};

const playSpotifyTopTrack = (
  track: SpotifyTrack
) => {
  const artist =
    track.artists.join(", ") ||
    "Unknown artist";

  void startListeningToSong({
    song: {
      id: track.id,
      title: track.name,
    } as DiarioItem,
    artist,
    coverUrl: track.coverUrl,
    spotifyUrl: track.externalUrl,
    spotifyUri: track.uri,
    owner: "alloah",
  });
};

const saveSpotifyTopTrack = async (
  track: SpotifyTrack
) => {
  const alreadySaved =
    songs.some(
      (song) =>
        song.data?.spotifyId ===
        track.id
    );

  if (alreadySaved) return;

  setMusicError(null);

  try {
    const savedSong =
      await createSong({
        userId: session.user.id,
        owner: "alloah",
        title: track.name,
        artist:
          track.artists.join(", ") ||
          "Unknown artist",
        album: track.album,
        note: "Saved from Spotify top rotation.",
        spotifyId: track.id,
        spotifyUri: track.uri,
        spotifyUrl: track.externalUrl,
        coverUrl: track.coverUrl,
        durationMs: track.durationMs,
      });

    setSongs((currentSongs) => [
      savedSong,
      ...currentSongs,
    ]);
  } catch (error) {
    console.error(
      "Could not save top track:",
      error
    );

    setMusicError(
      "This Spotify track could not be saved."
    );
  }
};
  
  const saveSong = async () => {
    if (
      !songTitle.trim() ||
      !songArtist.trim()
    ) {
      return;
    }

    setMusicError(null);

    try {
      const savedSong =
     await createSong({
  userId: session.user.id,
  owner: ownerForView,
  title: songTitle,
  artist: songArtist,
  album: songAlbum,
  note: songNote,
  spotifyId:
    selectedSpotifyTrack?.id,
  spotifyUri:
    selectedSpotifyTrack?.uri,
  spotifyUrl:
    selectedSpotifyTrack
      ?.externalUrl,
  coverUrl:
    selectedSpotifyTrack
      ?.coverUrl,
  durationMs:
    selectedSpotifyTrack
      ?.durationMs,
});

      setSongs(
        (currentSongs) => [
          savedSong,
          ...currentSongs,
        ]
      );

setSongTitle("");
setSongArtist("");
setSongAlbum("");
setSongNote("");
setSpotifyQuery("");
setSpotifyResults([]);
setSelectedSpotifyTrack(null);
setAddingSong(false);
    } catch (saveError) {
      console.error(
        "Could not save song:",
        saveError
      );

      setMusicError(
        "The song could not be saved."
      );
    }
  };

  if (selectedSongId) {
  return (
    <ConnectedObjectDetailScreen
      itemId={selectedSongId}
      onOpenRelated={setSelectedSongId}
      onBack={() => setSelectedSongId(null)}
    />
  );
}

  return (
    <section className="music-screen music-live">
    <ScreenIntro
  eyebrow="Diário Player · shared soundtrack"
  title="Player"
>
  <p className="intro-copy">
    play what belongs to you, to him,
    or to both of you.
  </p>
</ScreenIntro>

      <section className={`spotify-live-player ${spotifyPlayerState?.track ? "is-playing" : "is-idle"}`}>
        {spotifyPlayerState?.track ? (
          <>
            <div className="spotify-live-cover">
              {spotifyPlayerState.track.coverUrl ? <img src={spotifyPlayerState.track.coverUrl} alt="" /> : <Disc3 size={30} strokeWidth={1.25} />}
            </div>
            <div className="spotify-live-info">
              <small>NOW PLAYING · SPOTIFY</small>
              <strong>{spotifyPlayerState.track.name}</strong>
              <span>{spotifyPlayerState.track.artist}</span>
              <button type="button" className="spotify-live-progress" aria-label="Move through song" onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                void seekSpotifyToPercent(((event.clientX - rect.left) / rect.width) * 100);
              }}><span style={{ width: `${spotifyProgressPercent}%` }} /></button>
            </div>
            <div className="spotify-live-controls">
              <button type="button" aria-label="Previous" onClick={() => void previousSpotifyTrack()}>‹</button>
              <button type="button" className="spotify-main-play" onClick={() => void (spotifyPlayerState.paused ? resumeSpotifyPlayback() : pauseSpotifyPlayback())}>{spotifyPlayerState.paused ? <Play size={16} fill="currentColor" /> : "Ⅱ"}</button>
              <button type="button" aria-label="Next" onClick={() => void nextSpotifyTrack()}>›</button>
              <button type="button" className="spotify-queue-toggle" onClick={() => { setSpotifyQueueOpen((current) => !current); void refreshSpotifyQueue(); }}><ListPlus size={14} /><span>queue</span></button>
            </div>
          </>
        ) : (
          <div className="spotify-idle-state">
            <div className="spotify-idle-record"><Disc3 size={30} strokeWidth={1.1} /></div>
            <div><small>SPOTIFY · DIÁRIO PLAYER</small><strong>Your music, right here.</strong><span>Play a track below and it will stay here while you wander through the Diário.</span></div>
            <button
              type="button"
              onClick={() => {
                setSpotifyConnectError(null);
                void connectSpotify().catch((error) => {
                  setSpotifyConnectError(error instanceof Error ? error.message : "Spotify login could not be started.");
                });
              }}
            >
              {isSpotifyConnected() ? "Reconnect Spotify" : "Connect Spotify"}
            </button>
          </div>
        )}
      </section>

      {spotifyConnectError && (
        <p className="spotify-connection-error" role="alert">
          {spotifyConnectError}
          <small>Spotify must have this exact redirect URI registered: {SPOTIFY_REDIRECT_URI}</small>
        </p>
      )}

      {spotifyQueueOpen && (
  <section className="spotify-queue-panel">
    <header>
      <span>
        up next
      </span>

      <button
        type="button"
        onClick={() =>
          void refreshSpotifyQueue()
        }
      >
        {spotifyQueueLoading
          ? "refreshing…"
          : "refresh"}
      </button>
    </header>

    {spotifyQueue.length === 0 ? (
      <p>
        Nothing in the queue yet.
      </p>
    ) : (
      <div className="spotify-queue-list">
        {spotifyQueue.map(
          (track, index) => (
            <article
              key={`${track.uri}-${index}`}
              className="spotify-queue-item"
            >
              {track.coverUrl ? (
                <img
                  src={track.coverUrl}
                  alt=""
                />
              ) : (
                <Disc3
                  size={18}
                  strokeWidth={1.25}
                />
              )}

              <div>
                <strong>
                  {track.name}
                </strong>

                <span>
                  {track.artist}
                </span>
              </div>
            </article>
          )
        )}
      </div>
    )}
  </section>
)}

      {musicView === "mine" && (
            <section className="spotify-top-rotation">
        <header>
          <div>
            <span>
              your top rotation
            </span>

            <strong>
              Most played
            </strong>
          </div>

          <div
            className="spotify-top-range-tabs"
            role="tablist"
            aria-label="Spotify top range"
          >
            {[
              ["short_term", "short"],
              ["medium_term", "medium"],
              ["long_term", "long"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={
                  spotifyTopRange === id
                }
                className={
                  spotifyTopRange === id
                    ? "active"
                    : ""
                }
                onClick={() =>
                  setSpotifyTopRange(
                    id as SpotifyTopRange
                  )
                }
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {loadingSpotifyTop ? (
          <p>
            Loading your rotation…
          </p>
        ) : spotifyTopTracks.length === 0 ? (
          <p>
            Connect Spotify again to show
            your top tracks here.
          </p>
        ) : (
          <div className="spotify-top-list">
            {spotifyTopTracks
              .slice(0, 6)
              .map((track, index) => {
                const artist =
                  track.artists.join(", ") ||
                  "Unknown artist";

                const alreadySaved =
                  songs.some(
                    (song) =>
                      song.data
                        ?.spotifyId ===
                      track.id
                  );

                return (
                  <article
                    key={track.id}
                    className="spotify-top-track"
                  >
                    <span className="spotify-top-rank">
                      {index + 1}
                    </span>

                    <div className="spotify-top-cover">
                      {track.coverUrl ? (
                        <img
                          src={track.coverUrl}
                          alt=""
                        />
                      ) : (
                        <Disc3
                          size={18}
                          strokeWidth={1.25}
                        />
                      )}
                    </div>

                    <div className="spotify-top-copy">
                      <strong>
                        {track.name}
                      </strong>

                      <span>
                        {artist}
                      </span>
                    </div>

                    <div className="spotify-top-actions">
                      <button
                        type="button"
                        aria-label="Play top track"
                        onClick={() =>
                          playSpotifyTopTrack(
                            track
                          )
                        }
                      >
                        <Play
                          size={14}
                          fill="currentColor"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void addSpotifyUriToQueue(
                            track.uri
                          )
                            .then(() => {
                              setSpotifyQueueOpen(
                                true
                              );

                              return refreshSpotifyQueue();
                            })
                            .catch((error) => {
                              console.error(error);

                              setMusicError(
                                error instanceof Error
                                  ? error.message
                                  : "Could not add to queue."
                              );
                            })
                        }
                      >
                        queue
                      </button>

                      <button
                        type="button"
                        disabled={alreadySaved}
                        onClick={() =>
                          void saveSpotifyTopTrack(
                            track
                          )
                        }
                      >
                        {alreadySaved
                          ? "saved"
                          : "save"}
                      </button>
                    </div>
                  </article>
                );
              })}
          </div>
        )}
      </section>
      )}
      
      <div
        className="music-tabs"
        role="tablist"
        aria-label="Music owner"
      >
 
        <button
          type="button"
          role="tab"
          aria-selected={
            musicView === "mine"
          }
          className={
            musicView === "mine"
              ? "active"
              : ""
          }
          onClick={() =>
            setMusicView("mine")
          }
        >
          Mine
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            musicView === "dominic"
          }
          className={
            musicView === "dominic"
              ? "active"
              : ""
          }
          onClick={() =>
            setMusicView(
              "dominic"
            )
          }
        >
          Dominic
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            musicView === "ours"
          }
          className={
            musicView === "ours"
              ? "active"
              : ""
          }
          onClick={() =>
            setMusicView("ours")
          }
        >
          Ours
        </button>
      </div>

      <div
  className="music-section-tabs"
  role="tablist"
  aria-label="Music section"
>
  {[
    ["library", "Library"],
    ["playlists", "Playlists"],
    ["recent", "Recent"],
    ["queue", "Queue"],
    ["favorites", "Favorites"],
  ].map(([id, label]) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={
        musicSection === id
      }
      className={
        musicSection === id
          ? "active"
          : ""
      }
      onClick={() => {
        setMusicSection(
          id as
            | "library"
            | "playlists"
            | "recent"
            | "queue"
            | "favorites"
        );

        if (id === "queue") {
          void refreshSpotifyQueue();
        }
      }}
    >
      {label}
    </button>
  ))}
</div>

{musicSection === "playlists" && musicView === "mine" && (
  <section className="spotify-library-paper">
    <header className="spotify-library-heading">
      <div><span>from your Spotify</span><strong>Your playlists</strong></div>
      <small>{spotifyLibraryLoading ? "loading…" : `${spotifyPlaylists.length} playlists`}</small>
    </header>
    {selectedSpotifyPlaylist ? (
      <>
        <button className="spotify-library-back" type="button" onClick={() => { setSelectedSpotifyPlaylist(null); setSpotifyPlaylistTracks([]); }}>← all playlists</button>
        <div className="spotify-selected-playlist">
          {selectedSpotifyPlaylist.coverUrl && <img src={selectedSpotifyPlaylist.coverUrl} alt="" />}
          <div><small>PLAYLIST</small><strong>{selectedSpotifyPlaylist.name}</strong><span>{selectedSpotifyPlaylist.owner}</span></div>
        </div>
        <div className="spotify-compact-track-list">
          {spotifyPlaylistTracks.map((track) => (
            <button key={track.id} type="button" onClick={() => playSpotifyTopTrack(track)}>
              {track.coverUrl ? <img src={track.coverUrl} alt="" /> : <Disc3 size={18} />}
              <span><strong>{track.name}</strong><small>{track.artists.join(", ")}</small></span><Play size={13} fill="currentColor" />
            </button>
          ))}
        </div>
      </>
    ) : (
      <div className="spotify-playlist-grid">
        {spotifyPlaylists.map((playlist) => (
          <button key={playlist.id} type="button" onClick={() => {
            setSelectedSpotifyPlaylist(playlist);
            setSpotifyPlaylistTracks([]);
            void getSpotifyPlaylistTracks(playlist.id).then(setSpotifyPlaylistTracks).catch((error) => { console.error(error); setMusicError("Could not open this Spotify playlist."); });
          }}>
            <div className="spotify-playlist-art">{playlist.coverUrl ? <img src={playlist.coverUrl} alt="" /> : <Disc3 size={24} />}</div>
            <strong>{playlist.name}</strong><span>{playlist.trackCount} tracks</span>
          </button>
        ))}
      </div>
    )}
  </section>
)}

{musicSection === "playlists" && musicView !== "mine" && (
  <section className="music-playlist-board"><header><div><span>playlist</span><strong>{playlistTitle}</strong></div><small>{visibleSongs.length} songs</small></header><p>{musicView === "ours" ? "Songs that became part of your story together live here." : "Dominic's own playlists will grow here with his musical autonomy."}</p></section>
)}

{musicSection === "recent" && (
  <section className="spotify-library-paper">
    <header className="spotify-library-heading"><div><span>listening history</span><strong>{musicView === "mine" ? "Recently played" : musicView === "dominic" ? "Dominic recently" : "Recently together"}</strong></div></header>
    {musicView === "mine" ? <div className="spotify-compact-track-list">{spotifyRecentTracks.map((track) => <button key={track.id} type="button" onClick={() => playSpotifyTopTrack(track)}>{track.coverUrl ? <img src={track.coverUrl} alt="" /> : <Disc3 size={18} />}<span><strong>{track.name}</strong><small>{track.artists.join(", ")}</small></span><Play size={13} fill="currentColor" /></button>)}</div> : <p className="music-empty-note">This history will appear when {musicView === "dominic" ? "Dominic starts listening on his own." : "you actually listen together."}</p>}
  </section>
)}

{musicSection === "favorites" && musicView === "mine" && (
  <section className="spotify-library-paper">
    <header className="spotify-library-heading"><div><span>from your Spotify</span><strong>Liked Songs</strong></div><small>{spotifyLibraryLoading ? "loading…" : `${spotifyLikedTracks.length} liked`}</small></header>
    <div className="spotify-compact-track-list spotify-liked-track-list">
      {spotifyLikedTracks.map((track) => <button key={track.id} type="button" onClick={() => playSpotifyTopTrack(track)}>{track.coverUrl ? <img src={track.coverUrl} alt="" /> : <Disc3 size={18} />}<span><strong>{track.name}</strong><small>{track.artists.join(", ")}</small></span><Play size={13} fill="currentColor" /></button>)}
    </div>
  </section>
)}

{musicSection === "queue" && (
  <section className="spotify-queue-panel music-section-panel">
    <header>
      <span>
        up next
      </span>

      <button
        type="button"
        onClick={() =>
          void refreshSpotifyQueue()
        }
      >
        {spotifyQueueLoading
          ? "refreshing…"
          : "refresh"}
      </button>
    </header>

    {spotifyQueue.length === 0 ? (
      <p>
        Nothing in the queue yet.
      </p>
    ) : (
      <div className="spotify-queue-list">
        {spotifyQueue.map(
          (track, index) => (
            <article
              key={`${track.uri}-${index}`}
              className="spotify-queue-item"
            >
              {track.coverUrl ? (
                <img
                  src={track.coverUrl}
                  alt=""
                />
              ) : (
                <Disc3
                  size={18}
                  strokeWidth={1.25}
                />
              )}

              <div>
                <strong>
                  {track.name}
                </strong>

                <span>
                  {track.artist}
                </span>
              </div>
            </article>
          )
        )}
      </div>
    )}
  </section>
)}
      
      {musicSection !== "library" && !(musicSection === "favorites" && musicView !== "mine") ? null : addingSong ? (
        <section className="music-empty">
          <small>
            new song
          </small>

          <h2>
            Add a song
          </h2>

          <div className="music-spotify-search">
  <input
    type="text"
    value={spotifyQuery}
    onChange={(event) =>
      setSpotifyQuery(
        event.target.value
      )
    }
    placeholder="Search Spotify"
  />

  <button
    type="button"
    onClick={() =>
      void searchSpotify()
    }
    disabled={
      searchingSpotify ||
      !spotifyQuery.trim()
    }
  >
    {searchingSpotify
      ? "Searching…"
      : "Search"}
  </button>
</div>

{spotifyResults.length > 0 && (
  <div className="music-spotify-results">
    {spotifyResults.map(
      (track) => (
        <button
          key={track.id}
          type="button"
          onClick={() =>
            chooseSpotifyTrack(
              track
            )
          }
        >
          {track.coverUrl && (
            <img
              src={track.coverUrl}
              alt=""
            />
          )}

          <span>
            <strong>
              {track.name}
            </strong>

            <small>
              {track.artists.join(
                ", "
              )}
            </small>
          </span>
        </button>
      )
    )}
  </div>
)}
          
          <input
            type="text"
            value={songTitle}
            onChange={(event) =>
              setSongTitle(
                event.target.value
              )
            }
            placeholder="Song title"
            autoFocus
          />

          <input
            type="text"
            value={songArtist}
            onChange={(event) =>
              setSongArtist(
                event.target.value
              )
            }
            placeholder="Artist"
          />

          <input
            type="text"
            value={songAlbum}
            onChange={(event) =>
              setSongAlbum(
                event.target.value
              )
            }
            placeholder="Album (optional)"
          />

          <textarea
            value={songNote}
            onChange={(event) =>
              setSongNote(
                event.target.value
              )
            }
            placeholder="Why does this song matter?"
            rows={4}
          />

          <div className="diary-editor-actions">
            <button
              type="button"
              onClick={() => {
                setAddingSong(false);
                setSongTitle("");
                setSongArtist("");
                setSongAlbum("");
                setSongNote("");
                setSpotifyQuery("");
                setSelectedSpotifyTrack(null);
setSpotifyResults([]);
              }}
            >
              Cancel
            </button>

            <button
              type="button"
              className="gallery-add-button"
              disabled={
                !songTitle.trim() ||
                !songArtist.trim()
              }
              onClick={
                saveSong
              }
            >
              Save song
            </button>
          </div>
        </section>
      ) : loadingSongs ? (
        <section className="music-empty">
          <p>
            Opening the record shelf…
          </p>
        </section>
     ) : displayedSongs.length ===
        0 ? (
        <section className="music-empty">
          <div
            className="music-empty-icon"
            aria-hidden="true"
          >
            <Disc3
              size={28}
              strokeWidth={1.25}
            />
          </div>

          <small>
            {musicView === "mine"
              ? "my music"
              : musicView ===
                  "dominic"
                ? "Dominic's music"
                : "our soundtrack"}
          </small>

          <h2>
            No songs here yet.
          </h2>

          <p>
            A song only enters this part
            of the world after it is actually
            kept here.
          </p>

          <button
            type="button"
            className="gallery-add-button"
            onClick={() =>
              setAddingSong(true)
            }
          >
            ＋ Add song
          </button>
        </section>
      ) : (
        <>
          <div className="music-library">
{displayedSongs.map(
  (song) => {
                const artist =
                  typeof song.data
                    ?.artist ===
                  "string"
                    ? song.data.artist
                    : "Unknown artist";

                const album =
                  typeof song.data
                    ?.album ===
                  "string"
                    ? song.data.album
                    : null;

                const coverUrl =
  typeof song.data?.coverUrl ===
  "string"
    ? song.data.coverUrl
    : null;

const spotifyUrl =
  typeof song.data?.spotifyUrl ===
  "string"
    ? song.data.spotifyUrl
    : null;
                
             const savedSpotifyUri =
  typeof song.data?.spotifyUri ===
  "string"
    ? song.data.spotifyUri
    : null;

const spotifyUri =
  savedSpotifyUri ??
  getSpotifyUriFromUrl(spotifyUrl);
                
                return (
                  <article
                    key={song.id}
                    className="music-track"
                  >
                    <div className="music-record" aria-hidden="true">
                      {coverUrl ? (
                        <img src={coverUrl} alt="" />
                      ) : (
                        <Disc3 size={24} strokeWidth={1.2} />
                      )}
                    </div>

                    <div className="music-track-copy">
                      <small>{musicView === "ours" ? "ours" : musicView}</small>
                      <strong>{song.title ?? "Untitled song"}</strong>
                      <span>{artist}</span>
                      {album && <em>{album}</em>}
                      {song.body && <p>{song.body}</p>}

                      <button
                        type="button"
                        className="music-connections-link"
                        onClick={() => setSelectedSongId(song.id)}
                      >
                        ↳ connections
                      </button>
                    </div>

                    <div className="music-track-actions">
                      <button
                        type="button"
                        className="music-listen-button"
                        aria-label="Listen now"
                        disabled={!spotifyUri}
                        onClick={() =>
                          startListeningToSong({
                            song,
                            artist,
                            coverUrl,
                            spotifyUrl,
                            spotifyUri,
                            owner:
                              musicView === "mine"
                                ? "alloah"
                                : musicView === "dominic"
                                  ? "dominic"
                                  : "together",
                          })
                        }
                      >
                        {spotifyPlayerLoading ? "…" : <Play size={14} fill="currentColor" />}
                      </button>

                      <button
                        type="button"
                        className={song.data?.favorite === true ? "music-favorite-button active" : "music-favorite-button"}
                        aria-label={song.data?.favorite === true ? "Remove from favorites" : "Add to favorites"}
                        aria-pressed={song.data?.favorite === true}
                        onClick={() => void toggleSongFavorite(song)}
                      >
                        <Heart size={14} fill={song.data?.favorite === true ? "currentColor" : "none"} />
                      </button>

                      <button
                        type="button"
                        className="music-queue-button"
                        aria-label="Add to queue"
                        title="Add to queue"
                        disabled={!spotifyUri}
                        onClick={() => {
                          if (!spotifyUri) return;
                          void addSpotifyUriToQueue(spotifyUri)
                            .then(() => {
                              setSpotifyQueueOpen(true);
                              return refreshSpotifyQueue();
                            })
                            .catch((error) => {
                              console.error(error);
                              setMusicError(error instanceof Error ? error.message : "Could not add to queue.");
                            });
                        }}
                      >
                        queue
                      </button>

                      <button
                        type="button"
                        className="music-remove-button"
                        aria-label="Remove saved song"
                        title="Remove"
                        onClick={() => void removeSavedSong(song)}
                      >
                        ×
                      </button>
                    </div>
                  </article>
                );
              }
            )}
          </div>

          <button
            type="button"
            className="gallery-add-button"
            onClick={() =>
              setAddingSong(true)
            }
          >
            ＋ Add another song
          </button>
        </>
      )}

      {musicError && (
        <p role="alert">
          {musicError}
        </p>
      )}

      <section className="music-rule">
        <p>
          Music can be yours, Dominic's or shared.
          A shared song does not imply a memory or
          relationship milestone until it is actually
          connected to one.
        </p>
      </section>
    </section>
  );
}
function TimelineScreen({
  onOpen,
}: {
  onOpen: (screen: Screen) => void;
}) {
  const { session } = usePrivateDiario();

  const [timelineView, setTimelineView] =
    useState<
      "all" | "lived" | "planned"
    >("all");

  const [timelineItems, setTimelineItems] =
    useState<DiarioItem[]>([]);

  const [loadingTimeline, setLoadingTimeline] =
    useState(true);

  const [timelineError, setTimelineError] =
    useState<string | null>(null);

  useEffect(() => {
    let active = true;

    setLoadingTimeline(true);
    setTimelineError(null);

    getTimelineItems(
      session.user.id
    )
      .then((loadedItems) => {
        if (!active) return;

        setTimelineItems(
          loadedItems
        );

        setLoadingTimeline(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load Timeline:",
          loadError
        );

        setTimelineError(
          "The timeline could not be opened right now."
        );

        setLoadingTimeline(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

  const visibleEntries =
    timelineItems.filter((item) => {
      const isPlanned =
        !item.event_at &&
        Boolean(item.planned_for);

      if (timelineView === "planned") {
        return isPlanned;
      }

      if (timelineView === "lived") {
        return !isPlanned;
      }

      return true;
    });

  const sortedEntries = [
    ...visibleEntries,
  ].sort((first, second) => {
    const firstDate =
      first.event_at ??
      first.planned_for ??
      first.created_at;

    const secondDate =
      second.event_at ??
      second.planned_for ??
      second.created_at;

    return (
      new Date(firstDate).getTime() -
      new Date(secondDate).getTime()
    );
  });

  const todayLabel =
    new Intl.DateTimeFormat(
      "en-US",
      {
        month: "long",
        day: "numeric",
        year: "numeric",
      }
    ).format(new Date());

  const itemLabel = (
    item: DiarioItem
  ) => {
    if (
      item.kind ===
      "story_memory"
    ) {
      return "memory";
    }

    if (
      item.kind ===
      "home_change"
    ) {
      return "home";
    }

    return item.kind;
  };
const openTimelineItem = (
  item: DiarioItem
) => {
  switch (item.kind) {
    case "story_memory":
      onOpen("memories");
      break;

    case "photo":
      onOpen("gallery");
      break;

    case "letter":
      onOpen("letters");
      break;

    case "song":
      onOpen("music");
      break;

    case "date":
      onOpen("dates");
      break;

 case "diary":
  onOpen("diary");
  break;

case "place":
  onOpen("world");
  break;

case "keepsake":
  onOpen("keepsakes");
  break;

case "clothing":
case "look":
  onOpen("wardrobe");
  break;

case "home_change":
  onOpen("home");
  break;

default:
  break;
  }
};
  return (
    <section className="timeline-screen timeline-live">
      <ScreenIntro
        eyebrow="The continuous story"
        title="Timeline"
      >
        <p className="intro-copy">
          everything that changes the world
          can appear here in chronological order.
        </p>
      </ScreenIntro>

      <div
        className="timeline-filter"
        role="tablist"
        aria-label="Timeline view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={
            timelineView === "all"
          }
          className={
            timelineView === "all"
              ? "active"
              : ""
          }
          onClick={() =>
            setTimelineView("all")
          }
        >
          All
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            timelineView === "lived"
          }
          className={
            timelineView === "lived"
              ? "active"
              : ""
          }
          onClick={() =>
            setTimelineView("lived")
          }
        >
          Lived
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            timelineView === "planned"
          }
          className={
            timelineView === "planned"
              ? "active"
              : ""
          }
          onClick={() =>
            setTimelineView("planned")
          }
        >
          Planned
        </button>
      </div>

      {loadingTimeline ? (
        <section className="timeline-empty">
          <p>
            Opening the timeline…
          </p>
        </section>
      ) : sortedEntries.length === 0 ? (
        <section className="timeline-empty">
          <div
            className="timeline-empty-icon"
            aria-hidden="true"
          >
            <Clock
              size={27}
              strokeWidth={1.3}
            />
          </div>

          <small>
            {todayLabel}
          </small>

          <h2>
            The timeline begins now.
          </h2>

          <p>
            There is no invented history before
            this point. As real days, plans and
            changes happen, they can join the
            timeline automatically.
          </p>
        </section>
      ) : (
        <div
          className="timeline-stream"
          aria-label="Life timeline"
        >
          {sortedEntries.map(
            (entry) => {
              const entryDate =
                entry.event_at ??
                entry.planned_for ??
                entry.created_at;

              const isPlanned =
                !entry.event_at &&
                Boolean(
                  entry.planned_for
                );

             return (
  <button
    key={entry.id}
    type="button"
    className={`timeline-entry timeline-entry-${itemLabel(
      entry
    )}`}
    onClick={() =>
      openTimelineItem(entry)
    }
  >
                  <span
                    className="timeline-entry-dot"
                    aria-hidden="true"
                  />

                  <time>
                    {new Intl.DateTimeFormat(
                      "en-US",
                      {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      }
                    ).format(
                      new Date(
                        entryDate
                      )
                    )}
                  </time>

                  <div>
                    <small>
                      {isPlanned
                        ? "planned"
                        : itemLabel(
                            entry
                          )}
                    </small>

                    <strong>
                      {entry.title ??
                        (entry.kind ===
                        "diary"
                          ? "Diary entry"
                          : "Untitled")}
                    </strong>

                    {entry.body && (
                      <p>
                        {entry.body}
                      </p>
                    )}
                  </div>
                </button>
              );
            }
          )}
        </div>
      )}

      {timelineError && (
        <p role="alert">
          {timelineError}
        </p>
      )}

      <section className="timeline-explainer">
        <p>
          Memories tells the story of a moment.
          Calendar tells when it happened.
          Timeline shows how everything continues
          from one moment into the next.
        </p>
      </section>
    </section>
  );
}
function CalendarScreen({
  onOpen,
}: {
  onOpen: (screen: Screen) => void;
}) {
  const today = new Date();

  const [viewDate, setViewDate] = useState(
    () =>
      new Date(
        today.getFullYear(),
        today.getMonth(),
        1
      )
  );

  const [selectedDate, setSelectedDate] =
    useState(
      () =>
        new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate()
        )
    );

  const { session } = usePrivateDiario();

  const [calendarItems, setCalendarItems] =
    useState<DiarioItem[]>([]);

  const [loadingCalendar, setLoadingCalendar] =
    useState(true);

  const [calendarError, setCalendarError] =
    useState<string | null>(null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  useEffect(() => {
    let active = true;

    const monthStart =
      new Date(
        year,
        month,
        1
      );

    const nextMonthStart =
      new Date(
        year,
        month + 1,
        1
      );

    setLoadingCalendar(true);
    setCalendarError(null);

    getCalendarItems({
      userId: session.user.id,
      start:
        monthStart.toISOString(),
      end:
        nextMonthStart.toISOString(),
    })
      .then((loadedItems) => {
        if (!active) return;

        setCalendarItems(
          loadedItems
        );

        setLoadingCalendar(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load Calendar:",
          loadError
        );

        setCalendarError(
          "The calendar could not be opened right now."
        );

        setLoadingCalendar(false);
      });

    return () => {
      active = false;
    };
  }, [
    session.user.id,
    year,
    month,
  ]);

  const firstWeekday = new Date(
    year,
    month,
    1
  ).getDay();

  const daysInMonth = new Date(
    year,
    month + 1,
    0
  ).getDate();

  const monthCells = Array.from(
    { length: 42 },
    (_, index) => {
      const day =
        index - firstWeekday + 1;

      if (
        day < 1 ||
        day > daysInMonth
      ) {
        return null;
      }

      return new Date(
        year,
        month,
        day
      );
    }
  );

  const weekdayLabels = [
    "S",
    "M",
    "T",
    "W",
    "T",
    "F",
    "S",
  ];

  const dateKey = (date: Date) => {
    const y = date.getFullYear();
    const m = String(
      date.getMonth() + 1
    ).padStart(2, "0");
    const d = String(
      date.getDate()
    ).padStart(2, "0");

    return `${y}-${m}-${d}`;
  };

    const itemDateKey = (
    item: DiarioItem
  ) => {
    const dateValue =
      item.event_at ??
      item.planned_for;

    if (!dateValue) {
      return null;
    }

    return dateKey(
      new Date(dateValue)
    );
  };

  const selectedKey =
    dateKey(selectedDate);

  const selectedItems =
    calendarItems.filter(
      (item) =>
        itemDateKey(item) ===
        selectedKey
    );

  const isSameDay = (
    first: Date,
    second: Date
  ) =>
    first.getFullYear() ===
      second.getFullYear() &&
    first.getMonth() ===
      second.getMonth() &&
    first.getDate() ===
      second.getDate();

  const changeMonth = (
    offset: number
  ) => {
    const nextMonth = new Date(
      year,
      month + offset,
      1
    );

    setViewDate(nextMonth);
    setSelectedDate(nextMonth);
  };

  const monthLabel =
    new Intl.DateTimeFormat(
      "en-US",
      {
        month: "long",
        year: "numeric",
      }
    ).format(viewDate);

  const selectedLabel =
    new Intl.DateTimeFormat(
      "en-US",
      {
        weekday: "long",
        month: "long",
        day: "numeric",
      }
    ).format(selectedDate);
const openCalendarItem = (
  item: DiarioItem
) => {
  switch (item.kind) {
    case "story_memory":
      onOpen("memories");
      break;

    case "photo":
      onOpen("gallery");
      break;

    case "letter":
      onOpen("letters");
      break;

    case "song":
      onOpen("music");
      break;

    case "date":
      onOpen("dates");
      break;

case "diary":
  onOpen("diary");
  break;

case "place":
  onOpen("places");
  break;

case "keepsake":
  onOpen("keepsakes");
  break;

case "clothing":
case "look":
  onOpen("wardrobe");
  break;

case "home_change":
  onOpen("home");
  break;

default:
  break;
  }
};
  return (
    <section className="calendar-screen calendar-live">
      <ScreenIntro
        eyebrow="What happened · what is planned"
        title="Calendar"
      >
        <p className="intro-copy">
          every real day can hold its
          photos, letters, memories,
          dates and plans.
        </p>
      </ScreenIntro>

      <section className="calendar-month">
        <header className="calendar-month-header">
          <button
            type="button"
            onClick={() =>
              changeMonth(-1)
            }
            aria-label="Previous month"
          >
            ‹
          </button>

          <strong>
            {monthLabel}
          </strong>

          <button
            type="button"
            onClick={() =>
              changeMonth(1)
            }
            aria-label="Next month"
          >
            ›
          </button>
        </header>

        <div
          className="calendar-weekdays"
          aria-hidden="true"
        >
          {weekdayLabels.map(
            (label, index) => (
              <span
                key={`${label}-${index}`}
              >
                {label}
              </span>
            )
          )}
        </div>

        <div className="calendar-grid">
          {monthCells.map(
            (date, index) => {
              if (!date) {
                return (
                  <span
                    key={`empty-${index}`}
                    className="calendar-day-empty"
                    aria-hidden="true"
                  />
                );
              }

              const key =
                dateKey(date);

                     const hasItems =
                calendarItems.some(
                  (item) =>
                    itemDateKey(item) ===
                    key
                );
              const selected =
                isSameDay(
                  date,
                  selectedDate
                );

              const current =
                isSameDay(
                  date,
                  today
                );

              return (
                <button
                  key={key}
                  type="button"
                  className={[
                    "calendar-day",
                    selected
                      ? "selected"
                      : "",
                    current
                      ? "today"
                      : "",
                    hasItems
                      ? "has-items"
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() =>
                    setSelectedDate(date)
                  }
                  aria-label={
                    new Intl.DateTimeFormat(
                      "en-US",
                      {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      }
                    ).format(date)
                  }
                  aria-pressed={
                    selected
                  }
                >
                  <span>
                    {date.getDate()}
                  </span>

                  {hasItems && (
                    <i
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            }
          )}
        </div>
      </section>

      <section className="calendar-day-detail">
        <header>
          <span>
            selected day
          </span>

          <strong>
            {selectedLabel}
          </strong>
        </header>

        {selectedItems.length === 0 ? (
          <div className="calendar-day-empty-state">
            <CalendarIcon
              size={22}
              strokeWidth={1.35}
            />

            <p>
              Nothing is attached to
              this day yet.
            </p>

            <small>
              Real plans and lived
              moments will appear here
              without duplicating their
              original objects.
            </small>
          </div>
        ) : (
          <div className="calendar-day-items">
                    {selectedItems.map(
  (item) => (
    <button
      key={item.id}
      type="button"
      className={`calendar-item calendar-item-${item.kind}`}
      onClick={() =>
        openCalendarItem(item)
      }
    >
               <span>
  {item.kind === "story_memory"
    ? "memory"
    : item.kind === "photo"
      ? "photo"
      : item.kind === "letter"
        ? "letter"
        : item.kind === "song"
          ? "music"
          : item.kind === "date"
            ? "date"
            : item.kind === "diary"
              ? "diary"
              : item.kind}
</span>

                    <strong>
                      {item.title ??
                        (item.kind === "diary"
                          ? "Diary entry"
                          : "Untitled")}
                    </strong>

                    <ChevronRight
                      size={16}
                    />
                  </button>
                )
              )}
          </div>
        )}
      </section>

      <section className="calendar-legend">
        <p>
          Past days show what really
          happened. Future days can hold
          plans. The same object can also
          appear in Memories or Timeline
          without being copied.
        </p>
      </section>
    </section>
  );
}

function MemoriesScreen() {
  const { session } = usePrivateDiario();

  const [memoryFilter, setMemoryFilter] = useState<
    "all" | "photos" | "letters" | "music" | "dates"
  >("all");

  const [memories, setMemories] =
    useState<DiarioItem[]>([]);

  const [loadingMemories, setLoadingMemories] =
    useState(true);

  const [creatingMemory, setCreatingMemory] =
    useState(false);

  const [memoryTitle, setMemoryTitle] =
    useState("");

  const [memoryBody, setMemoryBody] =
    useState("");

  const [memoryError, setMemoryError] =
    useState<string | null>(null);

  const [selectedMemory, setSelectedMemory] =
    useState<DiarioItem | null>(null);

  const [memoryItemIds, setMemoryItemIds] =
    useState<string[]>([]);

  const [loadingMemoryItems, setLoadingMemoryItems] =
    useState(false);

   const [editingMemoryItems, setEditingMemoryItems] =
    useState(false);

  const [memoryChoices, setMemoryChoices] =
    useState<DiarioItem[]>([]);

  const [connectedMemoryItems, setConnectedMemoryItems] =
  useState<DiarioItem[]>([]);
  const [
  memoryItemsByMemoryId,
  setMemoryItemsByMemoryId,
] = useState<
  Record<string, DiarioItem[]>
>({});
const startEditingMemoryItems = async () => {
  if (!selectedMemory) {
    return;
  }

  setMemoryError(null);

  try {
    const [
      loadedPhotos,
      loadedLetters,
      loadedSongs,
      loadedDates,
    ] = await Promise.all([
      getGalleryPhotos(
        session.user.id
      ),
      getLetters(
        session.user.id
      ),
      getSongs(
        session.user.id
      ),
      getDates(
        session.user.id
      ),
    ]);

    setMemoryChoices([
      ...loadedPhotos.map(
        (photo) => photo.item
      ),
      ...loadedLetters,
      ...loadedSongs,
      ...loadedDates,
    ]);

    setEditingMemoryItems(true);
  } catch (loadError) {
    console.error(
      "Could not load Memory items:",
      loadError
    );

    setMemoryError(
      "Photos, letters, music and dates could not be opened."
    );
  }
};
  useEffect(() => {
    let active = true;

    setLoadingMemories(true);
    setMemoryError(null);

    getMemories(session.user.id)
      .then((loadedMemories) => {
        if (!active) return;

        setMemories(loadedMemories);
        setLoadingMemories(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load Memories:",
          loadError
        );

        setMemoryError(
          "Memories could not be opened right now."
        );

        setLoadingMemories(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

  useEffect(() => {
  let active = true;

  if (memories.length === 0) {
    setMemoryItemsByMemoryId({});
    return () => {
      active = false;
    };
  }

  const loadMemoryConnections =
    async () => {
      try {
        const [
          loadedPhotos,
          loadedLetters,
          loadedSongs,
          loadedDates,
          memoryLinks,
        ] = await Promise.all([
          getGalleryPhotos(
            session.user.id
          ),
          getLetters(
            session.user.id
          ),
          getSongs(
            session.user.id
          ),
          getDates(
            session.user.id
          ),
          Promise.all(
            memories.map(
              async (memory) => {
                const itemIds =
                  await getMemoryItemIds({
                    userId:
                      session.user.id,
                    memoryId:
                      memory.id,
                  });

                return [
                  memory.id,
                  itemIds,
                ] as const;
              }
            )
          ),
        ]);

        if (!active) return;

        const allItems = [
          ...loadedPhotos.map(
            (photo) => photo.item
          ),
          ...loadedLetters,
          ...loadedSongs,
          ...loadedDates,
        ];

        const nextMap: Record<
          string,
          DiarioItem[]
        > = {};

        memoryLinks.forEach(
          ([memoryId, itemIds]) => {
            nextMap[memoryId] =
              allItems.filter(
                (item) =>
                  itemIds.includes(
                    item.id
                  )
              );
          }
        );

        setMemoryItemsByMemoryId(
          nextMap
        );
      } catch (loadError) {
        console.error(
          "Could not load Memory connections:",
          loadError
        );
      }
    };

  void loadMemoryConnections();

  return () => {
    active = false;
  };
}, [memories, session.user.id]);
  
  const saveMemory = async () => {
    if (!memoryTitle.trim()) {
      return;
    }

    setMemoryError(null);

    try {
      const savedMemory =
        await createMemory({
          userId: session.user.id,
          title: memoryTitle,
          body: memoryBody,
        });

      setMemories((currentMemories) => [
        savedMemory,
        ...currentMemories,
      ]);

      setMemoryTitle("");
      setMemoryBody("");
      setCreatingMemory(false);
    } catch (saveError) {
      console.error(
        "Could not create Memory:",
        saveError
      );

      setMemoryError(
        "The memory could not be saved. Try again."
      );
    }
  };

const openMemory = async (
  memory: DiarioItem
) => {
  setSelectedMemory(memory);
  setLoadingMemoryItems(true);
  setEditingMemoryItems(false);
  setMemoryError(null);
  setConnectedMemoryItems([]);

  try {
    const [
      itemIds,
      loadedPhotos,
      loadedLetters,
      loadedSongs,
      loadedDates,
    ] = await Promise.all([
      getMemoryItemIds({
        userId: session.user.id,
        memoryId: memory.id,
      }),

      getGalleryPhotos(
        session.user.id
      ),

      getLetters(
        session.user.id
      ),

      getSongs(
        session.user.id
      ),

      getDates(
        session.user.id
      ),
    ]);

    setMemoryItemIds(itemIds);

    const allItems = [
      ...loadedPhotos.map(
        (photo) => photo.item
      ),
      ...loadedLetters,
      ...loadedSongs,
      ...loadedDates,
    ];

    setConnectedMemoryItems(
      allItems.filter((item) =>
        itemIds.includes(item.id)
      )
    );
  } catch (openError) {
    console.error(
      "Could not open Memory:",
      openError
    );

    setMemoryError(
      "The memory could not be opened."
    );
  } finally {
    setLoadingMemoryItems(false);
  }
};

  const filters = [
    { id: "all", label: "All" },
    { id: "photos", label: "Photos" },
    { id: "letters", label: "Letters" },
    { id: "music", label: "Music" },
    { id: "dates", label: "Dates" },
  ] as const;

const visibleMemories =
  memoryFilter === "all"
    ? memories
    : memories.filter(
        (memory) => {
          const connectedItems =
            memoryItemsByMemoryId[
              memory.id
            ] ?? [];

          const wantedKind =
            memoryFilter ===
            "photos"
              ? "photo"
              : memoryFilter ===
                  "letters"
                ? "letter"
                : memoryFilter ===
                    "music"
                  ? "song"
                  : memoryFilter ===
                      "dates"
                    ? "date"
                    : null;

          if (!wantedKind) {
            return true;
          }

          return connectedItems.some(
            (item) =>
              item.kind ===
              wantedKind
          );
        }
      );
  return (
    <section className="memories-screen memories-live">
      <ScreenIntro
        eyebrow="Moments that actually happened"
        title="Memories"
      >
        <p className="intro-copy">
          one timeline connecting the real pieces of your life together.
        </p>
      </ScreenIntro>

      <div
        className="memories-filter"
        role="tablist"
        aria-label="Memory type"
      >
        {filters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            role="tab"
            aria-selected={memoryFilter === filter.id}
            className={
              memoryFilter === filter.id
                ? "active"
                : ""
            }
            onClick={() =>
              setMemoryFilter(filter.id)
            }
          >
            {filter.label}
          </button>
        ))}
      </div>

      {selectedMemory ? (
        <section className="memories-empty">
          <button
            type="button"
           onClick={() => {
  setSelectedMemory(null);
  setMemoryItemIds([]);
  setConnectedMemoryItems([]);
  setEditingMemoryItems(false);
}}
          >
            ← Back to memories
          </button>

          <small>
            memory
          </small>

          <h2>
            {selectedMemory.title ??
              "Untitled memory"}
          </h2>

          {selectedMemory.event_at && (
            <time>
              {new Intl.DateTimeFormat(
                "en-US",
                {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                }
              ).format(
                new Date(
                  selectedMemory.event_at
                )
              )}
            </time>
          )}

          {selectedMemory.body && (
            <p>
              {selectedMemory.body}
            </p>
          )}

             {loadingMemoryItems ? (
            <p>
              Opening memory…
            </p>
          ) : editingMemoryItems ? (
            <section className="memory-source-list">
              <button
                type="button"
                onClick={() =>
                  setEditingMemoryItems(
                    false
                  )
                }
              >
                Done
              </button>

              {memoryChoices.length === 0 ? (
                <p>
                  No photos or letters available yet.
                </p>
              ) : (
                memoryChoices.map(
                  (item) => {
                    const isConnected =
                      memoryItemIds.includes(
                        item.id
                      );

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={async () => {
                          if (!selectedMemory) {
                            return;
                          }

                          setMemoryError(null);

                          try {
                            if (isConnected) {
                              await removeItemFromMemory({
                                userId:
                                  session.user.id,
                                memoryId:
                                  selectedMemory.id,
                                itemId:
                                  item.id,
                              });

                              setMemoryItemIds(
                                (currentIds) =>
                                  currentIds.filter(
                                    (id) =>
                                      id !==
                                      item.id
                                  )
                              );
                              setConnectedMemoryItems(
  (currentItems) =>
    currentItems.filter(
      (currentItem) =>
        currentItem.id !==
        item.id
    )
);
                            } else {
                              await addItemToMemory({
                                userId:
                                  session.user.id,
                                memoryId:
                                  selectedMemory.id,
                                itemId:
                                  item.id,
                              });

                              setMemoryItemIds(
                                (currentIds) => [
                                  ...currentIds,
                                  item.id,
                                ]
                              );
                              setConnectedMemoryItems(
  (currentItems) => [
    ...currentItems,
    item,
  ]
);
                            }
                          } catch (
                            updateError
                          ) {
                            console.error(
                              "Could not update Memory:",
                              updateError
                            );

                            setMemoryError(
                              "The memory could not be updated."
                            );
                          }
                        }}
                      >
                    <span>
  {item.kind === "photo"
    ? "Photo"
    : item.kind === "letter"
      ? "Letter"
      : item.kind === "song"
        ? "Music"
        : item.kind === "date"
          ? "Date"
          : "Item"}
</span>

                        <strong>
  {item.title ??
    (item.kind === "photo"
      ? "Photo"
      : item.kind === "letter"
        ? "Untitled letter"
        : item.kind === "song"
          ? "Untitled song"
          : item.kind === "date"
            ? "Untitled date"
            : "Untitled item")}
</strong>

                        <small>
                          {isConnected
                            ? "Remove"
                            : "Add"}
                        </small>
                      </button>
                    );
                  }
                )
              )}
            </section>
        ) : (
  <>
    {connectedMemoryItems.length === 0 ? (
      <p>
        Nothing is connected to this memory yet.
      </p>
    ) : (
      <div className="memory-connected-items">
        {connectedMemoryItems.map(
          (item) => (
            <article
              key={item.id}
              className={`memory-connected-item memory-kind-${item.kind}`}
            >
              <small>
                {item.kind === "photo"
                  ? "Photo"
                  : item.kind === "letter"
                    ? "Letter"
                    : item.kind === "song"
                      ? "Music"
                      : item.kind === "date"
                        ? "Date"
                        : "Memory item"}
              </small>

              <strong>
                {item.title ??
                  (item.kind === "photo"
                    ? "Photo"
                    : item.kind === "letter"
                      ? "Untitled letter"
                      : item.kind === "song"
                        ? "Untitled song"
                        : item.kind === "date"
                          ? "Untitled date"
                          : "Untitled item")}
              </strong>

              {item.body && (
                <p>
                  {item.body}
                </p>
              )}

              {item.event_at && (
                <time
                  dateTime={
                    item.event_at
                  }
                >
                  {new Intl.DateTimeFormat(
                    "en-US",
                    {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    }
                  ).format(
                    new Date(
                      item.event_at
                    )
                  )}
                </time>
              )}
            </article>
          )
        )}
      </div>
    )}

    <button
      type="button"
      className="gallery-add-button"
      onClick={
        startEditingMemoryItems
      }
    >
      ＋ Add or remove items
    </button>
  </>
)}
        </section>
      ) : creatingMemory ? (
        <section className="memories-empty">
          <small>
            new memory
          </small>

          <h2>
            Keep this moment
          </h2>

          <input
            type="text"
            value={memoryTitle}
            onChange={(event) =>
              setMemoryTitle(
                event.target.value
              )
            }
            placeholder="Memory title"
            autoFocus
          />

          <textarea
            value={memoryBody}
            onChange={(event) =>
              setMemoryBody(
                event.target.value
              )
            }
            placeholder="What happened?"
            rows={8}
          />

          <div className="diary-editor-actions">
            <button
              type="button"
              onClick={() => {
                setCreatingMemory(false);
                setMemoryTitle("");
                setMemoryBody("");
                setMemoryError(null);
              }}
            >
              Cancel
            </button>

            <button
              type="button"
              className="gallery-add-button"
              onClick={saveMemory}
              disabled={
                !memoryTitle.trim()
              }
            >
              Keep memory
            </button>
          </div>
        </section>
      ) : visibleMemories.length === 0 ? (
        <section className="memories-empty">
          <div
            className="memories-empty-mark"
            aria-hidden="true"
          >
            <Heart
              size={27}
              strokeWidth={1.3}
            />
          </div>

          <small>
            beginning
          </small>

          <h2>
            Your story starts here.
          </h2>

          <p>
            Nothing has been turned into a memory yet.
            Real photos, conversations, songs,
            letters and dates can connect here after
            they actually happen.
          </p>

          <button
            type="button"
            className="gallery-add-button"
            onClick={() =>
              setCreatingMemory(true)
            }
          >
            ＋ Create memory
          </button>

          <div className="memory-source-list">
            <div>
              <ImageIcon
                size={18}
                strokeWidth={1.4}
              />

              <span>
                <strong>Gallery</strong>
                <small>real photos</small>
              </span>
            </div>

            <div>
              <Mail
                size={18}
                strokeWidth={1.4}
              />

              <span>
                <strong>Letters</strong>
                <small>written and received</small>
              </span>
            </div>

            <div>
              <Music2
                size={18}
                strokeWidth={1.4}
              />

              <span>
                <strong>Music</strong>
                <small>songs tied to moments</small>
              </span>
            </div>

            <div>
              <MapPin
                size={18}
                strokeWidth={1.4}
              />

              <span>
                <strong>Dates</strong>
                <small>places you actually went</small>
              </span>
            </div>
          </div>
        </section>
      ) : (
        <div
          className="memories-timeline"
          aria-label="Memory timeline"
        >
          {visibleMemories.map(
            (memory) => (
              <button
                key={memory.id}
                type="button"
                className="memory-entry memory-story"
                onClick={() =>
                  openMemory(memory)
                }
              >
                <span className="memory-timeline-dot" />

                <time>
                  {memory.event_at
                    ? new Intl.DateTimeFormat(
                        "en-US",
                        {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        }
                      ).format(
                        new Date(
                          memory.event_at
                        )
                      )
                    : "Memory"}
                </time>

                <div>
                  <strong>
                    {memory.title ??
                      "Untitled memory"}
                  </strong>

                  {memory.body && (
                    <p>
                      {memory.body}
                    </p>
                  )}
                </div>
              </button>
            )
          )}
        </div>
      )}

      <section className="memories-rule">
        <CalendarIcon
          size={17}
          strokeWidth={1.35}
        />

        <p>
          Gallery keeps the media. Moments connects it
          to what happened. Calendar keeps the date.
          Timeline keeps the continuity.
        </p>
      </section>
    </section>
  );
}
function MorningNightScreen({
  time,
  onOpen,
  initialView,
}: {
  time: TimeMoodState;
  onOpen: (screen: Screen) => void;
  initialView?: "morning" | "night";
}) {
  const { session } = usePrivateDiario();

  const currentHour =
    new Date().getHours();

  const defaultView: "morning" | "night" =
    initialView ??
    (currentHour >= 6 && currentHour < 18
      ? "morning"
      : "night");

  const [
    dayView,
    setDayView,
  ] = useState<
    "morning" | "night"
  >(defaultView);

  const [
    dayItems,
    setDayItems,
  ] = useState<DiarioItem[]>([]);

  const [
    loadingDay,
    setLoadingDay,
  ] = useState(true);

  const [
    dayError,
    setDayError,
  ] = useState<string | null>(
    null
  );

  useEffect(() => {
    let active = true;

    setLoadingDay(true);
    setDayError(null);

    getTimelineItems(
      session.user.id
    )
      .then((items) => {
        if (!active) return;

        const today =
          getLocalDateKey();

        const todaysItems =
          items.filter(
            (item) => {
              const dateValue =
                item.event_at ??
                item.planned_for;

              if (!dateValue) {
                return false;
              }

              return (
                getLocalDateKey(
                  new Date(
                    dateValue
                  )
                ) === today
              );
            }
          );

        setDayItems(
          todaysItems
        );

        setLoadingDay(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load Morning / Night:",
          loadError
        );

        setDayError(
          "Today's moments could not be opened."
        );

        setLoadingDay(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

  const itemHour = (
    item: DiarioItem
  ) => {
    const dateValue =
      item.event_at ??
      item.planned_for;

    if (!dateValue) {
      return 12;
    }

    return new Date(
      dateValue
    ).getHours();
  };

  const morningMoments =
    dayItems.filter(
      (item) => {
        const hour =
          itemHour(item);

        return (
          hour >= 5 &&
          hour < 18
        );
      }
    );

  const nightMoments =
    dayItems.filter(
      (item) => {
        const hour =
          itemHour(item);

        return (
          hour >= 18 ||
          hour < 5
        );
      }
    );

  const activeMoments =
    dayView === "morning"
      ? morningMoments
      : nightMoments;

  const isCurrentPhase =
    dayView === defaultView;

  const momentLabel = (
    item: DiarioItem
  ) => {
    if (
      item.kind ===
      "story_memory"
    ) {
      return "Memory";
    }

    if (
      item.kind ===
      "home_change"
    ) {
      return "Home";
    }

    return (
      item.kind
        .charAt(0)
        .toUpperCase() +
      item.kind.slice(1)
    );
  };

  const momentTime = (
    item: DiarioItem
  ) => {
    const dateValue =
      item.event_at ??
      item.planned_for;

    if (!dateValue) {
      return null;
    }

    return new Intl.DateTimeFormat(
      "en-US",
      {
        hour: "numeric",
        minute: "2-digit",
      }
    ).format(
      new Date(dateValue)
    );
  };

  const openDayMoment = (
  item: DiarioItem
) => {
  switch (item.kind) {
    case "story_memory":
      onOpen("memories");
      break;

    case "photo":
      onOpen("gallery");
      break;

    case "letter":
      onOpen("letters");
      break;

    case "song":
      onOpen("music");
      break;

    case "date":
      onOpen("dates");
      break;

    case "diary":
      onOpen("diary");
      break;

    case "place":
      onOpen("world");
      break;

    case "keepsake":
      onOpen("keepsakes");
      break;

    case "clothing":
    case "look":
      onOpen("wardrobe");
      break;

    case "home_change":
      onOpen("home");
      break;

    default:
      break;
  }
};
  
  return (
    <section className="day-cycle-screen">
      <ScreenIntro
        eyebrow={`${time.dateLabel} · ${time.timeLabel}`}
        title="Today, together"
      />

      <div
        className="day-cycle-tabs"
        role="tablist"
        aria-label="Time of day"
      >
        <button
          type="button"
          role="tab"
          aria-selected={
            dayView === "morning"
          }
          className={
            dayView === "morning"
              ? "active"
              : ""
          }
          onClick={() =>
            setDayView(
              "morning"
            )
          }
        >
          Morning
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            dayView === "night"
          }
          className={
            dayView === "night"
              ? "active"
              : ""
          }
          onClick={() =>
            setDayView(
              "night"
            )
          }
        >
          Night
        </button>
      </div>

      <section
        className={`day-cycle-current day-cycle-${dayView}`}
      >
        <div className="day-cycle-image">
          <img
            src={
              dayView ===
              "morning"
                ? bedroomEmpty
                : livingRoomEmpty
            }
            alt={
              dayView ===
              "morning"
                ? "The apartment bedroom in the morning"
                : "The apartment at night"
            }
          />
        </div>

        <div className="day-cycle-copy">
          <small>
            {isCurrentPhase
              ? "right now"
              : "other side of the day"}
          </small>

          <h2>
            {dayView ===
            "morning"
              ? "A new day starts here."
              : "The apartment gets quieter."}
          </h2>

          <p>
            {dayView ===
            "morning"
              ? "What actually belongs to the first part of today appears here."
              : "What actually belongs to the later part of today appears here."}
          </p>
        </div>
      </section>

      <section className="day-cycle-context">
        <header>
          <span>
            real time
          </span>

          <strong>
            {time.greeting}
          </strong>
        </header>

        <p>
          {time.homeLine}
        </p>

        <small>
          mood: {time.mood}
        </small>
      </section>

      <section className="day-cycle-moments">
        <header>
          <div>
            <span>
              {dayView}
            </span>

            <strong>
              Today's moments
            </strong>
          </div>

          <small>
            {activeMoments.length}
          </small>
        </header>

        {loadingDay ? (
          <div className="day-cycle-empty">
            <p>
              Opening today…
            </p>
          </div>
        ) : activeMoments.length ===
          0 ? (
          <div className="day-cycle-empty">
            {dayView ===
            "morning" ? (
              <LampDesk
                size={23}
                strokeWidth={1.3}
              />
            ) : (
              <Disc3
                size={23}
                strokeWidth={1.3}
              />
            )}

            <p>
              Nothing recorded here yet.
            </p>

            <small>
              This fills from things
              that actually happen during
              this part of the day.
            </small>
          </div>
        ) : (
          <div className="day-cycle-moment-list">
        {activeMoments.map(
  (moment) => (
    <button
      key={moment.id}
      type="button"
      className="day-cycle-moment"
      onClick={() =>
        openDayMoment(moment)
      }
    >
                  <header>
                    <span>
                      {momentLabel(
                        moment
                      )}
                    </span>

                    {momentTime(
                      moment
                    ) && (
                      <time>
                        {momentTime(
                          moment
                        )}
                      </time>
                    )}
                  </header>

                  <strong>
                    {moment.title ??
                      (moment.kind ===
                      "diary"
                        ? "Diary entry"
                        : "Untitled")}
                  </strong>

                  {moment.body && (
                    <p>
                      {moment.body}
                    </p>
                  )}

                  {!moment.event_at &&
                    moment.planned_for && (
                      <small>
                        planned
                      </small>
                    )}
               </button>
              )
            )}
          </div>
        )}
      </section>

      {dayError && (
        <p role="alert">
          {dayError}
        </p>
      )}

    <section className="day-cycle-links">
  <button
    type="button"
    onClick={() => onOpen("diary")}
  >
    <BookOpen
      size={18}
      strokeWidth={1.35}
    />

    <span>
      <strong>Diary</strong>

      <small>
        writing from this day
      </small>
    </span>
  </button>

  <button
    type="button"
    onClick={() => onOpen("calendar")}
  >
    <CalendarIcon
      size={18}
      strokeWidth={1.35}
    />

    <span>
      <strong>Calendar</strong>

      <small>
        today's plans and events
      </small>
    </span>
  </button>

  <button
    type="button"
    onClick={() => onOpen("memories")}
  >
    <Heart
      size={18}
      strokeWidth={1.35}
    />

    <span>
      <strong>Memories</strong>

      <small>
        only if something stays
      </small>
    </span>
  </button>
</section>
      
      <section className="day-cycle-rule">
        <p>
          Morning and Night never create
          history by themselves. They only
          show real objects already belonging
          to this day.
        </p>
      </section>
    </section>
  );
}
function SettingsScreen() {
  const {
    session,
    preferredName,
    signOut,
  } = usePrivateDiario();

  const [openRouterUsage, setOpenRouterUsage] = useState<any>(null);
  const [openRouterBusy, setOpenRouterBusy] = useState(false);
  const [openRouterError, setOpenRouterError] = useState<string | null>(null);
  const refreshOpenRouterUsage = async () => {
    setOpenRouterBusy(true);
    setOpenRouterError(null);
    try {
      const { data, error } = await supabase.functions.invoke("openrouter-usage", { method: "GET" });
      if (error || !data?.metrics) throw new Error("Could not read OpenRouter usage.");
      setOpenRouterUsage(data);
    } catch {
      setOpenRouterError("Usage unavailable. No AI credits were spent on this check.");
    } finally {
      setOpenRouterBusy(false);
    }
  };

  const [appearance, setAppearance] =
    useState<
      "system" | "light" | "dark"
    >("system");

  const [timeAware, setTimeAware] =
    useState(true);

  const [
    musicIntegration,
    setMusicIntegration,
  ] = useState(false);

  const [
  spotifyConnected,
  setSpotifyConnected,
] = useState(
  isSpotifyConnected()
);

const [
  spotifyConnecting,
  setSpotifyConnecting,
] = useState(false);

const [
  spotifyError,
  setSpotifyError,
] = useState<string | null>(
  null
);

useEffect(() => {
  const consumePendingSpotifyError = () => {
    const pending = consumeSpotifyConnectionError();
    if (pending) setSpotifyError(pending);
  };
  consumePendingSpotifyError();
  window.addEventListener("diario:spotify-connection-error", consumePendingSpotifyError);
  return () => window.removeEventListener("diario:spotify-connection-error", consumePendingSpotifyError);
}, []);
  
  const [
    voiceEnabled,
    setVoiceEnabled,
  ] = useState(false);

  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [notificationPreferences, setNotificationPreferences] = useState<DiarioNotificationPreferences>({
    push_enabled: false,
    quiet_hours_enabled: true,
    quiet_hours_start: "22:00",
    quiet_hours_end: "07:00",
    time_zone: "America/Sao_Paulo",
  });
  const [notificationPreferencesBusy, setNotificationPreferencesBusy] = useState(false);
  const [notificationPreferencesSaved, setNotificationPreferencesSaved] = useState(false);

  const [
    loadingSettings,
    setLoadingSettings,
  ] = useState(true);

  const [
    savingSettings,
    setSavingSettings,
  ] = useState(false);

  const [
    settingsError,
    setSettingsError,
  ] = useState<string | null>(
    null
  );

  const [
    settingsSaved,
    setSettingsSaved,
  ] = useState(false);

  useEffect(() => {
    let active = true;
    void getDiarioPushStatus(session.user.id)
      .then((enabled) => { if (active) setPushEnabled(enabled); })
      .catch((error) => console.error("Could not read notification status:", error));
    void getDiarioNotificationPreferences(session.user.id)
      .then((preferences) => { if (active) setNotificationPreferences(preferences); })
      .catch((error) => console.error("Could not read notification preferences:", error));
    return () => { active = false; };
  }, [session.user.id]);

  const handlePushEnable = async () => {
    setPushBusy(true);
    setPushError(null);
    const result = await enableDiarioPush(session.user.id);
    setPushBusy(false);
    setPushEnabled(result.enabled);
    setNotificationPreferences((current) => ({ ...current, push_enabled: result.enabled }));
    if (!result.enabled) {
      setPushError(result.reason === "permission_denied"
        ? "Notifications were not allowed on this device."
        : result.diagnostic
          ? `OneSignal debug · ${result.diagnostic}`
          : "Notifications could not be enabled yet.");
    }
  };

  const handlePushDisable = async () => {
    setPushBusy(true);
    setPushError(null);
    try {
      await disableDiarioPush(session.user.id);
      setPushEnabled(false);
      setNotificationPreferences((current) => ({ ...current, push_enabled: false }));
    } catch (error) {
      console.error("Could not disable notifications:", error);
      setPushError("Notifications could not be disabled. Please try again.");
    } finally {
      setPushBusy(false);
    }
  };

  const handleNotificationPreferencesSave = async () => {
    if (
      notificationPreferences.quiet_hours_enabled &&
      notificationPreferences.quiet_hours_start.slice(0, 5) === notificationPreferences.quiet_hours_end.slice(0, 5)
    ) {
      setPushError("Choose two different times for the quiet-hours window.");
      return;
    }
    setPushError(null);
    setNotificationPreferencesBusy(true);
    setNotificationPreferencesSaved(false);
    try {
      const saved = await saveDiarioNotificationPreferences(session.user.id, notificationPreferences);
      setNotificationPreferences(saved);
      setNotificationPreferencesSaved(true);
    } catch (error) {
      console.error("Could not save notification preferences:", error);
      setPushError("Notification preferences could not be saved. Please try again.");
    } finally {
      setNotificationPreferencesBusy(false);
    }
  };

  useEffect(() => {
    let active = true;

    setLoadingSettings(true);
    setSettingsError(null);

    getDiarioSettings(
      session.user.id
    )
      .then((settings) => {
        if (!active) return;

        setAppearance(
          settings.appearance
        );

        setTimeAware(
          settings.time_aware
        );

        setMusicIntegration(
          settings.music_enabled
        );

        setVoiceEnabled(
          settings.voice_enabled
        );

        setLoadingSettings(false);
      })
      .catch((loadError) => {
        if (!active) return;

        console.error(
          "Could not load settings:",
          loadError
        );

        setSettingsError(
          "Settings could not be opened."
        );

        setLoadingSettings(false);
      });

    return () => {
      active = false;
    };
   }, [session.user.id]);

useEffect(() => {
  let active = true;

  finishSpotifyConnection()
    .then((connected) => {
      if (!active) return;

      if (connected) {
        setSpotifyConnected(true);
        setMusicIntegration(true);
        setSpotifyError(null);
      }
    })
    .catch((error) => {
      if (!active) return;

      console.error(
        "Could not finish Spotify connection:",
        error
      );

      setSpotifyError(
        error instanceof Error
          ? `Spotify could not be connected: ${error.message}`
          : "Spotify could not be connected. Check the Spotify redirect URI and try again."
      );
    });

  return () => {
    active = false;
  };
}, []);

useEffect(() => {
  document.documentElement.dataset.diarioAppearance =
    appearance;

    if (appearance === "dark") {
      document.documentElement.style.colorScheme =
        "dark";
    } else if (appearance === "light") {
      document.documentElement.style.colorScheme =
        "light";
    } else {
      document.documentElement.style.colorScheme =
        "";
    }
  }, [appearance]);

  const handleSpotifyConnect =
  async () => {
    setSpotifyConnecting(true);
    setSpotifyError(null);

    try {
      await connectSpotify();
    } catch (error) {
      console.error(
        "Could not start Spotify connection:",
        error
      );

      setSpotifyError(
        error instanceof Error
          ? `Spotify login could not be started: ${error.message}`
          : "Spotify login could not be started. Check the redirect URI and try again."
      );

      setSpotifyConnecting(false);
    }
  };

const handleSpotifyDisconnect =
  () => {
    disconnectSpotify();

    setSpotifyConnected(false);
    setMusicIntegration(false);
    setSettingsSaved(false);
    setSpotifyError(null);
  };
  
  const saveSettings = async () => {
    setSavingSettings(true);
    setSettingsError(null);
    setSettingsSaved(false);

    try {
      const saved =
        await saveDiarioSettings({
          userId: session.user.id,
          appearance,
          timeAware,
          privacyCover: false,
          musicEnabled:
            musicIntegration,
          voiceEnabled,
        });

      setAppearance(
        saved.appearance
      );

      setTimeAware(
        saved.time_aware
      );

      setMusicIntegration(
        saved.music_enabled
      );

      setVoiceEnabled(
        saved.voice_enabled
      );

      setSettingsSaved(true);
    } catch (saveError) {
      console.error(
        "Could not save settings:",
        saveError
      );

      setSettingsError(
        "Settings could not be saved."
      );
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <section className="settings-screen settings-live">
      <ScreenIntro
        eyebrow={`Private space · ${preferredName}`}
        title="Settings"
      >
        <p className="intro-copy">
          the rules, appearance and connections
          that shape this private world.
        </p>
      </ScreenIntro>

      <section className="settings-group" aria-label="OpenRouter usage">
        <header><span>AI budget</span><strong>OpenRouter usage</strong></header>
        <p>Read-only usage for the Diário API key. This is not necessarily your full account balance.</p>
        <button type="button" onClick={refreshOpenRouterUsage} disabled={openRouterBusy}>
          {openRouterBusy ? "Checking…" : "Check usage (no AI generation)"}
        </button>
        {openRouterError && <p role="alert">{openRouterError}</p>}
        {openRouterUsage && (
          <div aria-live="polite">
            {(["limit", "limit_remaining", "usage", "usage_daily", "usage_weekly", "usage_monthly"] as const).map((key) =>
              typeof openRouterUsage.metrics?.[key] === "number" ? (
                <p key={key}><strong>{key.replaceAll("_", " ")}:</strong> US$ {openRouterUsage.metrics[key].toFixed(4)}</p>
              ) : null
            )}
            <small>Checked: {new Date(openRouterUsage.checked_at).toLocaleString()} · Source: OpenRouter API key</small>
          </div>
        )}
      </section>

      {loadingSettings ? (
        <section className="settings-group">
          <p>
            Opening settings…
          </p>
        </section>
      ) : (
        <>
          <section className="settings-group">
            <header>
              <span>
                appearance
              </span>

              <strong>
                How Diário looks
              </strong>
            </header>

            <div
              className="settings-segment"
              role="radiogroup"
              aria-label="Appearance"
            >
              <button
                type="button"
                role="radio"
                aria-checked={
                  appearance ===
                  "system"
                }
                className={
                  appearance ===
                  "system"
                    ? "active"
                    : ""
                }
                onClick={() => {
                  setAppearance(
                    "system"
                  );
                  setSettingsSaved(
                    false
                  );
                }}
              >
                System
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={
                  appearance ===
                  "light"
                }
                className={
                  appearance ===
                  "light"
                    ? "active"
                    : ""
                }
                onClick={() => {
                  setAppearance(
                    "light"
                  );
                  setSettingsSaved(
                    false
                  );
                }}
              >
                Light
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={
                  appearance ===
                  "dark"
                }
                className={
                  appearance ===
                  "dark"
                    ? "active"
                    : ""
                }
                onClick={() => {
                  setAppearance(
                    "dark"
                  );
                  setSettingsSaved(
                    false
                  );
                }}
              >
                Dark
              </button>
            </div>

            <p className="settings-note">
              This preference is now
              saved. The final visual pass
              will make every screen follow
              it fully.
            </p>
          </section>

          <section className="settings-group">
            <header>
              <span>
                world
              </span>

              <strong>
                Home & time
              </strong>
            </header>

            <button
              type="button"
              className="settings-row"
              onClick={() => {
                setTimeAware(
                  (value) =>
                    !value
                );
                setSettingsSaved(
                  false
                );
              }}
              aria-pressed={
                timeAware
              }
            >
              <div>
                <Clock
                  size={19}
                  strokeWidth={1.4}
                />

                <span>
                  <strong>
                    Time-aware apartment
                  </strong>

                  <small>
                    light and atmosphere
                    follow real time
                  </small>
                </span>
              </div>

              <i
                className={
                  timeAware
                    ? "settings-toggle on"
                    : "settings-toggle"
                }
                aria-hidden="true"
              />
            </button>

            <div className="settings-static-row">
              <div>
                <Home
                  size={19}
                  strokeWidth={1.4}
                />

                <span>
                  <strong>
                    Apartment architecture
                  </strong>

                  <small>
                    walls, doors, windows
                    and circulation stay
                    fixed
                  </small>
                </span>
              </div>

              <small>
                locked
              </small>
            </div>
          </section>

          <section className="settings-group">
            <header>
              <span>
                privacy
              </span>

              <strong>
                Keep it private
              </strong>
            </header>

            <div className="settings-static-row">
              <div>
                <Settings
                  size={19}
                  strokeWidth={1.4}
                />

                <span>
                  <strong>
                    Account session
                  </strong>

                  <small>
                    Supabase keeps the
                    signed-in session on
                    this device
                  </small>
                </span>
              </div>

              <small>
                private
              </small>
            </div>
          </section>

          <section className="settings-group">
            <header>
              <span>notifications</span>
              <strong>Dominic can reach you</strong>
            </header>
            <button
              type="button"
              className="settings-row"
              onClick={() => { if (pushEnabled) void handlePushDisable(); else void handlePushEnable(); }}
              aria-pressed={pushEnabled}
              disabled={pushBusy}
            >
              <div>
                <Send size={19} strokeWidth={1.4} />
                <span>
                  <strong>{pushEnabled ? "Disable notifications" : "Enable notifications"}</strong>
                  <small>{pushBusy ? "updating this device…" : pushEnabled ? "Dominic can reach this device when Diário is closed" : "allow Dominic to reach you when Diário is closed"}</small>
                </span>
              </div>
              <i className={pushEnabled ? "settings-toggle on" : "settings-toggle"} aria-hidden="true" />
            </button>
            {pushError && <p role="alert">{pushError}</p>}
          </section>

          <section className="settings-group notification-preferences-group" aria-label="Quiet hours">
            <header>
              <span>gentle boundaries</span>
              <strong>Quiet hours</strong>
            </header>
            <label className="settings-row notification-quiet-toggle">
              <span>
                <strong>Pause push overnight</strong>
                <small>Chat messages stay in Diário; push waits until quiet hours end.</small>
              </span>
              <input
                type="checkbox"
                checked={notificationPreferences.quiet_hours_enabled}
                onChange={(event) => {
                  setNotificationPreferences((current) => ({ ...current, quiet_hours_enabled: event.target.checked }));
                  setNotificationPreferencesSaved(false);
                }}
              />
            </label>
            <div className="notification-quiet-hours-fields">
              <label>
                <span>From</span>
                <input
                  type="time"
                  value={notificationPreferences.quiet_hours_start.slice(0, 5)}
                  onChange={(event) => {
                    setNotificationPreferences((current) => ({ ...current, quiet_hours_start: event.target.value }));
                    setNotificationPreferencesSaved(false);
                  }}
                  disabled={!notificationPreferences.quiet_hours_enabled}
                />
              </label>
              <label>
                <span>Until</span>
                <input
                  type="time"
                  value={notificationPreferences.quiet_hours_end.slice(0, 5)}
                  onChange={(event) => {
                    setNotificationPreferences((current) => ({ ...current, quiet_hours_end: event.target.value }));
                    setNotificationPreferencesSaved(false);
                  }}
                  disabled={!notificationPreferences.quiet_hours_enabled}
                />
              </label>
            </div>
            <button
              type="button"
              className="notification-preferences-save"
              onClick={() => void handleNotificationPreferencesSave()}
              disabled={notificationPreferencesBusy}
            >
              {notificationPreferencesBusy ? "Saving…" : notificationPreferencesSaved ? "Preferences saved" : "Save notification preferences"}
            </button>
          </section>

          <section className="settings-group">
            <header>
              <span>
                connections
              </span>

              <strong>
                Music & voice
              </strong>
            </header>

     <button
  type="button"
  className="settings-row"
  onClick={() => {
    if (spotifyConnected) {
      handleSpotifyDisconnect();
    } else {
      void handleSpotifyConnect();
    }
  }}
  aria-pressed={
    spotifyConnected
  }
  disabled={
    spotifyConnecting
  }
>
  <div>
    <Music2
      size={19}
      strokeWidth={1.4}
    />

    <span>
      <strong>
        Spotify
      </strong>

      <small>
        {spotifyConnecting
          ? "connecting…"
          : spotifyConnected
            ? "connected to Spotify"
            : "connect your Spotify account"}
      </small>
    </span>
  </div>

  <i
    className={
      spotifyConnected
        ? "settings-toggle on"
        : "settings-toggle"
    }
    aria-hidden="true"
  />
</button>

{spotifyError && (
  <p role="alert" className="spotify-connection-error">
    {spotifyError}
  </p>
)}
<p className="spotify-redirect-help">
  Spotify Developer Dashboard must list this exact redirect URI:
  <code>{SPOTIFY_REDIRECT_URI}</code>
</p>
           <button
  type="button"
  className="settings-row"
  onClick={() => {
    setVoiceEnabled(
      (value) => !value
    );

    setSettingsSaved(false);
  }}
  aria-pressed={voiceEnabled}
>
  <div>
    <Send
      size={19}
      strokeWidth={1.4}
    />

    <span>
      <strong>
        Voice
      </strong>

      <small>
        allow voice features
        inside Diário
      </small>
    </span>
  </div>

  <i
    className={
      voiceEnabled
        ? "settings-toggle on"
        : "settings-toggle"
    }
    aria-hidden="true"
  />
</button>
            
          </section>

          <section className="settings-group">
            <header>
              <span>
                data
              </span>

              <strong>
                Your world
              </strong>
            </header>

            <div className="settings-static-row">
              <div>
                <ImageIcon
                  size={19}
                  strokeWidth={1.4}
                />

                <span>
                  <strong>
                    Media
                  </strong>

                  <small>
                    Gallery remains the
                    source of truth for
                    photos
                  </small>
                </span>
              </div>

              <small>
                Gallery
              </small>
            </div>

            <div className="settings-static-row">
              <div>
                <Heart
                  size={19}
                  strokeWidth={1.4}
                />

                <span>
                  <strong>
                    Relationship history
                  </strong>

                  <small>
                    only lived events
                    become canon
                  </small>
                </span>
              </div>

              <small>
                protected
              </small>
            </div>
          </section>

          <section className="settings-account">
            <header>
              <span>
                save
              </span>

              <strong>
                Keep these settings
              </strong>
            </header>

            <p>
              Your choices are stored in
              your private Diário account
              and return after refresh.
            </p>

            <Button
              type="button"
              onClick={
                saveSettings
              }
              disabled={
                savingSettings
              }
            >
              {savingSettings
                ? "Saving…"
                : "Save settings"}
            </Button>

            {settingsSaved && (
              <p>
                Settings saved.
              </p>
            )}

            {settingsError && (
              <p role="alert">
                {settingsError}
              </p>
            )}
          </section>

          <section className="settings-account">
            <header>
              <span>
                account
              </span>

              <strong>
                Leave Diário
              </strong>
            </header>

            <p>
              Signing out removes the
              active session from this
              device. It does not erase
              the world or its saved data.
            </p>

            <Button
              variant="ghost"
              onClick={
                signOut
              }
            >
              <LogOut
                size={17}
              />

              Sign out
            </Button>
          </section>
        </>
      )}
    </section>
  );
}

function BottomNav({ active, onOpen }: { active: Screen; onOpen: (screen: Screen) => void }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {navItems.map(({ id, label, icon: Icon }) => (
        <button key={id} className={active === id ? "active" : ""} aria-current={active === id ? "page" : undefined} onClick={() => onOpen(id)}>
          <Icon size={20} strokeWidth={1.6} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
