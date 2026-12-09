import type {
  PhotoGenerationMode,
  PhotoSourceContext,
  PhotoStyle,
  PhotoSubject,
} from "@/lib/photo-engine";

export const PHOTO_DRAFT_KEY = "diario-photo-engine-draft-v1";

export type PhotoEngineDraft = {
  mode?: PhotoGenerationMode;
  subjectType?: PhotoSubject;
  scene?: string;
  mood?: string;
  photoStyle?: PhotoStyle;
  spontaneousIdeaId?: string;
  conversationSummary?: string;
  sourceContext?: PhotoSourceContext;
  memoryId?: string;
  dateId?: string;
  placeId?: string;
  worldPlaceId?: string;
  worldNeighborhood?: string;
};

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function optionalText(value: unknown, max = 600): string | undefined {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, max)
    : undefined;
}

const modes = new Set<PhotoGenerationMode>([
  "request", "surprise", "chat_context", "chat_photo", "memory",
  "daily_life", "spontaneous", "adjust",
]);
const subjects = new Set<PhotoSubject>(["me", "dominic", "both"]);
const styles = new Set<PhotoStyle>([
  "natural_iphone", "selfie", "mirror", "candid", "flash", "disposable", "memory_like",
]);
const sources = new Set<PhotoSourceContext>([
  "manual", "chat", "memory", "calendar", "timeline", "spontaneous",
]);

export function readPhotoEngineDraft(): PhotoEngineDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = object(JSON.parse(window.localStorage.getItem(PHOTO_DRAFT_KEY) ?? "null"));
    if (!parsed) return null;
    return {
      mode: modes.has(parsed.mode as PhotoGenerationMode) ? parsed.mode as PhotoGenerationMode : undefined,
      subjectType: subjects.has(parsed.subjectType as PhotoSubject) ? parsed.subjectType as PhotoSubject : undefined,
      scene: optionalText(parsed.scene),
      mood: optionalText(parsed.mood, 120),
      photoStyle: styles.has(parsed.photoStyle as PhotoStyle) ? parsed.photoStyle as PhotoStyle : undefined,
      spontaneousIdeaId: optionalText(parsed.spontaneousIdeaId, 128),
      conversationSummary: optionalText(parsed.conversationSummary),
      sourceContext: sources.has(parsed.sourceContext as PhotoSourceContext) ? parsed.sourceContext as PhotoSourceContext : undefined,
      memoryId: optionalText(parsed.memoryId, 128),
      dateId: optionalText(parsed.dateId, 128),
      placeId: optionalText(parsed.placeId, 128),
      worldPlaceId: optionalText(parsed.worldPlaceId, 128),
      worldNeighborhood: optionalText(parsed.worldNeighborhood, 100),
    };
  } catch {
    return null;
  }
}

export function writePhotoEngineDraft(draft: PhotoEngineDraft): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PHOTO_DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearPhotoEngineDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PHOTO_DRAFT_KEY);
  } catch {
    // The composer still works with its default state when storage is unavailable.
  }
}
