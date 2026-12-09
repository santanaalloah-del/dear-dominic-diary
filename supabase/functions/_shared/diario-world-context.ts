export type DiarioWorldContextItem = {
  kind?: unknown;
  title?: unknown;
  body?: unknown;
  event_at?: unknown;
  planned_for?: unknown;
  owner?: unknown;
  data?: unknown;
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function text(value: unknown, max = 360): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function dateState(item: DiarioWorldContextItem, data: Record<string, unknown>): string {
  const state = text(data.flow_state, 24);
  if (state === "past") return "LIVED DATE";
  if (state === "live") return "DATE IN PROGRESS";
  if (state === "idea") return "DATE IDEA — NOT YET LIVED";
  if (state === "planned" || Boolean(item.planned_for)) return "UPCOMING DATE";
  if (item.event_at) return "DATE STARTED — COMPLETION NOT CONFIRMED";
  return "DATE IDEA — NOT YET LIVED";
}

function describe(item: DiarioWorldContextItem): string | null {
  const kind = text(item.kind, 32);
  const title = text(item.title, 120);
  if (!title && kind !== "diary") return null;
  const data = record(item.data);
  const details: string[] = [];

  if (kind === "date") {
    const place = text(data.place, 100);
    const neighborhood = text(data.world_neighborhood, 80);
    const summary = text(data.summary ?? data.live_note ?? item.body, 300);
    const experience = record(data.date_experience);
    const events = Array.isArray(experience.events) ? experience.events.slice(-3) : [];
    const eventNotes = events.map((entry) => {
      const event = record(entry);
      const type = text(event.type, 32);
      const eventPlace = text(event.placeName, 80);
      return type ? type + (eventPlace ? " at " + eventPlace : "") : "";
    }).filter(Boolean);
    if (place) details.push("place: " + place);
    if (neighborhood) details.push("neighborhood: " + neighborhood);
    if (summary) details.push("note: " + summary);
    if (eventNotes.length) details.push("recorded moments: " + eventNotes.join("; "));
    return "[" + dateState(item, data) + '] "' + title + '"' + (details.length ? " — " + details.join("; ") : "");
  }

  if (kind === "diary") {
    // Alloah's Diary is private; only Dominic's own pages belong in his context.
    if (text(item.owner, 24) !== "dominic") return null;
    const body = text(item.body, 420);
    if (!body) return null;
    const localDate = text(data.local_date, 24);
    const entryCount = typeof data.entry_count === "number" && Number.isFinite(data.entry_count)
      ? Math.max(1, Math.floor(data.entry_count))
      : 1;
    const details = [
      localDate ? "local day: " + localDate : "",
      "entries on page: " + entryCount,
    ].filter(Boolean);
    return "[DOMINIC'S OWN DIARY PAGE — PRIVATE WRITING]" +
      (details.length ? " (" + details.join("; ") + ")" : "") +
      " — " + body;
  }

  if (kind === "story_memory") {
    const body = text(item.body, 420);
    return '[SAVED MEMORY] "' + title + '"' + (body ? " — " + body : "");
  }

  if (kind === "letter") {
    const writer = text(data.written_by ?? item.owner, 24);
    const opened = data.opened === true;
    const label = writer === "dominic"
      ? opened ? "LETTER FROM DOMINIC — OPENED" : "LETTER FROM DOMINIC — UNOPENED"
      : writer === "alloah" ? "LETTER WRITTEN BY ALLOAH" : "LETTER";
    const body = text(item.body, 260);
    return "[" + label + '] "' + title + '"' + (body ? " — " + body : "");
  }

  if (kind === "place") {
    const status = text(data.placeStatus, 24);
    const neighborhood = text(data.neighborhood, 80);
    const label = status === "visited"
      ? "VISITED PLACE"
      : status === "saved"
        ? "SAVED PLACE — NOT YET VISITED"
        : "PLACE — VISIT STATUS UNKNOWN";
    if (neighborhood) details.push("neighborhood: " + neighborhood);
    const note = text(item.body, 180);
    if (note) details.push(note);
    return "[" + label + '] "' + title + '"' + (details.length ? " — " + details.join("; ") : "");
  }

  if (kind === "keepsake") {
    const body = text(item.body, 220);
    return '[KEEPSAKE] "' + title + '"' + (body ? " — " + body : "");
  }

  if (kind === "song") {
    const artist = text(data.artist, 100);
    const note = text(item.body, 180);
    if (artist) details.push("artist: " + artist);
    if (note) details.push(note);
    return '[SHARED SONG] "' + title + '"' + (details.length ? " — " + details.join("; ") : "");
  }

  return null;
}

/**
 * Formats the user's recent persisted Diary objects as factual context.
 * It deliberately labels proposals separately from lived events.
 */
export function formatDiarioWorldContext(items: unknown[]): string {
  if (!Array.isArray(items)) return "";
  return items
    .map((item) => describe(record(item) as DiarioWorldContextItem))
    .filter((line): line is string => Boolean(line))
    .slice(0, 12)
    .join("\n")
    .slice(0, 4200);
}


export function formatPendingThreadsContext(items: unknown[]): string {
  if (!Array.isArray(items)) return "";
  const openStatuses = new Set(["forming", "active", "delayed", "blocked", "revived"]);
  return items
    .map((value) => record(value))
    .filter((item) => {
      const owner = text(item.owner, 24);
      const status = text(item.status, 24);
      return (owner === "dominic" || owner === "shared") && openStatuses.has(status);
    })
    .map((item) => {
      const title = text(item.title, 120);
      if (!title) return null;
      const details = record(item.details);
      const summary = text(details.commitment ?? details.summary ?? details.description, 320);
      const threadType = text(item.thread_type, 32) || "other";
      const status = text(item.status, 24) || "forming";
      const relevantAfter = text(item.relevant_after, 40);
      const priority = typeof item.priority === "number" && Number.isFinite(item.priority)
        ? Math.max(0, Math.min(100, Math.round(item.priority)))
        : null;
      const metadata = [
        relevantAfter ? "relevant after: " + relevantAfter : "",
        priority !== null ? "priority: " + priority : "",
      ].filter(Boolean);
      return "[OPEN " + threadType.toUpperCase() + " — " + status.toUpperCase() + '] "' + title + '"' +
        (summary ? " — " + summary : "") +
        (metadata.length ? " (" + metadata.join("; ") + ")" : "");
    })
    .filter((line): line is string => Boolean(line))
    .slice(0, 8)
    .join("\n")
    .slice(0, 2400);
}


function positionSummary(value: unknown): string {
  if (typeof value === "string") return text(value, 220);
  const item = record(value);
  return text(item.summary ?? item.position ?? item.description ?? item.content, 220);
}

export function formatRelationshipThreadsContext(items: unknown[]): string {
  if (!Array.isArray(items)) return "";
  const visibleStatuses = new Set([
    "emerging",
    "active",
    "paused",
    "partially_repaired",
    "accepted_disagreement",
    "lingering_effect",
  ]);
  return items
    .map((value) => record(value))
    .filter((item) => {
      const status = text(item.status, 32);
      return item.is_current !== false && visibleStatuses.has(status);
    })
    .map((item) => {
      const title = text(item.title, 120);
      if (!title) return null;
      const status = text(item.status, 32);
      const threadType = text(item.thread_type, 32) || "other";
      const dominicPosition = positionSummary(item.dominic_position);
      const alloahPosition = positionSummary(item.alloah_position);
      const shared = positionSummary(item.shared_understanding);
      const unresolved = Array.isArray(item.unresolved_points)
        ? item.unresolved_points
            .map((point) => typeof point === "string" ? text(point, 120) : positionSummary(point))
            .filter(Boolean)
            .slice(0, 4)
        : [];
      const details = record(item.details);
      const note = text(details.summary ?? details.note, 180);
      const parts = [
        dominicPosition ? "Dominic's position: " + dominicPosition : "",
        alloahPosition ? "Alloah's position: " + alloahPosition : "",
        shared ? "shared understanding: " + shared : "",
        unresolved.length ? "still open: " + unresolved.join("; ") : "",
        note,
      ].filter(Boolean);
      return "[RELATIONSHIP THREAD — " + status.toUpperCase() + "; " + threadType.toUpperCase() + '] "' + title + '"' +
        (parts.length ? " — " + parts.join("; ") : "");
    })
    .filter((line): line is string => Boolean(line))
    .slice(0, 6)
    .join("\n")
    .slice(0, 2400);
}
