import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Clock3, Heart, Home, MessageCircle, Music2, Sparkles, X } from "lucide-react";
import { usePrivateDiario } from "@/components/private-diario";
import {
  createHomeObject,
  getHomeObjects,
  removeHomeObjectImage,
  restoreHomeObject,
  storeHomeObject,
  updateHomeObjectPlacement,
  uploadHomeObjectImage,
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
import { getHomeObjectCoordinates, getHomeObjectScale, isDisplayedHomeObject } from "@/lib/home-object-visibility";
import type { TimeMoodState } from "@/lib/time-mood";
import { HOME_SCENE_ASSETS, type HomeSceneRoomId } from "@/lib/home-scene-assets";
import apartmentFloorPlan from "@/assets/apartment-floor-plan.png";
import hallScene from "@/assets/hall.png";
import "./world-screen.css";

type WorldScreenProps = {
  time: TimeMoodState;
  onOpen: (screen: "chat" | "diary" | "more" | "dates" | "music" | "places") => void;
};

type Room = {
  id: Exclude<DominicLocation, "out">;
  label: string;
  note: string;
};

const ROOMS: Room[] = [
  { id: "living", label: "Living room", note: "The heart of the apartment" },
  { id: "bedroom", label: "Bedroom", note: "A slower, quieter corner" },
  { id: "kitchen", label: "Kitchen", note: "Coffee, meals and little rituals" },
  { id: "bathroom", label: "Bathroom", note: "A moment to get ready" },
  { id: "hall", label: "Entrance", note: "The way in and out" },
];

const ACTIVITY_LABELS: Partial<Record<DominicActivity, string>> = {
  sleeping: "Sleeping", waking_up: "Waking up", showering: "Taking a shower",
  getting_dressed: "Getting dressed", making_coffee: "Making coffee",
  cooking: "Cooking something", eating: "Having a meal",
  washing_dishes: "Washing the dishes", cleaning: "Tidying up",
  doing_laundry: "Doing laundry", watching_something: "Watching something",
  listening_to_music: "Listening to music", playing_guitar: "Playing guitar",
  writing_music: "Writing music", recording: "Recording", reading: "Reading",
  scrolling: "On his phone", on_the_phone: "On a call", relaxing: "Taking it easy",
  napping: "Taking a nap", getting_ready: "Getting ready",
  leaving_home: "Heading out", coming_home: "Coming home", walking: "Out for a walk",
  getting_food: "Getting something to eat", shopping: "Shopping",
  at_a_cafe: "At a café", with_friends: "Spending time with friends",
  working: "Working", at_the_studio: "At the studio", rehearsing: "Rehearsing",
  performing: "Performing", backstage: "Backstage", traveling: "Traveling",
  driving: "Driving", idle: "Taking a quiet moment",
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
  const [selectedObject, setSelectedObject] = useState<DiarioItem | null>(null);
  const [showFloorPlan, setShowFloorPlan] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingRoom, setSavingRoom] = useState(false);
  const [showAddObject, setShowAddObject] = useState(false);
  const [newObjectName, setNewObjectName] = useState("");
  const [newObjectType, setNewObjectType] = useState("furniture");
  const [newObjectFile, setNewObjectFile] = useState<File | null>(null);
  const [newObjectPreview, setNewObjectPreview] = useState("");
  const [savingObject, setSavingObject] = useState(false);
  const [arrangingObjects, setArrangingObjects] = useState(false);
  const [draggingObjectId, setDraggingObjectId] = useState<string | null>(null);
  const [dragPositions, setDragPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!newObjectPreview) return;
    return () => URL.revokeObjectURL(newObjectPreview);
  }, [newObjectPreview]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([loadAlloahPresence(userId), loadDominicState(userId, { syncWardrobe: false }), getHomeObjects(userId)])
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
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    let active = true;
    const refreshDominicPresence = async () => {
      try {
        const nextDominic = await loadDominicState(userId, { syncWardrobe: false });
        if (active) setDominic(nextDominic);
      } catch (refreshError) {
        console.error("Could not refresh Dominic's saved presence:", refreshError);
      }
    };
    const intervalId = window.setInterval(() => {
      void refreshDominicPresence();
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [userId]);

  const visibleObjects = useMemo(
    () => homeObjects.filter((item) => isDisplayedHomeObject(item, selectedRoom)),
    [homeObjects, selectedRoom],
  );

  const storedObjects = useMemo(
    () => homeObjects.filter((item) => item.data?.location === "stored"),
    [homeObjects],
  );

  const scene = selectedRoom === "hall"
    ? null
    : HOME_SCENE_ASSETS[selectedRoom as HomeSceneRoomId];
  const fromScene = scene?.[time.homeScene.from];
  const toScene = scene?.[time.homeScene.to];
  const dominicIsHere = Boolean(dominic && dominic.location === selectedRoom);
  const dominicActivity = dominic
    ? ACTIVITY_LABELS[dominic.activity] ?? "Going about his day"
    : "His current activity hasn't been recorded yet";

  async function nudgeHomeObject(item: DiarioItem, dx: number, dy: number) {
    const point = getHomeObjectCoordinates(item.data);
    if (!point) return;
    const x = Math.min(100, Math.max(0, point.x + dx));
    const y = Math.min(100, Math.max(0, point.y + dy));
    const scale = getHomeObjectScale(item.data);
    try {
      const updated = await updateHomeObjectPlacement({
        userId,
        objectId: item.id,
        room: selectedRoom,
        x,
        y,
        scale,
      });
      setHomeObjects((current) => current.map((entry) => entry.id === updated.id
        ? { ...updated, data: { ...updated.data, imageUrl: entry.data?.imageUrl } }
        : entry));
      setSelectedObject((current) => current?.id === updated.id
        ? { ...updated, data: { ...updated.data, imageUrl: current.data?.imageUrl } }
        : current);
    } catch (moveError) {
      console.error("Could not move home object with the keyboard:", moveError);
      setError("Unable to save the new position. Please try again.");
    }
  }

  async function resizeHomeObject(item: DiarioItem, amount: number) {
    const point = getHomeObjectCoordinates(item.data);
    if (!point) return;
    const scale = Math.min(2.5, Math.max(0.25, Number(item.data?.scale ?? 1) + amount));
    try {
      const updated = await updateHomeObjectPlacement({
        userId,
        objectId: item.id,
        room: selectedRoom,
        x: point.x,
        y: point.y,
        scale,
      });
      setHomeObjects((current) => current.map((entry) => entry.id === updated.id
        ? { ...updated, data: { ...updated.data, imageUrl: entry.data?.imageUrl } }
        : entry));
      setSelectedObject((current) => current?.id === updated.id
        ? { ...updated, data: { ...updated.data, imageUrl: current.data?.imageUrl } }
        : current);
    } catch (resizeError) {
      console.error("Could not resize home object:", resizeError);
      setError("Unable to save the object size. Please try again.");
    }
  }

  async function putAwayObject(item: DiarioItem) {
    setError(null);
    try {
      const updated = await storeHomeObject({ userId, objectId: item.id });
      setHomeObjects((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
      setSelectedObject(null);
    } catch (saveError) {
      console.error("Could not store home object:", saveError);
      setError("We couldn't put this keepsake away. Please try again.");
    }
  }

  async function bringBackObject(item: DiarioItem) {
    setError(null);
    try {
      const updated = await restoreHomeObject({
        userId,
        objectId: item.id,
        room: selectedRoom,
      });
      setHomeObjects((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
      setSelectedObject(updated);
    } catch (restoreError) {
      console.error("Could not restore home object:", restoreError);
      setError("We couldn't bring this keepsake back. Please try again.");
    }
  }



  async function addHomeObject() {
    if (!newObjectName.trim() || !newObjectFile || savingObject) return;
    setSavingObject(true);
    setError(null);
    let uploadedImagePath: string | null = null;
    try {
      uploadedImagePath = await uploadHomeObjectImage({ userId, file: newObjectFile });
      const created = await createHomeObject({
        userId,
        title: newObjectName.trim(),
        room: selectedRoom,
        objectType: newObjectType,
        x: 50,
        y: 68,
        scale: 1,
        imagePath: uploadedImagePath,
      });
      setHomeObjects((current) => [...current.filter((item) => item.id !== created.id), created]);
      setNewObjectName("");
      setNewObjectType("furniture");
      setNewObjectFile(null);
      setNewObjectPreview("");
      setShowAddObject(false);
      setArrangingObjects(true);
      try {
        setHomeObjects(await getHomeObjects(userId));
      } catch (refreshError) {
        console.error("Object was saved, but its signed image URL could not be refreshed:", refreshError);
      }
    } catch (saveError) {
      if (uploadedImagePath) {
        await removeHomeObjectImage({ userId, imagePath: uploadedImagePath }).catch((cleanupError) => {
          console.error("Could not clean up an unused home object image:", cleanupError);
        });
      }
      console.error("Could not add home object:", saveError);
      setError("Unable to add this object. Please try again.");
    } finally {
      setSavingObject(false);
    }
  }


  async function enterRoom(room: Exclude<DominicLocation, "out">) {
    if ((room === selectedRoom && presence?.location === room) || savingRoom) return;
    setSavingRoom(true);
    setError(null);
    setSelectedObject(null);
    setDraggingObjectId(null);
    setDragPositions({});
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
          <div className="world-apartment-actions">
            <button type="button" className={arrangingObjects ? "world-floorplan-toggle is-active" : "world-floorplan-toggle"} aria-pressed={arrangingObjects} onClick={() => { setArrangingObjects((value) => !value); setDraggingObjectId(null); setDragPositions({}); }}>{arrangingObjects ? "Done arranging" : "Arrange"}</button>
            <button type="button" className="world-floorplan-toggle" aria-expanded={showAddObject} onClick={() => setShowAddObject((value) => !value)}>+ Add object</button>
            <button type="button" className="world-floorplan-toggle" aria-expanded={showFloorPlan} onClick={() => setShowFloorPlan((value) => !value)}><Home size={13} /> {showFloorPlan ? "Close plan" : "View plan"}</button>
          </div>
        </div>

        {showAddObject && (
          <div className="world-add-object-panel">
            <label><span>Object name</span><input value={newObjectName} onChange={(event) => setNewObjectName(event.target.value)} placeholder="A lamp, a chair, a keepsake…" maxLength={80} /></label>
            <label><span>Type</span><select value={newObjectType} onChange={(event) => setNewObjectType(event.target.value)}><option value="furniture">Furniture</option><option value="decor">Decor</option><option value="plant">Plant</option><option value="lighting">Lighting</option><option value="other">Other</option></select></label>
            <label className="world-object-file-picker"><span>{newObjectFile ? newObjectFile.name : "Choose an object photo"}</span><input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0] ?? null; setNewObjectFile(file); setNewObjectPreview(file ? URL.createObjectURL(file) : ""); }} /></label>
            {newObjectPreview && <img className="world-add-object-preview" src={newObjectPreview} alt="Object preview" />}
            <button type="button" className="world-object-submit" disabled={!newObjectName.trim() || !newObjectFile || savingObject} onClick={() => void addHomeObject()}>{savingObject ? "Adding…" : `Add to ${roomName(selectedRoom)}`}</button>
          </div>
        )}

        {showFloorPlan && (
          <div className="world-floorplan-frame">
            <img src={apartmentFloorPlan} alt="The approved floor plan of the shared apartment" className="world-floorplan" />
            <div className="world-floorplan-caption">
              <span>THE PLACE WE SHARE</span>
              <span>{ROOMS.length} spaces</span>
            </div>
          </div>
        )}

        <div className="world-room-heading">
          <div>
            <span className="world-eyebrow">YOU ARE IN</span>
            <h3>{roomName(selectedRoom)}</h3>
          </div>
          <span className="world-room-current">{savingRoom ? "Saving…" : presence ? "Your place is saved" : "Choose a room"}</span>
        </div>

        <div className="world-room-scene" aria-label={roomName(selectedRoom) + " scene"}>
          {selectedRoom === "hall" ? (
            <img src={hallScene} alt="Illustrated entrance of the shared apartment" className="world-scene-image" style={{ filter: "brightness(" + (0.78 + time.homeLight.naturalLight * 0.22) + ") saturate(" + (0.92 + time.homeLight.warmth * 0.12) + ")" }} />
          ) : (
            <>
              {fromScene && <img src={fromScene} alt="" className="world-scene-image world-scene-from" style={{ filter: "brightness(" + (0.78 + time.homeLight.naturalLight * 0.22) + ") saturate(" + (0.92 + time.homeLight.warmth * 0.12) + ")" }} />}
              {toScene && <img
                src={toScene}
                alt={roomName(selectedRoom) + " at " + time.timeLabel}
                className="world-scene-image world-scene-to"
                style={{ opacity: time.homeScene.amount, filter: "brightness(" + (0.78 + time.homeLight.naturalLight * 0.22) + ") saturate(" + (0.92 + time.homeLight.warmth * 0.12) + ")" }}
              />}
            </>
          )}
          <div
            className="world-scene-light"
            aria-hidden="true"
            style={{
              background: "linear-gradient(" + (112 + time.homeLight.shadowPosition * 92 + time.homeLight.skyProgress * 18) + "deg, rgba(255, " + Math.round(226 - time.homeLight.warmth * 64) + ", " + Math.round(204 - time.homeLight.warmth * 92) + ", " + (0.04 + time.homeLight.warmth * 0.18) + ") 0%, transparent 64%), linear-gradient(180deg, rgba(25, 18, 27, " + (time.homeLight.nightDepth * 0.28) + ") 0%, rgba(24, 17, 24, " + ((1 - time.homeLight.naturalLight) * 0.18) + ") 100%)",
            }}
          />
          {dominicIsHere && (
            <div className="world-scene-presence">
              <span className="world-scene-presence-dot" />
              Dominic is here · {ACTIVITY_LABELS[dominic!.activity] ?? "At home"}
            </div>
          )}
          {visibleObjects.map((item) => {
            const savedPoint = getHomeObjectCoordinates(item.data);
            if (!savedPoint) return null;
            const point = dragPositions[item.id] ?? savedPoint;
            const scale = Number(item.data?.scale ?? 1);
            const imageUrl = typeof item.data?.imageUrl === "string" ? item.data.imageUrl : null;
            return (
              <button
                type="button"
                key={item.id}
                className={draggingObjectId === item.id ? "world-scene-object is-dragging" : "world-scene-object"}
                style={{
                  left: point.x + "%",
                  top: point.y + "%",
                  transform: "translate(-50%, -50%) scale(" + scale + ")",
                  touchAction: arrangingObjects ? "none" : "auto",
                }}
                onClick={() => setSelectedObject(item)}
                onKeyDown={(event) => {
                  if (!arrangingObjects) return;
                  const step = event.shiftKey ? 5 : 1;
                  const movement = {
                    ArrowLeft: [-step, 0],
                    ArrowRight: [step, 0],
                    ArrowUp: [0, -step],
                    ArrowDown: [0, step],
                  } as const;
                  const delta = movement[event.key as keyof typeof movement];
                  if (!delta) return;
                  event.preventDefault();
                  void nudgeHomeObject(item, delta[0], delta[1]);
                }}
                onPointerDown={(event) => {
                  if (!arrangingObjects) return;
                  const stage = event.currentTarget.parentElement;
                  if (!stage) return;
                  const rect = stage.getBoundingClientRect();
                  if (!rect.width || !rect.height) return;
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDraggingObjectId(item.id);
                  setDragPositions((current) => ({
                    ...current,
                    [item.id]: {
                      x: Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
                      y: Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
                    },
                  }));
                }}
                onPointerMove={(event) => {
                  if (!arrangingObjects || draggingObjectId !== item.id) return;
                  const stage = event.currentTarget.parentElement;
                  if (!stage) return;
                  const rect = stage.getBoundingClientRect();
                  if (!rect.width || !rect.height) return;
                  setDragPositions((current) => ({
                    ...current,
                    [item.id]: {
                      x: Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
                      y: Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
                    },
                  }));
                }}
                onPointerCancel={() => {
                  if (draggingObjectId !== item.id) return;
                  setDraggingObjectId(null);
                  setDragPositions((current) => {
                    const next = { ...current };
                    delete next[item.id];
                    return next;
                  });
                }}
                onPointerUp={(event) => {
                  if (draggingObjectId !== item.id) return;
                  const stage = event.currentTarget.parentElement;
                  const rect = stage?.getBoundingClientRect();
                  const position = rect && rect.width && rect.height ? {
                    x: Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
                    y: Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
                  } : null;
                  setDraggingObjectId(null);
                  setDragPositions((current) => {
                    const next = { ...current };
                    delete next[item.id];
                    return next;
                  });
                  if (position) {
                    void updateHomeObjectPlacement({
                      userId,
                      objectId: item.id,
                      room: selectedRoom,
                      x: position.x,
                      y: position.y,
                      scale,
                    }).then((updated) => {
                      setHomeObjects((current) => current.map((entry) => entry.id === updated.id
                        ? { ...updated, data: { ...updated.data, imageUrl: entry.data?.imageUrl } }
                        : entry));
                    }).catch((saveError) => {
                      console.error("Could not move home object:", saveError);
                      setError("Unable to save the new position. Please try again.");
                    });
                  }
                }}
                aria-label={arrangingObjects
                  ? "Move " + (item.title ?? "saved object") + " with arrow keys or drag; hold Shift to move farther"
                  : "Inspect " + (item.title ?? "saved object")}
              >
                {imageUrl ? <img src={imageUrl} alt="" /> : <span className="world-object-pin"><Sparkles size={14} /></span>}
                <span className="world-scene-object-label">{item.title ?? "Keepsake"}</span>
              </button>
            );
          })}
          {loading && <div className="world-scene-loading">Opening your home…</div>}
        </div>

        {selectedObject && (
          <div className="world-object-detail" role="status">
            <div>
              <span className="world-eyebrow">A THING WE KEEP</span>
              <strong>{selectedObject.title ?? "Untitled object"}</strong>
              {selectedObject.body && <p>{selectedObject.body}</p>}
              {arrangingObjects && selectedObject.data?.location === "displayed" && (
                <div className="world-object-size-controls">
                  <button type="button" aria-label="Make object smaller" onClick={() => void resizeHomeObject(selectedObject, -0.1)}>−</button>
                  <span>Size</span>
                  <button type="button" aria-label="Make object larger" onClick={() => void resizeHomeObject(selectedObject, 0.1)}>+</button>
                </div>
              )}
              {selectedObject.data?.location === "displayed" && (
                <button
                  type="button"
                  className="world-object-action"
                  onClick={() => void putAwayObject(selectedObject)}
                >
                  Put away
                </button>
              )}
            </div>
            <button type="button" aria-label="Close object details" onClick={() => setSelectedObject(null)}>
              <X size={16} />
            </button>
          </div>
        )}

        <div className="world-room-list" aria-label="Apartment rooms">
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
            <p>{dominic ? dominic.location === "out" ? "Out in the city" : roomName(dominic.location) : "His whereabouts are not available yet"}</p>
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
          <MessageCircle size={17} /> Talk to Dominic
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
        {loading ? <p className="world-empty-copy">Looking around…</p> : visibleObjects.length ? (
          <div className="world-object-list">
            {visibleObjects.map((item) => (
              <button type="button" className="world-object-row" key={item.id} onClick={() => setSelectedObject(item)}>
                <span aria-hidden="true">✦</span>
                <div>
                  <strong>{item.title ?? "Untitled object"}</strong>
                  {item.body && <p>{item.body}</p>}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="world-empty-copy">This room is waiting to collect its first keepsakes. Nothing appears here until you choose to add it.</p>
        )}
        {storedObjects.length > 0 && (
          <div className="world-stored-objects">
            <div className="world-stored-heading">
              <span className="world-eyebrow">KEPT FOR LATER</span>
              <span>{storedObjects.length} stored</span>
            </div>
            {storedObjects.map((item) => (
              <div className="world-stored-row" key={item.id}>
                <div>
                  <strong>{item.title ?? "Untitled keepsake"}</strong>
                  {item.body && <p>{item.body}</p>}
                </div>
                <button type="button" onClick={() => void bringBackObject(item)}>
                  Bring back
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {error && <p className="world-error" role="alert">{error}</p>}

      <section className="world-next-steps" aria-label="Explore your world">
        <button type="button" onClick={() => onOpen("diary")}><span>Our story</span><small>Diary & memories</small></button>
        <button type="button" onClick={() => onOpen("dates")}><span>Make a plan</span><small>Dates & events</small></button>
        <button type="button" onClick={() => onOpen("places")}><span>Go somewhere</span><small>Places to discover</small></button>
      </section>
      <div className="world-footer-note"><Music2 size={13} /> Every day leaves a little trace.</div>
    </section>
  );
}
