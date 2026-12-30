import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Gallery camera-roll interactions", () => {
  test("supports selection from the grid and keeps selection while swiping in the viewer", () => {
    const route = read("../src/routes/index.tsx");
    const pinch = read("../src/components/gallery-pinch-image.tsx");
    expect(route).toContain("selectedPhotoIds");
    expect(route).toContain("togglePhotoSelection");
    expect(route).toContain("gallery-viewer-select");
    expect(route).toContain("navigatePhoto");
    expect(pinch).toContain('onSwipe?: (direction: "next" | "previous") => void');
    expect(pinch).toContain('onSwipe?.(deltaX < 0 ? "next" : "previous")');
  });

  test("adds selected photos to an existing or newly created album", () => {
    const route = read("../src/routes/index.tsx");
    expect(route).toContain("addSelectedPhotosToAlbum");
    expect(route).toContain("createAlbumFromSelectedPhotos");
    expect(route).toContain("Add selected photos");
    expect(route).toContain("Create album with selected");
  });

  test("requires confirmation and archives photos without deleting originals or links", () => {
    const route = read("../src/routes/index.tsx");
    const world = read("../src/lib/diario-world.ts");
    expect(route).toContain("confirmDeletePhotos");
    expect(route).toContain("Remove photos");
    const start = world.indexOf("export async function archiveGalleryPhoto");
    const end = world.indexOf("export async function archiveGalleryAlbum", start);
    const archive = world.slice(start, end);
    expect(archive).toContain('status: "archived"');
    expect(archive).not.toContain(".storage.remove");
    expect(archive).not.toContain('.from("diario_links")');
  });

  test("deleting an album removes organization links only and keeps original photo records", () => {
    const route = read("../src/routes/index.tsx");
    const world = read("../src/lib/diario-world.ts");
    const start = world.indexOf("export async function archiveGalleryAlbum");
    const end = world.indexOf("type CreateMemoryInput", start);
    const archive = world.slice(start, end);
    expect(route).toContain("confirmDeleteAlbum");
    expect(archive).toContain('.from("diario_links")');
    expect(archive).toContain('relation", "contains"');
    expect(archive).toContain('kind", "album"');
    expect(archive).toContain('status: "archived"');
    expect(archive).not.toContain('.from("storage")');
  });
});
