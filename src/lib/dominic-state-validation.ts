import type { DominicActivity, DominicLocation } from "./dominic-state";

// This list validates persisted state snapshots. It is deliberately separate
// from DOMINIC_ACTIVITIES, which is also used by the legacy activity engine
// to generate/select candidate activities.
const VALID_DOMINIC_ACTIVITIES = [
  "sleeping",
  "waking_up",
  "showering",
  "getting_dressed",
  "making_coffee",
  "cooking",
  "eating",
  "washing_dishes",
  "cleaning",
  "doing_laundry",
  "watching_something",
  "listening_to_music",
  "playing_guitar",
  "writing_music",
  "recording",
  "reading",
  "scrolling",
  "on_the_phone",
  "relaxing",
  "napping",
  "getting_ready",
  "leaving_home",
  "coming_home",
  "walking",
  "getting_food",
  "shopping",
  "at_a_cafe",
  "with_friends",
  "working",
  "at_the_studio",
  "rehearsing",
  "performing",
  "backstage",
  "traveling",
  "driving",
  "idle",
] as const satisfies readonly DominicActivity[];

const VALID_DOMINIC_LOCATIONS = [
  "living",
  "bedroom",
  "kitchen",
  "bathroom",
  "hall",
  "out",
] as const satisfies readonly DominicLocation[];

const activitySet: ReadonlySet<string> = new Set(VALID_DOMINIC_ACTIVITIES);
const locationSet: ReadonlySet<string> = new Set(VALID_DOMINIC_LOCATIONS);

export function isValidDominicActivity(value: unknown): value is DominicActivity {
  return typeof value === "string" && activitySet.has(value);
}

export function isValidDominicLocation(value: unknown): value is DominicLocation {
  return typeof value === "string" && locationSet.has(value);
}
