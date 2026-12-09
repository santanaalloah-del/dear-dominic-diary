import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../src/routes/api.photo-engine.ts", import.meta.url), "utf8");
const photoIdeas = readFileSync(new URL("../src/routes/api.dominic-photo-ideas.ts", import.meta.url), "utf8");
const vercel = readFileSync(new URL("../vercel.json", import.meta.url), "utf8");
const engine = readFileSync(new URL("../src/components/photo-engine-screen.tsx", import.meta.url), "utf8");
const objectVisual = readFileSync(new URL("../src/lib/object-visual.ts", import.meta.url), "utf8");
const objectRoute = readFileSync(new URL("../src/routes/api.object-visual.ts", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");

describe("Dominic-only photo generation retirement", () => {
  test("Photo Engine rejects Dominic and couple generation before auth, providers or billing", () => {
    const guard = api.indexOf('body.request.subject_type !== "me"');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(api.indexOf("verifyUser(request, body.userId)"));
    expect(guard).toBeLessThan(api.indexOf("reserve_ai_budget"));
    expect(api).toContain("Photo generation of Dominic is disabled");
    expect(api).toContain("Alloah-only photos remain available.");
    expect(api).toContain("status");
  });

  test("Photo Engine remains available but only offers Alloah", () => {
    expect(route).toContain("PhotoEngineScreen");
    expect(route).toContain('target: "photo-engine"');
    expect(engine).toContain('{ id: "me", label: "Me", note: "Alloah"');
    expect(engine).not.toContain('{ id: "dominic", label: "Dominic"');
    expect(engine).not.toContain('{ id: "both", label: "Us"');
  });

  test("Dominic's spontaneous photo ideas and their daily cron are disabled", () => {
    expect(photoIdeas).toContain("disabled: true");
    expect(photoIdeas).toContain("status: 410");
    expect(photoIdeas).not.toContain("upsert_spontaneous_photo_state");
    expect(vercel).not.toContain("dominic-photo-ideas");
    expect(vercel).not.toContain('"crons"');
    expect(chat).not.toContain("SpontaneousPhotoOpportunity");
  });

  test("object and keepsake visual generation remains intact", () => {
    expect(objectVisual).toContain("generateObjectVisual");
    expect(objectRoute).toContain("generate");
    expect(objectRoute).toContain("OPENROUTER_API_KEY");
    expect(route).toContain("generateObjectVisual");
  });

  test("Gallery, references and existing chat photo attachments remain available", () => {
    expect(route).toContain('target: "gallery"');
    expect(route).toContain('target: "references"');
    expect(chat).toContain("Choose a photo");
    expect(chat).toContain("cameraInputRef");
  });
});
