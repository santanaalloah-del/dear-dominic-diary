export type TimelineDisposition = "lived" | "planned" | "kept";

export type TimelineRecord = {
  kind?: unknown;
  event_at?: string | null;
  planned_for?: string | null;
  created_at?: string | null;
  data?: unknown;
};

function safeData(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

/**
 * Classifies the truth of a Timeline record without inferring a visit or
 * lived event from the time an object happened to be saved.
 */
export function getTimelineDisposition(
  item: TimelineRecord,
): TimelineDisposition | null {
  if (typeof item.event_at === "string" && item.event_at.trim()) {
    return "lived";
  }

  if (typeof item.planned_for === "string" && item.planned_for.trim()) {
    return "planned";
  }

  const data = safeData(item.data);

  if (item.kind === "place" && data.placeStatus === "saved") {
    return "kept";
  }

  if (item.kind === "album") {
    return "kept";
  }

  return null;
}

export function getTimelineTimestamp(item: TimelineRecord): string | null {
  return item.event_at ?? item.planned_for ?? item.created_at ?? null;
}


/**
 * Agent-action chat cards are receipts linking to the real Diary object.
 * The object belongs on the Timeline; its receipt remains in Chat.
 */
export function isTimelineActionReceipt(item: TimelineRecord): boolean {
  if (item.kind !== "chat_media") return false;
  const data = safeData(item.data);
  return data.media_type === "agent_action" &&
    typeof data.target_item_id === "string" &&
    data.target_item_id.trim().length > 0;
}
