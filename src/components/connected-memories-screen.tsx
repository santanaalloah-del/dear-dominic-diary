import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Image as ImageIcon, Plus, X } from "lucide-react";

import { usePrivateDiario } from "@/components/private-diario";
import { ConnectedDiaryObject } from "@/components/connected-diary-object";
import { ConnectedObjectDetailScreen } from "@/components/connected-object-detail-screen";
import {
  addItemToMemory,
  createMemory,
  getMemories,
  removeItemFromMemory,
  type DiarioItem,
} from "@/lib/diario-world";
import {
  connectedKindLabel,
  getRecentRealMoments,
  getConnectableDiaryItems,
  getMemoryConnectedItems,
  getMemoryConnectionMap,
  type ConnectedDiaryView,
  type MemoryConnectionMap,
} from "@/lib/connected-diary";

import "./connected-diary.css";

type MemoryFilter = "all" | "photos" | "letters" | "music" | "dates";
type ChatMomentMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };

async function getRecentChatMomentMessages(userId: string): Promise<ChatMomentMessage[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("id,role,content,created_at")
    .eq("user_id", userId)
    .in("role", ["user", "assistant"])
    .order("created_at", { ascending: false })
    .limit(12);
  if (error) throw error;
  return (data ?? []).map((message) => ({
    id: String(message.id),
    role: message.role === "assistant" ? "assistant" : "user",
    content: (message.content ?? "")
      .replace(/<REPLY_TO\s*:[\s\S]*?>\s*/gi, "")
      .replace(/\[\s*message_id\s*:[^\]]+\]\s*/gi, "")
      .trim(),
    created_at: message.created_at,
  })).filter((message) => message.content.length > 0);
}

const filters: Array<{ id: MemoryFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "photos", label: "Photos" },
  { id: "letters", label: "Letters" },
  { id: "music", label: "Music" },
  { id: "dates", label: "Dates" },
];

function wantedKind(filter: MemoryFilter) {
  if (filter === "photos") return "photo";
  if (filter === "letters") return "letter";
  if (filter === "music") return "song";
  if (filter === "dates") return "date";
  return null;
}

function memoryDate(memory: DiarioItem) {
  return memory.event_at ?? memory.created_at;
}

