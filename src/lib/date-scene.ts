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

const GENERIC_ACTIVITIES = [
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
  return value.filter((entry): entry is DateSceneMoment =>
    Boolean(entry) &&
    typeof entry === "object" &&
    typeof (entry as DateSceneMoment).id === "string" &&
    typeof (entry as DateSceneMoment).title === "string" &&
    typeof (entry as DateSceneMoment).happenedAt === "string"
  );
}
