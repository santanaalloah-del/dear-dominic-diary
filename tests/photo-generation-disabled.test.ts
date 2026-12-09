import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const photoApi = read("../src/routes/api.photo-engine.ts");
const objectApi = read("../src/routes/api.object-visual.ts");
const photoIdeasApi = read("../src/routes/api.dominic-photo-ideas.ts");
const photoWorker = read("../supabase/functions/photo-background-worker/index.ts");
const vercel = read("../vercel.json");
const route = read("../src/routes/index.tsx");
const chat = read("../src/components/diario-chat.tsx");
const dates = read("../src/components/dates-screen.tsx");
const visualReferences = read("../src/components/visual-references-screen.tsx");
const objectVisual = read("../src/lib/object-visual.ts");
const shell = read("../src/components/app-shell-continuity.tsx");

describe("all photo generation retirement", () => {
  test("photo generation screens, providers and prompt engines are absent", () => {
    for (const path of [
      "../src/components/photo-engine-screen.tsx",
      "../src/components/photo-quality-feedback.tsx",
      "../src/components/photo-identity-feedback.tsx",
      "../src/components/spontaneous-photo-opportunity.tsx",
      "../src/lib/photo-engine.ts",
      "../src/lib/photo-provider.ts",
      "../src/lib/photo-prompt-context.ts",
      "../src/lib/photo-scene-intent.ts",
      "../src/lib/photo-variation-plan.ts",
      "../src/lib/photo-worker-response.ts",
      "../src/lib/spontaneous-photo.ts",
    ]) {
      expect(existsSync(new URL(path, import.meta.url))).toBe(false);
    }
  });

  test("Photo Engine API is disabled for every subject before auth, provider or billing", () => {
    expect(photoApi).toContain("disabled: true");
    expect(photoApi).toContain("status: 410");
    expect(photoApi).toContain("disabled for everyone");
    expect(photoApi).not.toContain("OPENROUTER_API_KEY");
    expect(photoApi).not.toContain("fetch(");
    expect(photoApi).not.toContain("reserve_ai_budget");
    expect(photoApi).not.toContain("Alloah-only photos remain available");
  });

  test("object and keepsake image generation is disabled", () => {
    expect(objectApi).toContain("disabled: true");
    expect(objectApi).toContain("status: 410");
    expect(objectApi).not.toContain("OPENROUTER_API_KEY");
    expect(objectApi).not.toContain("fetch(");
    expect(objectApi).not.toContain("reserve_ai_budget");
    expect(objectVisual).not.toContain("generateObjectVisual");
    expect(route).not.toContain("generateObjectVisual");
    expect(dates).not.toContain("generateObjectVisual");
  });

  test("Photo Engine UI, navigation and continuity labels are removed", () => {
    expect(route).not.toContain("PhotoEngineScreen");
    expect(route).not.toContain('target: "photo-engine"');
    expect(shell).not.toContain('"photo-engine"');
  });

  test("spontaneous photo ideas and their scheduled endpoint are disabled", () => {
    expect(photoIdeasApi).toContain("disabled: true");
    expect(photoIdeasApi).toContain("status: 410");
    expect(photoIdeasApi).not.toContain("upsert_spontaneous_photo_state");
    expect(vercel).not.toContain("dominic-photo-ideas");
    expect(vercel).not.toContain('"crons"');
    expect(chat).not.toContain("SpontaneousPhotoOpportunity");
    expect(chat).not.toContain("openPhotoEngine");
  });

  test("background photo worker cannot claim, generate, save or retry jobs", () => {
    expect(photoWorker).toContain("disabled: true");
    expect(photoWorker).toContain("photo_generation_disabled_by_user");
    expect(photoWorker).toContain("status = 410");
    expect(photoWorker).not.toContain("photo_generation_requests");
    expect(photoWorker).not.toContain("fetch(");
  });

  test("Gallery, saved object visuals and visual references remain viewable", () => {
    expect(route).toContain('target: "gallery"');
    expect(route).toContain('target: "references"');
    expect(dates).toContain("signedObjectVisualUrl");
    expect(visualReferences).toContain("visual-reference-engine");
    expect(visualReferences).not.toContain("Photo Engine");
    expect(chat).toContain("Choose a photo");
    expect(chat).toContain("cameraInputRef");
  });
});