function monthKey(memory: DiarioItem) {
  const date = new Date(memoryDate(memory));

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export function ConnectedMemoriesScreen() {
  const { session } = usePrivateDiario();
  const [selectedObjectId, setSelectedObjectId] =
    useState<string | null>(null);

  const [memories, setMemories] = useState<DiarioItem[]>([]);
  const [realMoments, setRealMoments] = useState<ConnectedDiaryView[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMomentMessage[]>([]);
  const [savingChatMessageId, setSavingChatMessageId] = useState<string | null>(null);
  const [connectionMap, setConnectionMap] =
    useState<MemoryConnectionMap>({});
  const [selectedMemory, setSelectedMemory] =
    useState<DiarioItem | null>(null);
  const [selectedObjects, setSelectedObjects] =
    useState<ConnectedDiaryView[]>([]);
  const [choices, setChoices] =
    useState<ConnectedDiaryView[]>([]);
  const [filter, setFilter] = useState<MemoryFilter>("all");
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [editingObjects, setEditingObjects] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function loadMemories() {
    const [loaded, moments, messages] = await Promise.all([
      getMemories(session.user.id),
      getRecentRealMoments(session.user.id),
      getRecentChatMomentMessages(session.user.id),
    ]);
    setMemories(loaded);
    setRealMoments(moments);
    setChatMessages(messages);

    const map = await getMemoryConnectionMap({
      userId: session.user.id,
      memoryIds: loaded.map((memory) => memory.id),
    });

    setConnectionMap(map);
  }

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);

    void Promise.all([
      getMemories(session.user.id),
      getRecentRealMoments(session.user.id),
      getRecentChatMomentMessages(session.user.id),
    ])
      .then(async ([loaded, moments, messages]) => {
        if (!active) return;

        const map = await getMemoryConnectionMap({
          userId: session.user.id,
          memoryIds: loaded.map((memory) => memory.id),
        });

        if (!active) return;

        setMemories(loaded);
        setRealMoments(moments);
        setChatMessages(messages);
        setConnectionMap(map);
      })
      .catch((nextError) => {
        console.error("Could not open Moments:", nextError);
        if (active) {
          setError("Moments could not be opened right now.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session.user.id]);

  const visibleMemories = useMemo(() => {
    const kind = wantedKind(filter);

    if (!kind) return memories;

    return memories.filter((memory) =>
      (connectionMap[memory.id] ?? []).some(
        (view) => view.item.kind === kind
      )
    );
  }, [memories, connectionMap, filter]);

  const visibleRealMoments = useMemo(() => {
    const kind = wantedKind(filter);
    if (!kind) return realMoments;
    return realMoments.filter((view) => view.item.kind === kind);
  }, [realMoments, filter]);

  const savedChatMessageIds = useMemo(() => new Set(
    memories
      .map((memory) => memory.data?.source_chat_message_id)
      .filter((id): id is string | number => typeof id === "string" || typeof id === "number")
      .map((id) => String(id))
  ), [memories]);

  async function keepChatMessageAsMoment(message: ChatMomentMessage) {
    if (savedChatMessageIds.has(message.id) || savingChatMessageId) return;
    setSavingChatMessageId(message.id);
    setError(null);
    try {
      const created = await createMemory({
        userId: session.user.id,
        title: message.role === "assistant" ? "A message from Dominic" : "A message from you",
        body: message.content,
        eventAt: message.created_at,
        sourceChatMessageId: message.id,
      });
      setMemories((current) => [created, ...current]);
    } catch (saveError) {
      console.error("Could not save chat message to Moments:", saveError);
      setError("This chat message could not be saved. Please try again.");
    } finally {
      setSavingChatMessageId(null);
    }
  }

  const groupedMemories = useMemo(() => {
    const groups: Array<{
      label: string;
      memories: DiarioItem[];
    }> = [];

    for (const memory of visibleMemories) {
      const label = monthKey(memory);
      const existing = groups.find((group) => group.label === label);

      if (existing) {
        existing.memories.push(memory);
      } else {
        groups.push({
          label,
          memories: [memory],
        });
      }
    }

    return groups;
  }, [visibleMemories]);

  async function openMemory(memory: DiarioItem) {
    setSelectedMemory(memory);
    setOpening(true);
    setEditingObjects(false);
    setError(null);

    try {
      const objects = await getMemoryConnectedItems({
        userId: session.user.id,
        memoryId: memory.id,
      });

      setSelectedObjects(objects);
    } catch (nextError) {
      console.error("Could not open connected memory:", nextError);
      setError("The memory could not be opened.");
    } finally {
      setOpening(false);
    }
  }

  async function startEditingObjects() {
    if (!selectedMemory) return;

    setError(null);

    try {
      const loaded = await getConnectableDiaryItems(session.user.id);
      setChoices(loaded);
      setEditingObjects(true);
    } catch (nextError) {
      console.error("Could not load connectable diary objects:", nextError);
      setError("The diary objects could not be opened.");
    }
  }

  async function toggleObject(view: ConnectedDiaryView) {
    if (!selectedMemory) return;

    const connected = selectedObjects.some(
      (current) => current.item.id === view.item.id
    );

    setError(null);

    try {
      if (connected) {
        await removeItemFromMemory({
          userId: session.user.id,
          memoryId: selectedMemory.id,
          itemId: view.item.id,
        });

        setSelectedObjects((current) =>
          current.filter((item) => item.item.id !== view.item.id)
        );
      } else {
        await addItemToMemory({
          userId: session.user.id,
          memoryId: selectedMemory.id,
          itemId: view.item.id,
        });

        setSelectedObjects((current) => [...current, view]);
      }

      setConnectionMap((current) => ({
        ...current,
        [selectedMemory.id]: connected
          ? (current[selectedMemory.id] ?? []).filter(
              (item) => item.item.id !== view.item.id
            )
          : [...(current[selectedMemory.id] ?? []), view],
      }));
    } catch (nextError) {
      console.error("Could not change Memory connection:", nextError);
      setError("That object could not be changed.");
    }
  }

  async function saveMemory() {
    if (!title.trim() || saving) return;

    setSaving(true);
    setError(null);

    try {
      const memory = await createMemory({
        userId: session.user.id,
        title,
        body,
      });

      setTitle("");
      setBody("");
      setCreating(false);
      setMemories((current) => [memory, ...current]);
      setConnectionMap((current) => ({
        ...current,
        [memory.id]: [],
      }));
    } catch (nextError) {
      console.error("Could not create Memory:", nextError);
      setError("The memory could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (selectedObjectId) {
    return (
      <ConnectedObjectDetailScreen
        itemId={selectedObjectId}
        onOpenRelated={setSelectedObjectId}
        onBack={() => {
          setSelectedObjectId(
            null
          );

          if (
            selectedMemory
          ) {
            void openMemory(
              selectedMemory
            );
          }

          void loadMemories();
        }}
      />
    );
  }

  if (selectedMemory) {
    return (
      <section className="connected-memories-screen visual-polished">
        <header className="connected-detail-header">
          <button
            type="button"
            onClick={() => {
              setSelectedMemory(null);
              setSelectedObjects([]);
              setEditingObjects(false);
            }}
          >
            ← Moments
          </button>

          <small>MOMENT</small>

          <h1>{selectedMemory.title ?? "Untitled memory"}</h1>

          <time>
            {new Intl.DateTimeFormat("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            }).format(new Date(memoryDate(selectedMemory)))}
          </time>

          {selectedMemory.body && <p>{selectedMemory.body}</p>}
        </header>

        {opening ? (
          <div className="connected-empty">Opening memory…</div>
        ) : editingObjects ? (
          <section className="connected-object-picker">
            <header>
              <div>
                <small>REAL OBJECTS</small>
                <strong>What belongs to this memory?</strong>
              </div>

              <button
                type="button"
                onClick={() => setEditingObjects(false)}
              >
                Done
              </button>
            </header>

            {choices.length === 0 ? (
              <p>There are no diary objects available yet.</p>
            ) : (
              <div className="connected-picker-list">
                {choices.map((view) => {
                  const connected = selectedObjects.some(
                    (item) => item.item.id === view.item.id
                  );

                  return (
                    <button
                      key={view.item.id}
                      type="button"
                      className={connected ? "connected" : ""}
                      onClick={() => void toggleObject(view)}
                    >
                      <span>
                        {connected ? "✓" : "+"}
                      </span>

                      <div>
                        <small>{connectedKindLabel(view.item.kind)}</small>
                        <strong>
                          {view.item.title ??
                            connectedKindLabel(view.item.kind)}
                        </strong>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="connected-memory-objects">
            {selectedObjects.length === 0 ? (
              <div className="connected-empty">
                <ImageIcon size={23} strokeWidth={1.3} />
                <strong>No objects connected yet.</strong>
                <p>
                  Add photos, letters, music, dates, diary pages,
                  places, keepsakes or outfits. They stay the same
                  original objects everywhere.
                </p>
              </div>
            ) : (
              selectedObjects.map((view) => (
                <ConnectedDiaryObject
                  key={view.item.id}
                  view={view}
                  onOpen={() =>
                    setSelectedObjectId(view.item.id)
                  }
                />
              ))
            )}

            <button
              type="button"
              className="connected-add-objects"
              onClick={() => void startEditingObjects()}
            >
              <Plus size={15} />
              Add or remove real objects
            </button>
          </section>
        )}

        {error && <p className="connected-error">{error}</p>}
      </section>
    );
  }

  return (
    <section className="connected-memories-screen visual-polished">
      <header className="connected-screen-intro">
        <small>THE LITTLE THINGS WE KEEP</small>
        <h1>Moments</h1>
        <p>
          A cozy scrapbook of the photos, letters, songs and dates
          that make up your shared story.
        </p>
      </header>

      <div className="connected-memory-toolbar">
        <div role="tablist" aria-label="Memory type">
          {filters.map((option) => (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={filter === option.id}
              className={filter === option.id ? "active" : ""}
              onClick={() => setFilter(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="connected-new-memory"
          onClick={() => setCreating(true)}
        >
          <Plus size={14} />
          New moment
        </button>
      </div>

      {creating && (
        <section className="connected-memory-create">
          <header>
            <div>
              <small>NEW MOMENT</small>
              <strong>Keep this moment</strong>
            </div>

            <button type="button" onClick={() => setCreating(false)}>
              <X size={15} />
            </button>
          </header>

          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="A name for this moment"
          />

          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="A small note about the moment…"
            rows={4}
          />

          <button
            type="button"
            onClick={() => void saveMemory()}
            disabled={!title.trim() || saving}
          >
            {saving ? "Saving…" : "Save moment"}
          </button>
        </section>
      )}

      {loading ? (
        <div className="connected-empty">Opening Memories…</div>
      ) : groupedMemories.length === 0 && visibleRealMoments.length === 0 && chatMessages.length === 0 ? (
        <div className="connected-empty connected-moments-empty">
          <div className="connected-empty-art" aria-hidden="true">
            <svg viewBox="0 0 150 112" fill="none">
              <path d="M17 31 Q43 18 73 35 V94 Q43 77 17 88Z" fill="#E8C9B5" stroke="#936B60" strokeWidth="4" strokeLinejoin="round"/>
              <path d="M73 35 Q104 18 133 31 V88 Q103 77 73 94Z" fill="#F3DFCF" stroke="#936B60" strokeWidth="4" strokeLinejoin="round"/>
              <path d="M73 35 V94" stroke="#936B60" strokeWidth="4"/>
              <rect x="31" y="42" width="29" height="24" rx="4" fill="#B9C8B2" stroke="#936B60" strokeWidth="2.5" transform="rotate(-5 31 42)"/>
              <circle cx="47" cy="50" r="5" fill="#F0C48B"/>
              <path d="M35 63 Q43 53 50 62 Q55 55 59 64" stroke="#7D9279" strokeWidth="2.5" strokeLinecap="round"/>
              <path d="M91 51 C91 44 101 42 105 50 C109 42 120 44 120 52 C120 62 105 70 105 70 C105 70 91 61 91 51Z" fill="#C88C8C" stroke="#936B60" strokeWidth="2"/>
              <path d="M19 18 L23 10 M15 14 L7 12 M130 18 L136 10 M134 20 L143 19" stroke="#C18B76" strokeWidth="3" strokeLinecap="round"/>
              <path d="M64 13 Q70 4 76 13 Q70 20 64 13Z" fill="#D9AD79"/>
            </svg>
          </div>
          <small>YOUR LITTLE SCRAPBOOK</small>
          <strong>The first page is waiting.</strong>
          <p>
            Photos, letters, songs and dates saved in Diário will
            gather here as moments you can come back to.
          </p>
        </div>
      ) : (
        <div className="connected-memory-timeline">
          {groupedMemories.map((group) => (
            <section className="connected-memory-month" key={group.label}>
              <header>
                <span />
                <strong>{group.label}</strong>
              </header>

              {group.memories.map((memory, index) => {
                const objects = connectionMap[memory.id] ?? [];

                return (
                  <button
                    key={memory.id}
                    type="button"
                    className={[
                      "connected-memory-node",
                      index % 3 === 1 ? "memory-node-right" : "",
                      objects.length >= 3 ? "memory-node-important" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => void openMemory(memory)}
                  >
                    <time>
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "numeric",
                      }).format(new Date(memoryDate(memory)))}
                    </time>

                    <strong>{memory.title ?? "Untitled memory"}</strong>

                    {memory.body && <p>{memory.body}</p>}

                    {objects.length > 0 && (
                      <div className="connected-memory-previews">
                        {objects.slice(0, 4).map((view) =>
                          view.item.kind === "photo" && view.mediaUrl ? (
                            <img
                              key={view.item.id}
                              src={view.mediaUrl}
                              alt=""
                              loading="lazy"
                            />
                          ) : (
                            <span key={view.item.id}>
                              {connectedKindLabel(view.item.kind)}
                            </span>
                          )
                        )}
                      </div>
                    )}

                    <small>
                      {objects.length === 0
                        ? "empty memory"
                        : `${objects.length} connected ${
                            objects.length === 1 ? "object" : "objects"
                          }`}
                    </small>
                  </button>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {chatMessages.length > 0 && (
        <section className="connected-memory-objects connected-chat-moments">
          <header><div><small>WORDS WE SHARED</small><strong>From our conversation</strong></div></header>
          <div className="connected-chat-moment-list">
            {chatMessages.map((message) => {
              const saved = savedChatMessageIds.has(message.id);
              return (
                <article className="connected-chat-moment" key={message.id}>
                  <small>{message.role === "assistant" ? "Dominic" : "You"} · {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(message.created_at))}</small>
                  <p>{message.content}</p>
                  <button type="button" disabled={saved || savingChatMessageId !== null} onClick={() => void keepChatMessageAsMoment(message)}>
                    {saved ? "Kept in Moments" : savingChatMessageId === message.id ? "Saving…" : "Keep this message"}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {visibleRealMoments.length > 0 && (
        <section className="connected-memory-objects connected-real-moments">
          <header>
            <div>
              <small>ALREADY IN YOUR DIARY</small>
              <strong>Moments you can revisit</strong>
            </div>
          </header>
          {visibleRealMoments.map((view) => (
            <ConnectedDiaryObject
              key={view.item.id}
              view={view}
              onOpen={() => setSelectedObjectId(view.item.id)}
            />
          ))}
        </section>
      )}

      {error && <p className="connected-error">{error}</p>}
    </section>
  );
}
