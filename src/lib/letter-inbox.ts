export type LetterInboxRecord = {
  kind?: unknown;
  owner?: unknown;
  data?: unknown;
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.replace(/\s+/g, " ").trim() || null;
}

export function isUnreadDominicLetter(letter: LetterInboxRecord): boolean {
  return letter.kind === "letter" &&
    letter.owner === "dominic" &&
    object(letter.data).opened !== true;
}

export function getLetterPresentationLabel(letter: LetterInboxRecord): string {
  if (letter.owner === "alloah") return "From Alloah";
  const presentation = clean(object(letter.data).presentation);
  if (presentation === "napkin_note") return "A note on a napkin · From Dominic";
  if (presentation === "hand_delivered_note") return "Handed to you · From Dominic";
  if (presentation === "left_at_home") return "Left at home · From Dominic";
  return "From Dominic";
}

export function getLetterDeliveryLocation(letter: LetterInboxRecord): string | null {
  return clean(object(letter.data).delivery_location);
}
