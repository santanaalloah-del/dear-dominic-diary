import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/lib/spotify.ts", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");

describe("Spotify redirect URI", () => {
  test("exports the canonical production redirect shown in the connection UI", () => {
    expect(source).toContain('export const SPOTIFY_REDIRECT_URI = "https://dear-dominic-diary.vercel.app/";');
    expect(source).toContain("return SPOTIFY_REDIRECT_URI;");
    expect(route).toContain("SPOTIFY_REDIRECT_URI");
  });

  test("keeps OAuth callback dynamic for the current browser origin", () => {
    expect(source).toContain("window.location.origin");
  });
});
