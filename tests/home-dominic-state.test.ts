import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const home = readFileSync(new URL("../src/index.tsx", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");

describe("Home keeps its rooms without simulating Dominic's physical location", () => {
  test("the room viewer remains navigable", () => {
    expect(home).toContain("apartment-home-room-nav");
    expect(home).toContain("Floor plan");
    expect(home).toContain("chooseRoom");
    expect(home).toContain("room-view-stage");
  });

  test("no Dominic live room, activity, or presence status is rendered", () => {
    expect(home).not.toContain("getCurrentDominicState");
    expect(home).not.toContain("DOMINIC NOW");
    expect(home).not.toContain("DOMINIC IS HERE");
    expect(home).not.toContain("dominicState");
    expect(route).not.toContain("DOMINIC NOW");
    expect(route).not.toContain("DOMINIC IS HERE");
  });
});
