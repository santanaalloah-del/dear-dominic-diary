import { describe, expect, test } from "bun:test";
import {
  findVerifiedTrack,
  musicIntent,
  normalized,
  verifyMusic,
} from "../supabase/functions/_shared/music-autonomy.ts";

describe("meaningful music initiative validation", () => {
  test("normalizes accents and whitespace for exact catalog matching", () => {
    expect(normalized("  Beyoncé   feat. Jay-Z ")).toBe("beyonce feat. jay-z");
  });

  test("requires a personal reason and clamps the affinity score", () => {
    const intent = musicIntent({
      artist: "Beyoncé",
      track: "Halo",
      reason: "The chorus feels warm and sincere.",
      share_reason: "It reminded him of the way she makes a room feel lighter.",
      reaction: "He likes how open the song feels.",
      affinity: 140,
    });
    expect(intent).toMatchObject({
      artist: "Beyoncé",
      track: "Halo",
      shareReason: "It reminded him of the way she makes a room feel lighter.",
      affinity: 100,
    });
    expect(musicIntent({ artist: "Beyoncé", track: "Halo", reason: "A song." })).toBeNull();
  });

  test("accepts the camelCase form persisted in message recovery metadata", () => {
    expect(musicIntent({
      artist: "Beyoncé",
      track: "Halo",
      reason: "A warm song.",
      shareReason: "It reminded him of her.",
      affinity: 72,
    })).toMatchObject({ shareReason: "It reminded him of her.", affinity: 72 });
  });

  test("matches exact artist and track, not a similar title", () => {
    const intent = { artist: "Beyoncé", track: "Halo" };
    const exact = findVerifiedTrack(intent, [{
      kind: "song",
      trackName: "Halo",
      artistName: "Beyonce",
      trackViewUrl: "https://music.apple.com/br/song/halo/123",
      artworkUrl100: "https://is1-ssl.mzstatic.com/image.jpg",
      trackId: 123,
    }]);
    expect(exact?.trackName).toBe("Halo");
    expect(exact?.spotifyUrl).toContain("open.spotify.com/search/");
    expect(findVerifiedTrack(intent, [{
      kind: "song",
      trackName: "Halo (Live)",
      artistName: "Beyonce",
      trackViewUrl: "https://music.apple.com/br/song/halo-live/456",
    }])).toBeNull();
  });

  test("verifies through the Brazil catalog and returns only a catalog-backed song", async () => {
    const originalFetch = globalThis.fetch;
    let requestedUrl = "";
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify({
        results: [{
          kind: "song",
          trackName: "Halo",
          artistName: "Beyonce",
          collectionName: "I Am... Sasha Fierce",
          trackViewUrl: "https://music.apple.com/br/song/halo/123",
          artworkUrl100: "https://is1-ssl.mzstatic.com/image.jpg",
          trackTimeMillis: 261000,
          trackId: 123,
        }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    try {
      const intent = musicIntent({
        artist: "Beyoncé",
        track: "Halo",
        reason: "A warm song.",
        share_reason: "It made him think of her.",
      });
      expect(intent).not.toBeNull();
      const verified = await verifyMusic(intent!);
      expect(requestedUrl).toContain("country=BR");
      expect(verified).toMatchObject({
        trackName: "Halo",
        artistName: "Beyonce",
        albumName: "I Am... Sasha Fierce",
        catalogUrl: "https://music.apple.com/br/song/halo/123",
        durationMs: 261000,
        catalogTrackId: "123",
      });
      expect(verified?.spotifyUrl).toBe("https://open.spotify.com/search/Beyonce%20Halo");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("returns null when the catalog cannot verify the exact song", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({ results: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;
    try {
      const intent = musicIntent({
        artist: "Unknown Artist",
        track: "Imaginary Track",
        reason: "A song.",
        share_reason: "A personal reason.",
      });
      expect(await verifyMusic(intent!)).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
