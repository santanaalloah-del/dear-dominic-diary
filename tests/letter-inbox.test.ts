import { describe, expect, test } from "bun:test";
import {
  getLetterDeliveryLocation,
  getLetterPresentationLabel,
  isUnreadDominicLetter,
} from "../src/lib/letter-inbox";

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
});
