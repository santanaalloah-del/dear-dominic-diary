import { supabase } from "@/integrations/supabase/client";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Clock,
} from "lucide-react";

import {
  usePrivateDiario,
} from "@/components/private-diario";

import {
  ConnectedDiaryObject,
} from "@/components/connected-diary-object";

import {
  ConnectedObjectDetailScreen,
} from "@/components/connected-object-detail-screen";

import {
  createMemory,
  getMemories,
  getTimelineItems,
} from "@/lib/diario-world";

import {
  getTimelineDisposition,
} from "@/lib/timeline-classification";

import {
  collectDateConnectedMoments,
  type DateConnectedMoment,
} from "@/lib/date-connected-moments";

import {
  connectedKindLabel,
  connectedMoment,
  getMemoryConnectionMap,
  hydrateDiaryItems,
  type ConnectedDiaryView,
  type MemoryConnectionMap,
} from "@/lib/connected-diary";

import "./connected-diary.css";
import "./date-connected-moments.css";

type TimelineView =
  | "all"
  | "lived"
  | "planned";

type ChatTimelineMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };

type TimelineEntry =
  | {
      kind: "chat_message";
      key: string;
      happenedAt: string;
      message: ChatTimelineMessage;
    }
  | {
      kind:
        "object";
      key:
        string;
      happenedAt:
        string;
      view:
        ConnectedDiaryView;
    }
  | {
      kind:
        "date_moment";
      key:
        string;
      happenedAt:
        string;
      moment:
        DateConnectedMoment;
    };

function timelineDateLabel(
  value: string
) {
  const date =
    new Date(
      value
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "en-US",
    {
      month:
        "short",
      day:
        "numeric",
      year:
        "numeric",
      hour:
        "numeric",
      minute:
        "2-digit",
    }
  ).format(
    date
  );
}

