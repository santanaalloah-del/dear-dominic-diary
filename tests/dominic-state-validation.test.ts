import { describe, expect, test } from "bun:test";
import {
  isValidDominicActivity,
  isValidDominicLocation,
} from "../src/lib/dominic-state-validation";

describe("persisted Dominic state validation", () => {
  test("accepts every activity in the shared Dominic activity type", () => {
    const activities = [
      "sleeping", "waking_up", "showering", "getting_dressed",
      "making_coffee", "cooking", "eating", "washing_dishes",
      "cleaning", "doing_laundry", "watching_something",
      "listening_to_music", "playing_guitar", "writing_music",
      "recording", "reading", "scrolling", "on_the_phone",
      "relaxing", "napping", "getting_ready", "leaving_home",
      "coming_home", "walking", "getting_food", "shopping",
      "at_a_cafe", "with_friends", "working", "at_the_studio",
      "rehearsing", "performing", "backstage", "traveling",
      "driving", "idle",
    ];
    for (const activity of activities) {
      expect(isValidDominicActivity(activity)).toBe(true);
    }
  });

  test("rejects unknown or malformed activity values", () => {
    expect(isValidDominicActivity("invented_activity")).toBe(false);
    expect(isValidDominicActivity(null)).toBe(false);
    expect(isValidDominicActivity({ activity: "sleeping" })).toBe(false);
  });

  test("accepts only known apartment and out locations", () => {
    for (const location of ["living", "bedroom", "kitchen", "bathroom", "hall", "out"]) {
      expect(isValidDominicLocation(location)).toBe(true);
    }
    expect(isValidDominicLocation("studio")).toBe(false);
    expect(isValidDominicLocation(null)).toBe(false);
  });
});
