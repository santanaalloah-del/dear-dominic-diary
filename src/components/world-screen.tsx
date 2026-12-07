import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Clock3, Heart, Home, MessageCircle, Music2 } from "lucide-react";
import { usePrivateDiario } from "@/components/private-diario";
import {
  getHomeObjects,
  type DiarioItem,
} from "@/lib/diario-world";
import {
  loadAlloahPresence,
  loadDominicState,
  setAlloahPresence,
  type AlloahPresence,
  type DominicActivity,
  type DominicState,
  type DominicLocation,
} from "@/lib/dominic-state";
import type { TimeMoodState } from "@/lib/time-mood";
import apartmentFloorPlan from "@/assets/apartment-floor-plan.png";
import "./world-screen.css";

type WorldScreenProps = {
  time: TimeMoodState;
  onOpen: (screen: "chat" | "diary" | "more" | "dates" | "music" | "places") => void;
};

const ROOMS: Array<{ id: Exclude<DominicLocation, "out">; label: string; note: string }> = [
  { id: "living", label: "Living room", note: "The heart of the apartment" },
  { id: "bedroom", label: "Bedroom", note: "A slower, quieter corner" },
  { id: "kitchen", label: "Kitchen", note: "Coffee, meals and little rituals" },
  { id: "bathroom", label: "Bathroom", note: "A moment to get ready" },
  { id: "hall", label: "Entrance", note: "The way in and out" },
];

const ACTIVITY_LABELS: Partial<Record<DominicActivity, string>> = {
  sleeping: "Sleeping",
  waking_up: "Waking up",
  showering: "Taking a shower",
  getting_dressed: "Getting dressed",
  making_coffee: "Making coffee",
  cooking: "Cooking something",
  eating: "Having a meal",
  washing_dishes: "Washing the dishes",
  cleaning: "Tidying up",
  doing_laundry: "Doing laundry",
  watching_something: "Watching something",
  listening_to_music: "Listening to music",
  playing_guitar: "Playing guitar",
  writing_music: "Writing music",
  recording: "Recording",
  reading: "Reading",
  scrolling: "On his phone",
  on_the_phone: "On a call",
  relaxing: "Taking it easy",
  napping: "Taking a nap",
  getting_ready: "Getting ready",
  leaving_home: "Heading out",
  coming_home: "Coming home",
  walking: "Out for a walk",
  getting_food: "Getting something to eat",
  shopping: "Shopping",
  at_a_cafe: "At a café",
  with_friends: "Spending time with friends",
  working: "Working",
  at_the_studio: "At the studio",
  rehearsing: "Rehearsing",
  performing: "Performing",
  backstage: "Backstage",
  traveling: "Traveling",
  driving: "Driving",
  idle: "Taking a quiet moment",
};

function roomName(room: string | null | undefined) {
  return ROOMS.find((item) => item.id === room)?.label ?? "Somewhere in the apartment";
}

