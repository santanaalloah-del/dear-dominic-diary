export function isWithinQuietHours(
  now: Date,
  startTime: string,
  endTime: string,
  timeZone: string,
): boolean {
  const parseClock = (value: string) => {
    const match = /^(\d{2}):(\d{2})/.exec(String(value ?? ""));
    if (!match) return null;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  };

  const start = parseClock(startTime);
  const end = parseClock(endTime);
  if (start === null || end === null || start === end) return false;

  let current: number;
  const readLocalMinutes = (zone: string) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
    const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
    return hour * 60 + minute;
  };

  try {
    current = readLocalMinutes(timeZone);
  } catch {
    current = readLocalMinutes("America/Sao_Paulo");
  }

  return start < end
    ? current >= start && current < end
    : current >= start || current < end;
}
