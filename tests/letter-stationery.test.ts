import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Letters and stationery experience", () => {
  test("keeps one calm letter drawer instead of sender/unread filters", () => {
    const route = read("../src/routes/index.tsx");
    const start = route.indexOf("function LettersScreen()");
    const end = route.indexOf("function GalleryScreen", start);
    const letters = route.slice(start, end);
    expect(letters).not.toContain("letters-filter");
    expect(letters).not.toContain("From Dominic");
    expect(letters).toContain("const visibleLetters = letters");
  });

  test("supports envelopes, napkin notes and hand-delivered/left-at-home context", () => {
    const route = read("../src/routes/index.tsx");
    const world = read("../src/lib/diario-world.ts");
    expect(route).toContain('value="napkin_note"');
    expect(route).toContain('value="hand_delivered_note"');
    expect(route).toContain('value="left_at_home"');
    expect(route).toContain("deliveryLocation");
    expect(world).toContain("presentation,");
    expect(world).toContain("delivery_location:");
  });

  test("lets the user tuck existing Gallery photos inside a letter without copying the image", () => {
    const route = read("../src/routes/index.tsx");
    const world = read("../src/lib/diario-world.ts");
    expect(route).toContain("Photographs to tuck inside");
    expect(route).toContain("addPhotosToLetter");
    expect(route).toContain("getLetterPhotoIds");
    expect(world).toContain('relation: "contains_photo"');
    expect(route).toContain("letter-enclosed-photos");
  });
});
