import { describe, expect, test } from "bun:test";
import {
  getHomeObjectCoordinates,
  getHomeObjectScale,
  isDisplayedHomeObject,
} from "../src/lib/home-object-visibility";

describe("home object visibility", () => {
  test("only displayed objects in the selected room are visible", () => {
    expect(isDisplayedHomeObject({ data: { room: "living", location: "displayed" } }, "living")).toBe(true);
    expect(isDisplayedHomeObject({ data: { room: "living", location: "stored" } }, "living")).toBe(false);
    expect(isDisplayedHomeObject({ data: { room: "bedroom", location: "displayed" } }, "living")).toBe(false);
    expect(isDisplayedHomeObject({ data: { room: "living" } }, "living")).toBe(false);
  });

  test("accepts finite numeric coordinates and clamps them to the scene", () => {
    expect(getHomeObjectCoordinates({ x: 25, y: 75 })).toEqual({ x: 25, y: 75 });
    expect(getHomeObjectCoordinates({ x: -5, y: 120 })).toEqual({ x: 0, y: 100 });
  });

  test("rejects null, missing, string and non-finite coordinates", () => {
    expect(getHomeObjectCoordinates({ x: null, y: 50 })).toBeNull();
    expect(getHomeObjectCoordinates({ x: 50, y: undefined })).toBeNull();
    expect(getHomeObjectCoordinates({ x: "50", y: 50 })).toBeNull();
    expect(getHomeObjectCoordinates({ x: Number.NaN, y: 50 })).toBeNull();
    expect(getHomeObjectCoordinates({ x: 50, y: Number.POSITIVE_INFINITY })).toBeNull();
  });

  test("normalizes invalid or out-of-range object scales", () => {
    expect(getHomeObjectScale({ scale: 1.5 })).toBe(1.5);
    expect(getHomeObjectScale({ scale: 9 })).toBe(2.5);
    expect(getHomeObjectScale({ scale: 0 })).toBe(0.25);
    expect(getHomeObjectScale({ scale: null })).toBe(1);
    expect(getHomeObjectScale({ scale: "1.4" })).toBe(1);
    expect(getHomeObjectScale({ scale: Number.NaN })).toBe(1);
    expect(getHomeObjectScale({ scale: null }, 1.8)).toBe(1.8);
  });
});
