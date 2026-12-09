export type TimelineDisposition = "lived" | "planned" | "kept";

export type TimelineClassificationItem = {
  kind?: unknown;
  event_at?: unknown;
  planned_for?: unknown;
  created_at?: unknown;
  data?: unknown;
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function timestamp(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return Number.isFinite(Date.parse(value)) ? value : null;
}

/**
 * Classifies persisted objects without turning a saved object or an idea into
 * a lived event. An explicit event timestamp takes precedence over an old plan.
 */
export function getTimelineDisposition(item: TimelineClassificationItem): TimelineDisposition | null {
  const kind = typeof item.kind === "string" ? item.kind : "";
  const data = record(item.data);
  const eventAt = timestamp(item.event_at);
  const plannedFor = timestamp(item.planned_for);

  if (eventAt) return "lived";
  if (kind === "date") {
    if (data.flow_state === "live") return "lived";
    return plannedFor || data.flow_state === "idea" || data.flow_state === "planned"
      ? "planned"
      : null;
  }
  if (plannedFor) return "planned";

  if (kind === "place") {
    if (data.placeStatus === "visited") return "lived";
    return data.placeStatus === "saved" ? "kept" : null;
  }

  if (kind === "keepsake") {
    const hasKeptState = [
      data.location,
      data.keepsakeLocation,
      data.givenBy,
      data.given_by,
      data.origin,
    ].some((value) => typeof value === "string" && value.trim().length > 0);
    return hasKeptState ? "kept" : null;
  }

  const keptKinds = new Set([
    "album",
    "letter",
    "photo",
    "video",
    "song",
    "story_memory",
    "diary",
    "note",
    "clothing",
    "look",
    "home_object",
    "home_change",
  ]);
  return keptKinds.has(kind) ? "kept" : null;
}

export function getTimelineTimestamp(item: TimelineClassificationItem): string | null {
  return timestamp(item.event_at) ?? timestamp(item.planned_for) ?? timestamp(item.created_at);
}
