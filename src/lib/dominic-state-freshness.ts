export const DOMINIC_PRESENCE_MAX_AGE_MS = 90 * 60_000;

export function isPresenceFresh(
  lastActivityAt: string | null | undefined,
  now = Date.now(),
  maxAgeMs = DOMINIC_PRESENCE_MAX_AGE_MS,
): boolean {
  if (!lastActivityAt) return false;
  const timestamp = Date.parse(lastActivityAt);
  return Number.isFinite(timestamp) &&
    timestamp <= now + 5 * 60_000 &&
    now - timestamp <= maxAgeMs;
}

export function isDominicStateCurrent(
  state: { nextChangeAt?: string | null } | null | undefined,
  now = Date.now(),
): boolean {
  if (!state?.nextChangeAt) return false;
  const nextChange = Date.parse(state.nextChangeAt);
  return Number.isFinite(nextChange) && nextChange > now;
}

export function normalizeDominicStateTimes(
  startedAt: string | null | undefined,
  nextChangeAt: string | null | undefined,
  now = Date.now(),
): { startedAt: string; nextChangeAt: string } {
  const parsedStart = startedAt ? Date.parse(startedAt) : Number.NaN;
  const safeStart = Number.isFinite(parsedStart) && parsedStart <= now + 5 * 60_000
    ? parsedStart
    : now;
  const parsedNext = nextChangeAt ? Date.parse(nextChangeAt) : Number.NaN;
  const safeNext = Number.isFinite(parsedNext) && parsedNext > safeStart
    ? parsedNext
    : safeStart + 20 * 60_000;

  return {
    startedAt: new Date(safeStart).toISOString(),
    nextChangeAt: new Date(safeNext).toISOString(),
  };
}

export function getDominicLocalHour(date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date));
}
