import { ArrowLeft, ArrowUpRight, Clock3, HeartHandshake, MessageCircle, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { usePrivateDiario } from "@/components/private-diario";
import { getCurrentRelationshipThreads, getOpenPendingThreads } from "@/lib/relationship-continuity";

type Props = { onOpen: (screen: "chat" | "home") => void };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function summary(value: unknown): string {
  if (typeof value === "string") return value.trim();
  const item = record(value);
  const result = item.summary ?? item.position ?? item.description ?? item.content;
  return typeof result === "string" ? result.trim() : "";
}

function pendingStatus(status: string): string {
  switch (status) {
    case "active": return "In motion";
    case "delayed": return "Delayed";
    case "blocked": return "Waiting on something";
    case "revived": return "Picked back up";
    default: return "Taking shape";
  }
}

function relationshipStatus(status: string): string {
  switch (status) {
    case "partially_repaired": return "Repair in progress";
    case "paused": return "Paused together";
    case "accepted_disagreement": return "Difference accepted";
    case "lingering_effect": return "Still settling";
    case "active": return "Still open";
    default: return "New conversation";
  }
}

function formatRelevantAfter(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

export function ContinuityScreen({ onOpen }: Props) {
  const { session } = usePrivateDiario();
  const [pending, setPending] = useState<Awaited<ReturnType<typeof getOpenPendingThreads>>>([]);
  const [threads, setThreads] = useState<Awaited<ReturnType<typeof getCurrentRelationshipThreads>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      getOpenPendingThreads(session.user.id),
      getCurrentRelationshipThreads(session.user.id),
    ]).then(([pendingItems, relationshipItems]) => {
      if (!active) return;
      setPending(pendingItems);
      setThreads(relationshipItems);
      setError(null);
    }).catch((cause) => {
      console.warn("Continuity screen could not be loaded:", cause);
      if (active) setError("We couldn't load this part of your world just now.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [session.user.id]);

  return (
    <main className="continuity-screen visual-polished">
      <header className="continuity-heading">
        <button type="button" className="continuity-back" onClick={() => onOpen("home")} aria-label="Back home">
          <ArrowLeft size={17} />
          Home
        </button>
        <p className="type-overline">THE THREADS WE KEEP</p>
        <div className="continuity-title-row">
          <div>
            <h1>Things we'll come back to.</h1>
            <p>Promises, conversations and little things that deserve a follow-through.</p>
          </div>
          <span className="continuity-heading-mark"><HeartHandshake size={23} /></span>
        </div>
      </header>

      {error && <p className="continuity-error" role="alert">{error}</p>}

      <section className="continuity-section" aria-labelledby="continuity-promises-title">
        <div className="continuity-section-heading">
          <div><span className="type-overline">WHAT'S STILL IN MOTION</span><h2 id="continuity-promises-title">Promises & follow-through</h2></div>
          <span className="continuity-count">{loading ? "—" : pending.length}</span>
        </div>
        {loading ? (
          <p className="continuity-empty">Gathering the things still in motion…</p>
        ) : pending.length === 0 ? (
          <div className="continuity-empty-card">
            <Sparkles size={17} />
            <p>Nothing is waiting for follow-through right now.</p>
            <small>When Dominic makes a concrete promise, it can live here until he actually keeps it.</small>
          </div>
        ) : (
          <div className="continuity-card-list">
            {pending.map((item) => {
              const details = record(item.details);
              const description = summary(details.commitment ?? details.summary ?? details.description);
              const relevantAfter = formatRelevantAfter(item.relevant_after);
              return (
                <article className="continuity-item-card" key={item.id}>
                  <div className="continuity-item-topline">
                    <span className="continuity-status">{pendingStatus(item.status)}</span>
                    {relevantAfter && <span className="continuity-date"><Clock3 size={12} /> {relevantAfter}</span>}
                  </div>
                  <h3>{item.title}</h3>
                  {description && <p>{description}</p>}
                  <button type="button" className="continuity-chat-link" onClick={() => onOpen("chat")}>
                    Return to this with Dominic <ArrowUpRight size={14} />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="continuity-section" aria-labelledby="continuity-threads-title">
        <div className="continuity-section-heading">
          <div><span className="type-overline">WHAT DESERVES CARE</span><h2 id="continuity-threads-title">Conversations to revisit</h2></div>
          <span className="continuity-count">{loading ? "—" : threads.length}</span>
        </div>
        {loading ? (
          <p className="continuity-empty">Gathering the conversations we've kept…</p>
        ) : threads.length === 0 ? (
          <div className="continuity-empty-card">
            <MessageCircle size={17} />
            <p>No unfinished relationship topics right now.</p>
            <small>Only meaningful disagreements, boundaries, repairs and conversations belong here — not ordinary teasing or different tastes.</small>
          </div>
        ) : (
          <div className="continuity-card-list">
            {threads.map((item) => {
              const dominicPosition = summary(item.dominic_position);
              const alloahPosition = summary(item.alloah_position);
              const sharedUnderstanding = summary(item.shared_understanding);
              const unresolved = Array.isArray(item.unresolved_points)
                ? item.unresolved_points.map((point) => summary(point) || (typeof point === "string" ? point : "")).filter(Boolean)
                : [];
              return (
                <article className="continuity-item-card continuity-relationship-card" key={item.id}>
                  <div className="continuity-item-topline">
                    <span className="continuity-status">{relationshipStatus(item.status)}</span>
                    <span className="continuity-thread-type">{item.thread_type.replaceAll("_", " ")}</span>
                  </div>
                  <h3>{item.title}</h3>
                  {dominicPosition && <p><strong>Dominic:</strong> {dominicPosition}</p>}
                  {alloahPosition && <p><strong>Alloah:</strong> {alloahPosition}</p>}
                  {sharedUnderstanding && <p className="continuity-shared-understanding"><strong>What we understand:</strong> {sharedUnderstanding}</p>}
                  {unresolved.length > 0 && (
                    <ul className="continuity-unresolved-list">
                      {unresolved.map((point, index) => <li key={index}>{point}</li>)}
                    </ul>
                  )}
                  <button type="button" className="continuity-chat-link" onClick={() => onOpen("chat")}>
                    Talk it through with Dominic <ArrowUpRight size={14} />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="continuity-footnote">A promise stays open until it's fulfilled. A conversation stays open until there's a real understanding — never just because the app wants a neat ending.</p>
    </main>
  );
}
