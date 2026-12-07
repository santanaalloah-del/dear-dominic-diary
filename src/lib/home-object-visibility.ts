type HomeObjectData = {
  room?: unknown;
  location?: unknown;
  x?: unknown;
  y?: unknown;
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
