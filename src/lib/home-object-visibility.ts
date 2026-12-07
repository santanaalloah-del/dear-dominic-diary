type HomeObjectData = {
  room?: unknown;
  location?: unknown;
  x?: unknown;
  y?: unknown;
  scale?: unknown;
};

type HomeObjectLike = {
  data?: HomeObjectData | null;
};

export function isDisplayedHomeObject(
  item: HomeObjectLike,
  room: string,
): boolean {
  return item.data?.room === room && item.data?.location === "displayed";
}

export function getHomeObjectCoordinates(
  data: HomeObjectData | null | undefined,
): { x: number; y: number } | null {
  const x = data?.x;
  const y = data?.y;

  // JSON null/empty values must not become a false coordinate at (0, 0).
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return null;
  }

  return {
    x: Math.min(100, Math.max(0, x)),
    y: Math.min(100, Math.max(0, y)),
  };
}

export function getHomeObjectScale(
  data: HomeObjectData | null | undefined,
  fallback = 1,
): number {
  const value = data?.scale;
  const scale = typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback;
  const safeFallback = Number.isFinite(safeFallbackValue(fallback)) ? safeFallbackValue(fallback) : 1;
  const resolved = Number.isFinite(scale) ? scale : safeFallback;
  return Math.min(2.5, Math.max(0.25, resolved));
}

function safeFallbackValue(value: number): number {
  return typeof value === "number" ? value : 1;
}
