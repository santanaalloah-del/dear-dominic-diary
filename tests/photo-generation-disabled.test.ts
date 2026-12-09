import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../src/routes/api.photo-engine.ts", import.meta.url), "utf8");
const worker = readFileSync(new URL("../supabase/functions/photo-background-worker/index.ts", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");

describe("photo generation retirement", () => {
  test("legacy API is a hard 410 and cannot contact providers or workers", () => {
    expect(api).toContain("disabled: true");
    expect(api).toContain("status: 410");
    expect(api).not.toContain("OPENROUTER_API_KEY");
    expect(api).not.toContain("fetch(");
    expect(api).not.toContain("reserve_ai_budget");
  });

  test("Supabase photo worker cannot claim, generate, save or retry jobs", () => {
    expect(worker).toContain("disabled: true");
    expect(worker).toContain("photo_generation_disabled_by_user");
    expect(worker).not.toContain("photo_generation_requests");
    expect(worker).not.toContain("fetch(");
  });

  test("all remaining image-generation and photo-suggestion endpoints are hard-disabled", () => {
    const objectVisual = readFileSync(new URL("../src/routes/api.object-visual.ts", import.meta.url), "utf8");
    const photoIdeas = readFileSync(new URL("../src/routes/api.dominic-photo-ideas.ts", import.meta.url), "utf8");
    const vercel = readFileSync(new URL("../vercel.json", import.meta.url), "utf8");
    expect(objectVisual).toContain("disabled: true");
    expect(objectVisual).toContain("status: 410");
    expect(objectVisual).not.toContain("OPENROUTER_API_KEY");
    expect(objectVisual).not.toContain("reserve_ai_budget");
    expect(photoIdeas).toContain("disabled: true");
    expect(photoIdeas).toContain("status: 410");
    expect(photoIdeas).not.toContain("supabaseAdmin");
    expect(vercel).not.toContain("/api/dominic-photo-ideas");
  });

  test("Photo Engine is absent from navigation while Gallery and References remain", () => {
    expect(route).not.toContain("PhotoEngineScreen");
    expect(route).not.toContain('target: "photo-engine"');
    expect(route).toContain('target: "gallery"');
    expect(route).toContain('target: "references"');
  });

  test("Chat no longer offers generation or spontaneous photo suggestions", () => {
    expect(chat).not.toContain("SpontaneousPhotoOpportunity");
    expect(chat).not.toContain("Photo · Dominic");
    expect(chat).not.toContain("openPhotoEngine");
    expect(chat).toContain("Choose a photo");
    expect(chat).toContain("cameraInputRef");
  });
});
