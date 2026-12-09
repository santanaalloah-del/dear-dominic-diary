import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../src/routes/api.photo-engine.ts", import.meta.url), "utf8");
const photoIdeas = readFileSync(new URL("../src/routes/api.dominic-photo-ideas.ts", import.meta.url), "utf8");
const objectVisualApi = readFileSync(new URL("../src/routes/api.object-visual.ts", import.meta.url), "utf8");
const objectVisualClient = readFileSync(new URL("../src/lib/object-visual.ts", import.meta.url), "utf8");
const root = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");
const dates = readFileSync(new URL("../src/components/dates-screen.tsx", import.meta.url), "utf8");
const vercel = readFileSync(new URL("../vercel.json", import.meta.url), "utf8");
const worker = readFileSync(new URL("../supabase/functions/photo-background-worker/index.ts", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");

describe("all automatic photo/image generation is retired", () => {
  test("legacy Photo Engine API is a hard 410 with no provider, auth or budget path", () => {
    expect(api).toContain("disabled: true");
    expect(api).toContain("status: 410");
    expect(api).not.toContain("OPENROUTER_API_KEY");
    expect(api).not.toContain("fetch(");
    expect(api).not.toContain("reserve_ai_budget");
  });

  test("spontaneous photo ideas and their scheduled endpoint are disabled", () => {
    expect(photoIdeas).toContain("disabled: true");
    expect(photoIdeas).toContain("status: 410");
    expect(photoIdeas).not.toContain("upsert_spontaneous_photo_state");
    expect(vercel).not.toContain("dominic-photo-ideas");
    expect(vercel).not.toContain("\"crons\"");
  });

  test("automatic Keepsake and Date object images are retired but saved visuals remain viewable", () => {
    expect(objectVisualApi).toContain("disabled: true");
    expect(objectVisualApi).toContain("status: 410");
    expect(objectVisualApi).not.toContain("openrouter.ai/api/v1/images");
    expect(objectVisualClient).toContain("signedObjectVisualUrl");
    expect(objectVisualClient).not.toContain("generateObjectVisual");
    expect(root).not.toContain("generateObjectVisual");
    expect(dates).not.toContain("generateObjectVisual");
    expect(dates).toContain("signedObjectVisualUrl");
  });

  test("Supabase photo worker cannot claim, generate, save or retry jobs", () => {
    expect(worker).toContain("disabled: true");
    expect(worker).toContain("photo_generation_disabled_by_user");
    expect(worker).not.toContain("photo_generation_requests");
    expect(worker).not.toContain("fetch(");
  });

  test("Photo Engine is absent from navigation while Gallery and References remain", () => {
    expect(root).not.toContain("PhotoEngineScreen");
    expect(root).not.toContain('target: "photo-engine"');
    expect(root).toContain('target: "gallery"');
    expect(root).toContain('target: "references"');
  });

  test("Chat no longer offers photo generation or spontaneous photo suggestions", () => {
    expect(chat).not.toContain("SpontaneousPhotoOpportunity");
    expect(chat).not.toContain("Photo · Me");
    expect(chat).not.toContain("openAlloahPhotoEngine");
    expect(chat).toContain("Choose a photo");
    expect(chat).toContain("cameraInputRef");
  });
});
