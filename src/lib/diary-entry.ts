export function isMeaningfulDiaryEntry(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 40;
}

/**
 * Appends a newly written passage to the existing local-day page without
 * replacing earlier writing or duplicating an identical passage.
 */
export function appendDiaryEntry(existingBody: string, newEntry: string): string {
  const previous = existingBody.replace(/\s+$/, "");
  const next = newEntry.replace(/\r\n/g, "\n").trim();

  if (!next) return previous;
  if (!previous) return next;

  const previousPassages = previous
    .split(/\n{2,}/)
    .map((passage) => passage.trim());

  if (previousPassages.includes(next)) {
    return previous;
  }

  return previous + "\n\n" + next;
}
