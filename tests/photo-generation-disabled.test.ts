import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../src/routes/api.photo-engine.ts", import.meta.url), "utf8");
const photoIdeas = readFileSync(new URL("../src/routes/api.dominic-photo-ideas.ts", import.meta.url), "utf8");
const engine = readFileSync(new URL("../src/components/photo-engine-screen.tsx", import.meta.url), "utf8");
const objectVisualApi = readFileSync(new URL("../src/routes/api.object-visual.ts", import.meta.url), "utf8");
const objectVisualClient = readFileSync(new URL("../src/lib/object-visual.ts", import.meta.url), "utf8");
const root = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");
const dates = readFileSync(new URL("../src/components/dates-screen.tsx", import.meta.url), "utf8");
const vercel = readFileSync(new URL("../vercel.json", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");

describe("Dominic-only photo generation retirement", () => {
  test("Photo Engine blocks Dominic and couple generation before auth or billing", () => {
    const guard = api.indexOf('body.request.subject_type !== "me"');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(api.indexOf("verifyUser(request, body.userId)"));
    expect(guard).toBeLessThan(api.indexOf('reserve_ai_budget'));
    expect(api).toContain("Photo generation of Dominic is disabled");
    expect(api).toContain("Alloah-only photos remain available.");
    expect(api).toContain("explicitlyIncludesDominic");
    expect(api).toContain("DOMINIC EXCLUSION");
  });

  test("Photo Engine remains in the app and only offers Alloah", () => {
    expect(root).toContain("PhotoEngineScreen");
    expect(root).toContain('target: "photo-engine"');
    expect(engine).toContain('{ id: "me", label: "Me", note: "Alloah"');
    expect(engine).not.toContain('{ id: "dominic", label: "Dominic"');
    expect(engine).not.toContain('{ id: "both", label: "Us"');
  });

  test("Dominic's spontaneous photo ideas and daily scheduler are disabled", () => {
    expect(photoIdeas).toContain("disabled: true");
    expect(photoIdeas).toContain("status: 410");
    expect(photoIdeas).not.toContain("upsert_spontaneous_photo_state");
    expect(vercel).not.toContain("dominic-photo-ideas");
    expect(vercel).not.toContain('"crons"');
    expect(chat).not.toContain("SpontaneousPhotoOpportunity");
  });

  test("automatic object visuals for Dates and Keepsakes remain enabled", () => {
    expect(objectVisualApi).toContain("IMAGE_MODEL");
    expect(objectVisualClient).toContain("generateObjectVisual");
    expect(dates).toContain("generateObjectVisual");
    expect(root).toContain("generateObjectVisual");
  });

  test("Gallery, references and real chat photo attachments remain available", () => {
    expect(root).toContain('target: "gallery"');
    expect(root).toContain('target: "references"');
    expect(chat).toContain("Choose a photo");
    expect(chat).toContain("cameraInputRef");
  });
});
