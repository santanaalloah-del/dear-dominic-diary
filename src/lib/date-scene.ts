import { WORLD_PLACES } from "@/lib/fictional-world";

export type DateSceneOption = {
  id: string;
  title: string;
  description: string;
  beat: string;
};

export type DateSceneMoment = {
  id: string;
  optionId: string;
  title: string;
  note: string | null;
  happenedAt: string;
};

export type DateSceneProgress = {
  total: number;
  completed: number;
  remaining: DateSceneOption[];
  isComplete: boolean;
  chapterTitle: string;
  closingLine: string;
};

const GENERIC_ACTIVITIES: DateSceneOption[] = [
  { id: "arrive-together", title: "Take a moment to arrive", description: "Settle into the place and notice the little details around you.", beat: "You both take a breath, let the day fall away, and find your rhythm together." },
  { id: "share-something", title: "Share something", description: "Choose a drink, a snack, or a small thing to enjoy together.", beat: "A small shared ritual makes the moment feel like yours." },
  { id: "wander-a-little", title: "Wander without a plan", description: "Follow whatever catches your attention.", beat: "The plan can wait. The best part is seeing where the two of you end up." },
];

export function getDateSceneOptions(worldPlaceId?: string | null): DateSceneOption[] {
  const place = WORLD_PLACES.find((entry) => entry.id === worldPlaceId);
  if (!place) return GENERIC_ACTIVITIES;
  return place.activities.map((activity, index) => ({
    id: `${place.id}-activity-${index + 1}`,
    title: activity,
    description: index === 0
      ? place.signature
      : `Make a little time for this while you're at ${place.name}.`,
    beat: index === 0
      ? `You make ${activity.toLowerCase()} part of this Date, turning ${place.name} into a place with a story of its own.`
      : `You decide to ${activity.toLowerCase()}. The moment becomes part of your time at ${place.name}.`,
  }));
}

export function readDateSceneMoments(value: unknown): DateSceneMoment[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is DateSceneMoment => {
    if (!entry || typeof entry !== "object") return false;
    const moment = entry as Partial<DateSceneMoment>;
    return typeof moment.id === "string" &&
      typeof moment.optionId === "string" &&
      typeof moment.title === "string" &&
      (moment.note === null || typeof moment.note === "string") &&
      typeof moment.happenedAt === "string" &&
      !Number.isNaN(new Date(moment.happenedAt).getTime());
  });
}


export function buildDateMemoryBody({
  summary,
  place,
  moments,
}: {
  summary?: string | null;
  place?: string | null;
  moments?: unknown;
}): string {
  const sections: string[] = [];
  const cleanSummary = typeof summary === "string" ? summary.trim() : "";
  if (cleanSummary) sections.push(cleanSummary);

  const savedMoments = readDateSceneMoments(moments);
  if (savedMoments.length > 0) {
    sections.push([
      "Moments you kept:",
      ...savedMoments.map((moment) =>
        moment.note ? `- ${moment.title}: ${moment.note}` : `- ${moment.title}`
      ),
    ].join("\\n"));
  }

  const fallbackPlace = typeof place === "string" ? place.trim() : "";
  return (sections.join("\\n\\n") || `A Date at ${fallbackPlace || "somewhere together"}.`).slice(0, 6000);
}

export function getDateSceneProgress(
  worldPlaceId: string | null | undefined,
  moments: DateSceneMoment[],
): DateSceneProgress {
  const options = getDateSceneOptions(worldPlaceId);
  const completedIds = new Set(moments.map((moment) => moment.optionId));
  const remaining = options.filter((option) => !completedIds.has(option.id));
  const completed = options.length - remaining.length;
  const chapterTitle = completed === 0
    ? "The beginning of your time together"
    : completed === 1
      ? "Finding your rhythm"
      : "Little moments becoming memories";
  return {
    total: options.length,
    completed,
    remaining,
    isComplete: remaining.length === 0,
    chapterTitle,
    closingLine: "You made time for all the little things this Date had to offer. The moments you kept are yours to revisit.",
  };
}
