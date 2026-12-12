import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  getLetterDeliveryLocation,
  getLetterPresentationLabel,
  isUnreadDominicLetter,
} from "../src/lib/letter-inbox";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("letter inbox delivery state", () => {
  test("only unopened Dominic letters count as unread", () => {
    expect(isUnreadDominicLetter({ kind: "letter", owner: "dominic", data: { opened: false } })).toBe(true);
    expect(isUnreadDominicLetter({ kind: "letter", owner: "dominic", data: { opened: true } })).toBe(false);
    expect(isUnreadDominicLetter({ kind: "letter", owner: "alloah", data: { opened: false } })).toBe(false);
  });

  test("keeps the physical presentation of Dominic's letter", () => {
    expect(getLetterPresentationLabel({ owner: "dominic", data: { presentation: "napkin_note" } })).toBe("A note on a napkin · From Dominic");
    expect(getLetterPresentationLabel({ owner: "dominic", data: { presentation: "left_at_home" } })).toBe("Left at home · From Dominic");
    expect(getLetterPresentationLabel({ owner: "alloah", data: {} })).toBe("From Alloah");
  });

  test("shows a delivery location only when one was actually saved", () => {
    expect(getLetterDeliveryLocation({ data: { delivery_location: "on the kitchen table" } })).toBe("on the kitchen table");
    expect(getLetterDeliveryLocation({ data: {} })).toBeNull();
  });

  test("surfaces unopened letters on Home and in the letter inbox", () => {
    const home = read("../src/components/home-experience-screen.tsx");
    const app = read("../src/routes/index.tsx");
    expect(home).toContain("unreadLetters: letters.filter(isUnreadDominicLetter).length");
    expect(home).toContain("Unopened letters");
    const lettersStart = app.indexOf("function LettersScreen()");
    const lettersEnd = app.indexOf("function GalleryScreen", lettersStart);
    const letters = app.slice(lettersStart, lettersEnd);
    expect(letters).toContain("const visibleLetters = letters");
    expect(letters).not.toContain("letters-filter");
    expect(letters).toContain("getLetterDeliveryLocation(letter)");
  });
});