export function WorldScreen({ time, onOpen }: WorldScreenProps) {
  const { session, preferredName } = usePrivateDiario();
  const userId = session.user.id;
  const [presence, setPresence] = useState<AlloahPresence | null>(null);
  const [dominic, setDominic] = useState<DominicState | null>(null);
  const [homeObjects, setHomeObjects] = useState<DiarioItem[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<Exclude<DominicLocation, "out">>("living");
  const [loading, setLoading] = useState(true);
  const [savingRoom, setSavingRoom] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      loadAlloahPresence(userId),
      loadDominicState(userId),
      getHomeObjects(userId),
    ])
      .then(([nextPresence, nextDominic, objects]) => {
        if (!active) return;
        setPresence(nextPresence);
        setDominic(nextDominic);
        setHomeObjects(objects);
        if (nextPresence?.location && nextPresence.location !== "out") {
          setSelectedRoom(nextPresence.location);
        }
      })
      .catch((loadError) => {
        console.error("Could not load Dear Dominic World:", loadError);
        if (active) setError("We couldn't open the apartment right now. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const visibleObjects = useMemo(
    () => homeObjects.filter((item) => {
      const room = typeof item.data?.room === "string" ? item.data.room : "";
      return room === selectedRoom;
    }),
    [homeObjects, selectedRoom],
  );

  async function enterRoom(room: Exclude<DominicLocation, "out">) {
    if (room === selectedRoom || savingRoom) return;
    setSavingRoom(true);
    setError(null);
    try {
      const nextPresence = await setAlloahPresence(userId, room);
      setPresence(nextPresence);
      setSelectedRoom(room);
    } catch (saveError) {
      console.error("Could not save apartment presence:", saveError);
      setError("We couldn't save your place in the apartment. Please try again.");
    } finally {
      setSavingRoom(false);
    }
  }

  const dominicActivity = dominic
    ? ACTIVITY_LABELS[dominic.activity] ?? "Going about his day"
    : "His current activity hasn't been recorded yet";
  const dominicLocation = dominic
    ? dominic.location === "out" ? "Out in the city" : roomName(dominic.location)
    : "His whereabouts are not available yet";

  return (
    <section className="world-screen" data-world-phase={time.homeLight.phase}>
      <header className="world-header">
        <div className="world-brand-lockup">
          <span className="world-brand-mark"><Heart size={15} fill="currentColor" /></span>
          <span>dear dominic world</span>
        </div>
        <div className="world-clock">
          <strong>{time.timeLabel}</strong>
          <span>{time.dateLabel}</span>
        </div>
      </header>

      <section className="world-welcome">
        <p className="world-eyebrow">YOUR SHARED LITTLE UNIVERSE</p>
        <h1>You're home, {preferredName}.</h1>
        <p>{time.homeLine}</p>
      </section>

      <section className="world-apartment-card" aria-labelledby="world-apartment-title">
        <div className="world-card-heading">
          <div>
            <span className="world-eyebrow">FIRST PLACE TO CALL OURS</span>
            <h2 id="world-apartment-title">Our apartment</h2>
          </div>
          <span className="world-city-label"><Home size={13} /> New York</span>
        </div>

        <div className="world-floorplan-frame">
          <img
            src={apartmentFloorPlan}
            alt="The approved floor plan of the shared apartment"
            className="world-floorplan"
          />
          <div className="world-floorplan-caption">
            <span>THE PLACE WE SHARE</span>
            <span>{ROOMS.length} rooms</span>
          </div>
        </div>

        <div className="world-room-heading">
          <div>
            <span className="world-eyebrow">STEP INSIDE</span>
            <h3>Where are you?</h3>
          </div>
          <span className="world-room-current">{roomName(selectedRoom)}</span>
        </div>

        <div className="world-room-list">
          {ROOMS.map((room) => (
            <button
              key={room.id}
              type="button"
              className={selectedRoom === room.id ? "world-room-option is-selected" : "world-room-option"}
              aria-pressed={selectedRoom === room.id}
              disabled={savingRoom}
              onClick={() => void enterRoom(room.id)}
            >
              <span className="world-room-option-copy">
                <strong>{room.label}</strong>
                <small>{room.note}</small>
              </span>
              <ArrowUpRight size={16} />
            </button>
          ))}
        </div>
        <p className="world-presence-note">
          {savingRoom ? "Saving your place…" : presence ? "Your place in the apartment is saved." : "Choose a room to save where you are."}
        </p>
      </section>

      <section className="world-dominic-card" aria-labelledby="world-dominic-title">
        <div className="world-dominic-card-top">
          <div className="world-avatar-placeholder" aria-hidden="true">D</div>
          <div className="world-dominic-heading">
            <span className="world-eyebrow">A LIFE OF HIS OWN</span>
            <h2 id="world-dominic-title">Dominic</h2>
            <p>{dominicLocation}</p>
          </div>
          <span className="world-presence-dot" aria-label={dominic ? "Saved activity" : "No saved activity"} />
        </div>
        <div className="world-dominic-activity">
          <span className="world-activity-icon"><Clock3 size={16} /></span>
          <div>
            <strong>{loading ? "Checking in on Dominic…" : dominicActivity}</strong>
            <p>
              {dominic
                ? "This is his latest saved state — the autonomous daily-life loop is not running yet."
                : "We won't invent an activity for him. His routine will appear here once the life system is connected."}
            </p>
          </div>
        </div>
        <button type="button" className="world-chat-button" onClick={() => onOpen("chat")}>
          <MessageCircle size={17} />
          Talk to Dominic
        </button>
      </section>

      <section className="world-home-objects">
        <div className="world-card-heading">
          <div>
            <span className="world-eyebrow">THE THINGS WE KEEP</span>
            <h2>In this room</h2>
          </div>
          <span className="world-object-count">{visibleObjects.length}</span>
        </div>
        {loading ? (
          <p className="world-empty-copy">Looking around…</p>
        ) : visibleObjects.length ? (
          <div className="world-object-list">
            {visibleObjects.map((item) => (
              <div className="world-object-row" key={item.id}>
                <span aria-hidden="true">✦</span>
                <div>
                  <strong>{item.title ?? "Untitled object"}</strong>
                  {item.body && <p>{item.body}</p>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="world-empty-copy">
            This room is waiting to collect its first keepsakes. Nothing appears here until you choose to add it.
          </p>
        )}
      </section>

      {error && <p className="world-error" role="alert">{error}</p>}

      <section className="world-next-steps" aria-label="Explore your world">
        <button type="button" onClick={() => onOpen("diary")}>
          <span>Our story</span><small>Diary & memories</small>
        </button>
        <button type="button" onClick={() => onOpen("dates")}>
          <span>Make a plan</span><small>Dates & events</small>
        </button>
        <button type="button" onClick={() => onOpen("places")}>
          <span>Go somewhere</span><small>Places to discover</small>
        </button>
      </section>
      <div className="world-footer-note"><Music2 size={13} /> Every day leaves a little trace.</div>
    </section>
  );
}