export function ConnectedTimelineScreen() {
  const {
    session,
  } =
    usePrivateDiario();

  const [
    selectedObjectId,
    setSelectedObjectId,
  ] =
    useState<
      string | null
    >(null);

  const [
    refreshKey,
    setRefreshKey,
  ] =
    useState(0);

  const [
    view,
    setView,
  ] =
    useState<
      TimelineView
    >("all");

  const [
    items,
    setItems,
  ] =
    useState<
      ConnectedDiaryView[]
    >([]);

  const [
    dateMoments,
    setDateMoments,
  ] =
    useState<
      DateConnectedMoment[]
    >([]);

  const [chatMessages, setChatMessages] = useState<ChatTimelineMessage[]>([]);
  const [savedChatMessageIds, setSavedChatMessageIds] = useState<Set<string>>(new Set());
  const [savingChatMessageId, setSavingChatMessageId] = useState<string | null>(null);

  const [
    connectionMap,
    setConnectionMap,
  ] =
    useState<
      MemoryConnectionMap
    >({});

  const [
    expandedId,
    setExpandedId,
  ] =
    useState<
      string | null
    >(null);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    error,
    setError,
  ] =
    useState<
      string | null
    >(null);

  useEffect(() => {
    let active = true;
    const loadTimeout = window.setTimeout(() => {
      if (!active) return;
      setError("The timeline is taking longer than expected. You can retry without losing anything.");
      setLoading(false);
    }, 12000);

    setLoading(true);
    setError(null);

    void Promise.all([
      getTimelineItems(session.user.id),
      getMemories(session.user.id),
      supabase
        .from("messages")
        .select("id,role,content,created_at")
        .eq("user_id", session.user.id)
        .in("role", ["user", "assistant"])
        .order("created_at", { ascending: false })
        .limit(500)
        .then(({ data, error }) => {
          if (error) throw error;
          return (data ?? []).map((message) => ({
            ...message,
            id: String(message.id),
          })) as ChatTimelineMessage[];
        })
        .catch((messageError) => {
          console.warn("Chat messages could not be added to Timeline:", messageError);
          return [] as ChatTimelineMessage[];
        }),
    ])
      .then(async ([loaded, loadedMemories, loadedChatMessages]) => {
        const hydrated = await hydrateDiaryItems(loaded);
        const containerIds = hydrated
          .filter(({ item }) =>
            item.kind === "date" || item.kind === "story_memory"
          )
          .map(({ item }) => item.id);

        const connections = await getMemoryConnectionMap({
          userId: session.user.id,
          memoryIds: containerIds,
        });

        const moments = collectDateConnectedMoments(
          loaded.filter((item) => item.kind === "date")
        );

        return { hydrated, connections, moments, loadedChatMessages, loadedMemories };
      })
      .then(({ hydrated, connections, moments, loadedChatMessages, loadedMemories }) => {
        if (!active) return;
        setItems(hydrated);
        setConnectionMap(connections);
        setDateMoments(moments);
        setChatMessages(loadedChatMessages);
        setSavedChatMessageIds(new Set(
          loadedMemories
            .map((memory) => memory.data?.source_chat_message_id)
            .filter((id): id is string | number => typeof id === "string" || typeof id === "number")
            .map((id) => String(id))
        ));
        setError(null);
      })
      .catch((nextError) => {
        console.error("Could not open connected Timeline:", nextError);
        if (active) {
          setError("The timeline could not be opened. Try again in a moment.");
        }
      })
      .finally(() => {
        window.clearTimeout(loadTimeout);
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(loadTimeout);
    };
  }, [session.user.id, refreshKey]);

  async function keepChatMessageAsMoment(message: ChatTimelineMessage) {
    if (savedChatMessageIds.has(message.id) || savingChatMessageId) return;
    setSavingChatMessageId(message.id);
    setError(null);
    try {
      await createMemory({
        userId: session.user.id,
        title: message.role === "assistant" ? "A message from Dominic" : "A message from you",
        body: message.content,
        eventAt: message.created_at,
        sourceChatMessageId: message.id,
      });
      setSavedChatMessageIds((current) => new Set([...current, message.id]));
    } catch (saveError) {
      console.error("Could not save chat message as a Moment:", saveError);
      setError("This message could not be saved to Moments. Please try again.");
    } finally {
      setSavingChatMessageId(null);
    }
  }

  const visible =
    useMemo(
      (): TimelineEntry[] => {
        const dateIdsWithMoments =
          new Set(
            dateMoments.map(
              (
                moment
              ) =>
                moment.dateId
            )
          );

        const objectEntries =
          items
            .filter(
              ({
                item,
              }) => {
                const disposition =
                  getTimelineDisposition(
                    item
                  );

                if (
                  view ===
                  "planned"
                ) {
                  return disposition ===
                    "planned";
                }

                if (
                  view ===
                  "lived" &&
                  disposition !==
                    "lived"
                ) {
                  return false;
                }

                if (
                  item.kind ===
                    "date" &&
                  disposition !==
                    "planned" &&
                  dateIdsWithMoments.has(
                    item.id
                  )
                ) {
                  return false;
                }

                return true;
              }
            )
            .map(
              (
                entry
              ): TimelineEntry => ({
                kind:
                  "object",
                key:
                  `object:${entry.item.id}`,
                happenedAt:
                  connectedMoment(
                    entry.item
                  ),
                view:
                  entry,
              })
            );

        const momentEntries =
          view ===
          "planned"
            ? []
            : dateMoments.map(
                (
                  moment
                ): TimelineEntry => ({
                  kind:
                    "date_moment",
                  key:
                    moment.id,
                  happenedAt:
                    moment.happenedAt,
                  moment,
                })
              );

        const chatEntries: TimelineEntry[] =
          view === "planned"
            ? []
            : chatMessages
                .filter((message) => Boolean(message.content?.trim()))
                .map((message) => ({
                  kind: "chat_message",
                  key: "chat:" + message.id,
                  happenedAt: message.created_at,
                  message,
                }));

        return [
          ...objectEntries,
          ...momentEntries,
          ...chatEntries,
        ].sort(
          (
            first,
            second
          ) =>
            new Date(
              second.happenedAt
            ).getTime() -
            new Date(
              first.happenedAt
            ).getTime()
        );
      },
      [
        items,
        dateMoments,
        chatMessages,
        view,
      ]
    );

  if (
    selectedObjectId
  ) {
    return (
      <ConnectedObjectDetailScreen
        itemId={
          selectedObjectId
        }
        onOpenRelated={
          setSelectedObjectId
        }
        onBack={() => {
          setSelectedObjectId(
            null
          );

          setRefreshKey(
            (
              current
            ) =>
              current +
              1
          );
        }}
      />
    );
  }

  return (
    <section className="connected-timeline-screen visual-polished">
      <header className="connected-screen-intro">
        <small>
          THE CONTINUOUS STORY
        </small>

        <h1>
          Timeline
        </h1>

        <p>
          Messages, photographs, letters, Dates and the little things that happened all belong to the same continuous story.
        </p>
      </header>

      <div
        className="connected-timeline-tabs"
        role="tablist"
      >
        {(
          [
            "all",
            "lived",
            "planned",
          ] as TimelineView[]
        ).map(
          (
            option
          ) => (
            <button
              key={
                option
              }
              type="button"
              role="tab"
              aria-selected={
                view ===
                option
              }
              className={
                view ===
                option
                  ? "active"
                  : ""
              }
              onClick={() =>
                setView(
                  option
                )
              }
            >
              {option[0].toUpperCase() +
                option.slice(
                  1
                )}
            </button>
          )
        )}
      </div>

      {error ? (
        <div className="connected-empty connected-timeline-error" role="alert">
          <Clock size={25} strokeWidth={1.3} />
          <strong>The timeline needs another moment.</strong>
          <p>{error}</p>
          <button type="button" onClick={() => setRefreshKey((current) => current + 1)}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="connected-empty">
          Opening Timeline…
        </div>
      ) : visible.length === 0 ? (
        <div className="connected-empty">
          <Clock size={25} strokeWidth={1.3} />
          <strong>The timeline begins here.</strong>
          <p>Real moments will gather here as they happen.</p>
        </div>
      ) : (
        <div className="connected-timeline-stream">
          {visible.map(
            (
              entry
            ) => {
              if (entry.kind === "chat_message") {
                const messageExpanded = expandedId === entry.key;
                const fromDominic = entry.message.role === "assistant";
                return (
                  <article className="connected-timeline-entry chat-message-entry" key={entry.key}>
                    <span className="connected-timeline-dot" />
                    <time>{timelineDateLabel(entry.happenedAt)}</time>
                    <button
                      type="button"
                      className="chat-timeline-message-button"
                      aria-expanded={messageExpanded}
                      onClick={() => setExpandedId(messageExpanded ? null : entry.key)}
                    >
                      <small>CHAT · {fromDominic ? "DOMINIC" : "YOU"}</small>
                      <strong>{fromDominic ? "A message from Dominic" : "A message from you"}</strong>
                      <p className={messageExpanded ? "is-expanded" : ""}>{entry.message.content}</p>
                      <span>{messageExpanded ? "Show less" : "Read message"}</span>
                    </button>
                    <div className="chat-timeline-actions">
                      <button
                        type="button"
                        className={savedChatMessageIds.has(entry.message.id) ? "is-saved" : ""}
                        disabled={savedChatMessageIds.has(entry.message.id) || savingChatMessageId !== null}
                        onClick={() => void keepChatMessageAsMoment(entry.message)}
                      >
                        {savedChatMessageIds.has(entry.message.id)
                          ? "Saved in Moments"
                          : savingChatMessageId === entry.message.id
                            ? "Saving…"
                            : "Keep this message as a Moment"}
                      </button>
                    </div>
                  </article>
                );
              }

              if (
                entry.kind ===
                "date_moment"
              ) {
                return (
                  <article
                    className="connected-timeline-entry date-moment"
                    key={
                      entry.key
                    }
                  >
                    <span className="connected-timeline-dot" />

                    <time>
                      {timelineDateLabel(
                        entry.happenedAt
                      )}
                    </time>

                    <button
                      type="button"
                      className="date-timeline-moment-button"
                      onClick={() =>
                        setSelectedObjectId(
                          entry.moment.dateId
                        )
                      }
                    >
                      <small>
                        Date · {entry.moment.dateTitle}
                      </small>

                      <strong>
                        {entry.moment.title}
                      </strong>

                      {entry.moment.detail && (
                        <p>
                          {entry.moment.detail}
                        </p>
                      )}
                    </button>
                  </article>
                );
              }

              const object =
                entry.view;

              const expanded =
                expandedId ===
                object.item.id;

              const planned =
                !object
                  .item
                  .event_at &&
                Boolean(
                  object
                    .item
                    .planned_for
                );

              const contained =
                connectionMap[
                  object.item.id
                ] ??
                [];

              return (
                <article
                  className="connected-timeline-entry"
                  key={
                    entry.key
                  }
                >
                  <span className="connected-timeline-dot" />

                  <time>
                    {new Intl.DateTimeFormat(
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
                        connectedMoment(
                          object.item
                        )
                      )
                    )}
                  </time>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(
                        expanded
                          ? null
                          : object
                              .item
                              .id
                      )
                    }
                  >
                    <small>
                      {planned
                        ? `planned · ${connectedKindLabel(
                            object
                              .item
                              .kind
                          )}`
                        : connectedKindLabel(
                            object
                              .item
                              .kind
                          )}
                    </small>

                    <strong>
                      {object.item
                        .title ??
                        (
                          object
                            .item
                            .kind ===
                          "diary"
                            ? "Diary entry"
                            : connectedKindLabel(
                                object
                                  .item
                                  .kind
                              )
                        )}
                    </strong>

                    {!expanded &&
                      object.item
                        .body && (
                        <p>
                          {
                            object
                              .item
                              .body
                          }
                        </p>
                      )}

                    {contained.length >
                      0 && (
                      <small>
                        {
                          contained.length
                        } connected{" "}
                        {contained.length ===
                        1
                          ? "object"
                          : "objects"}
                      </small>
                    )}
                  </button>

                  {expanded && (
                    <div className="connected-timeline-expanded">
                      <ConnectedDiaryObject
                        view={
                          object
                        }
                        onOpen={() =>
                          setSelectedObjectId(
                            object
                              .item
                              .id
                          )
                        }
                      />

                      {contained.map(
                        (
                          child
                        ) => (
                          <ConnectedDiaryObject
                            key={
                              child
                                .item
                                .id
                            }
                            view={
                              child
                            }
                            onOpen={() =>
                              setSelectedObjectId(
                                child
                                  .item
                                  .id
                              )
                            }
                          />
                        )
                      )}
                    </div>
                  )}
                </article>
              );
            }
          )}
        </div>
      )}

      {error && (
        <p className="connected-error">
          {error}
        </p>
      )}
    </section>
  );
}
