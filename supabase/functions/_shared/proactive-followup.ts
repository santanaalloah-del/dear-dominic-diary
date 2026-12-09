export type ProactiveFollowupCandidate = {
  message: string;
  delayMinutes: number;
  reason: string;
};

export function extractProactiveFollowup(reply: string): {
  cleanReply: string;
  candidate: ProactiveFollowupCandidate | null;
} {
  const pattern = /<PROACTIVE_FOLLOWUP>([\s\S]*?)<\/PROACTIVE_FOLLOWUP>/gi;
  const matches = [...reply.matchAll(pattern)];
  if (!matches.length) return { cleanReply: reply.trim(), candidate: null };

  // Remove every private marker, but accept at most the first candidate.
  const cleanReply = reply.replace(pattern, "").trim();
  try {
    const parsed = JSON.parse(matches[0][1]) as Record<string, unknown>;
    const message = typeof parsed.message === "string" ? parsed.message.trim() : "";
    const reason = typeof parsed.reason === "string" ? parsed.reason.trim() : "";
    const delay = typeof parsed.delay_minutes === "number" ? parsed.delay_minutes : 240;

    if (!message || message.length > 220 || !reason || reason.length > 180) {
      return { cleanReply, candidate: null };
    }

    return {
      cleanReply,
      candidate: {
        message,
        reason,
        delayMinutes: Math.max(60, Math.min(1440, Math.round(delay))),
      },
    };
  } catch {
    return { cleanReply, candidate: null };
  }
}

/** Returns the next allowed local time when a candidate falls in quiet hours. */
export function nextProactiveDeliveryTime(now: Date): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);

  if (hour >= 8 && hour < 22) return now;

  const minutesUntilEight = hour >= 22
    ? (24 - hour) * 60 - minute + 8 * 60
    : (8 - hour) * 60 - minute;

  return new Date(now.getTime() + Math.max(1, minutesUntilEight) * 60_000);
}
