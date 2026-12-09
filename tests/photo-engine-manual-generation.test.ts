import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const screen = readFileSync(new URL("../src/components/photo-engine-screen.tsx", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/routes/api.photo-engine.ts", import.meta.url), "utf8");

describe("manual Photo Engine preview flow", () => {
  test("generates a synchronous preview instead of dispatching through the disabled worker", () => {
    const start = screen.indexOf("async function generateIntoPreview");
    const end = screen.indexOf("async function checkPhotoConnection", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const block = screen.slice(start, end);
    expect(block).toContain("generatePhotoProviderPreview");
    expect(block).toContain("background: false");
    expect(block).not.toContain("enqueuePhotoProviderJob");
    expect(block).toContain('status: "ready"');
  });

  test("preserves ready and saving previews while the database request remains generating", () => {
    const start = screen.indexOf("async function refresh()");
    const end = screen.indexOf("void refresh();", start);
    const block = screen.slice(start, end);
    expect(block).toContain("existingItem?.preview");
    expect(block).toContain('existingItem.status === "ready"');
    expect(block).toContain('existingItem.status === "saving"');
  });

  test("expires abandoned generating requests only after the active session has left them", () => {
    const start = screen.indexOf("async function refresh()");
    const end = screen.indexOf("void refresh();", start);
    const block = screen.slice(start, end);
    expect(block).toContain("10 * 60 * 1000");
    expect(block).toContain("!activeRequestIds.current.has(request.id)");
    expect(block).toContain('status: "failed"');
  });

  test("generates Daily Life batches sequentially without waiting for a background worker", () => {
    const start = screen.indexOf("async function createPhotos()");
    const end = screen.indexOf("async function regeneratePreview", start);
    const block = screen.slice(start, end);
    expect(block).toContain("await generateIntoPreview");
    expect(block).not.toContain("waitForBatchPhoto");
  });

  test("the free connection check verifies the manual server path without worker or AI calls", () => {
    const start = route.indexOf("if (body.checkConnection === true)");
    const end = route.indexOf("if (!body.request?.id)", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const block = route.slice(start, end);
    expect(block).toContain("/rest/v1/photo_generation_requests");
    expect(block).toContain("OPENROUTER_API_KEY");
    expect(block).not.toContain("/functions/v1/photo-background-worker");
    expect(block).not.toContain("api/v1/images");
    expect(block).toContain("No credits used");
  });
});
