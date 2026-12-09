import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Date photo memories", () => {
  test("loads only photos explicitly connected to the selected Date", () => {
    const scene = read("../src/components/date-scene-experience.tsx");
    expect(scene).toContain("getConnectedDiaryPhotos({ userId, dateId: date.id })");
    expect(scene).toContain("setDatePhotos(photos)");
  });

  test("renders signed Gallery media URLs inside the Date scene", () => {
    const scene = read("../src/components/date-scene-experience.tsx");
    expect(scene).toContain('aria-label="Photos from this Date"');
    expect(scene).toContain("mediaUrl ? (");
    expect(scene).toContain('<img src={mediaUrl}');
    expect(scene).toContain("loading=\"lazy\"");
    expect(scene).toContain("A moment kept");
  });

  test("the shared diary relation loader hydrates private storage media", () => {
    const connected = read("../src/lib/connected-diary.ts");
    expect(connected).toContain("export async function getConnectedDiaryPhotos");
    expect(connected).toContain('.eq("source_item_id", dateId)');
    expect(connected).toContain('.eq("relation", "has_photo")');
    expect(connected).toContain('item.kind === "photo"');
    expect(connected).toContain("hydrateDiaryItems(items.filter((item) => item.kind === \"photo\"))");
    expect(connected).toContain("getCachedSignedUrl(storage.bucket, storage.path");
  });

  test("loading Date photos is read-only and never creates a generation request", () => {
    const scene = read("../src/components/date-scene-experience.tsx");
    const start = scene.indexOf("getConnectedDiaryRelations({ userId, itemId: date.id })");
    const end = scene.indexOf("async function makeMoment()", start);
    const block = scene.slice(start, end);
    expect(block).not.toContain("createPhotoGenerationRequest");
    expect(block).not.toContain("generatePhotoProviderPreview");
    expect(block).not.toContain("saveGeneratedPhoto");
  });
});
