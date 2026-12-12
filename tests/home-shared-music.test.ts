import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Home shared music note", () => {
  test("loads the existing song records without creating synthetic music", () => {
    const home = read("../src/components/home-experience-screen.tsx");
    expect(home).toContain("getSongs(session.user.id)");
    expect(home).toContain('songs.find((song) => song.owner === "dominic")');
    expect(home).toContain("latestDominicSong");
  });

  test("shows the actual saved title, artist and optional note", () => {
    const home = read("../src/components/home-experience-screen.tsx");
    expect(home).toContain("{worldSnapshot.latestDominicSong.title}");
    expect(home).toContain("worldSnapshot.latestDominicSong.data?.artist");
    expect(home).toContain("{worldSnapshot.latestDominicSong.body}");
    expect(home).toContain('onOpen("music")');
  });

  test("does not invent a song card when Dominic has not shared one", () => {
    const home = read("../src/components/home-experience-screen.tsx");
    expect(home).toContain("{worldSnapshot.latestDominicSong && (");
  });
});
