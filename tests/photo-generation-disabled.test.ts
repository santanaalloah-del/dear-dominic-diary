import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../src/routes/api.photo-engine.ts", import.meta.url), "utf8");
const photoIdeas = readFileSync(new URL("../src/routes/api.dominic-photo-ideas.ts", import.meta.url), "utf8");
const objectVisualApi = readFileSync(new URL("../src/routes/api.object-visual.ts", import.meta.url), "utf8");
const objectVisualClient = readFileSync(new URL("../src/lib/object-visual.ts", import.meta.url), "utf8");
const photoWorker = readFileSync(new URL("../supabase/functions/photo-background-worker/index.ts", import.meta.url), "utf8");
const root = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");
const dates = readFileSync(new URL("../src/components/dates-screen.tsx", import.meta.url), "utf8");
const vercel = readFileSync(new URL("../vercel.json", import.meta.url), "utf8");
const chat = readFileSync(new URL("../src/components/diario-chat.tsx", import.meta.url), "utf8");
const wardrobe = readFileSync(new URL("../src/components/wardrobe-screen.tsx", import.meta.url), "utf8");
const appShell = readFileSync(new URL("../src/components/app-shell-continuity.tsx", import.meta.url), "utf8");
const staleAppCopies = [
  readFileSync(new URL("../index.tsx", import.meta.url), "utf8"),
  readFileSync(new URL("../index (1).tsx", import.meta.url), "utf8"),
  readFileSync(new URL("../src/index.tsx", import.meta.url), "utf8"),
];

describe("ChatGPT-based photo workflow", () => {
  test("the Photo Engine screen and navigation are removed", () => {
    expect(root).not.toContain("PhotoEngineScreen");
    expect(root).not.toContain('target: "photo-engine"');
    expect(root).not.toContain('"photo-engine"');
    expect(chat).not.toContain("diario-photo-engine-draft-v1");
    expect(chat).not.toContain("openAlloahPhotoEngine");
  });

  test("no stale app copy or wardrobe text still exposes the retired Photo Engine", () => {
    for (const source of staleAppCopies) {
      expect(source).not.toContain("PhotoEngineScreen");
      expect(source).not.toContain('"photo-engine"');
      expect(source).not.toContain("Photo Engine");
    }
    expect(wardrobe).not.toContain("Photo Engine");
    expect(appShell).not.toContain('"photo-engine"');
    expect(wardrobe).toContain("photo context you prepare for ChatGPT");
  });

  test("Chat offers a general photo context prompt without calling an image provider", () => {
    expect(chat).toContain("copyPhotoContextForChatGPT");
    expect(chat).toContain("Prepare photo for ChatGPT");
    expect(chat).toContain("navigator.clipboard");
    expect(chat).toContain("recentConversation");
    expect(chat).toContain("dominicState");
    expect(chat).toContain("IDENTITY AND VISUAL REFERENCES — IMPORTANT");
    expect(chat).toContain("actual reference image files here");
    expect(chat).toContain("References > Identity");
    expect(chat).toContain("Download face reference button");
    expect(chat).toContain("does not send the photos to ChatGPT");
    expect(chat).toContain("attach both image files");
    expect(chat).toContain("Current-look references are secondary and temporary");
    expect(chat).toContain("check that both identity references are attached");
    expect(chat).toContain("alloahProfile?.bio");
    expect(chat).toContain("sceneCommitments");
    expect(chat).toContain("MY PHOTO REQUEST:");
    expect(chat).toContain("object, a place, a date scene, a keepsake");
    expect(chat).toContain("onPhotoContext={copyPhotoContextForChatGPT}");
    expect(chat).not.toContain('onOpen("photo-engine")');
  });

  test("the retired Photo Engine API cannot dispatch provider work or reserve budget", () => {
    expect(api).toContain("{ status: 410 }");
    expect(api).toContain("Photo Engine has been retired");
    expect(api).not.toContain("reserve_ai_budget");
    expect(api).not.toContain("providerResponse");
  });

  test("the retired photo background worker returns 410 without claiming jobs or spending credits", () => {
    expect(photoWorker).toContain("status = 410");
    expect(photoWorker).toContain("disabled: true");
    expect(photoWorker).toContain("photo_generation_disabled_by_user");
    expect(photoWorker).not.toContain("reserve_ai_budget");
    expect(photoWorker).not.toContain("fetch(");
  });

  test("Dominic's spontaneous photo ideas and daily scheduler remain disabled", () => {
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
    expect(chat).toContain("generateObjectVisual");
  });

  test("Gallery, visual references and real chat photo attachments remain available", () => {
    expect(root).toContain('target: "gallery"');
    expect(root).toContain('target: "references"');
    expect(chat).toContain("Choose a photo");
    expect(chat).toContain("cameraInputRef");
  });
});


describe("ChatGPT identity reference export", () => {
  const references = readFileSync(new URL("../src/components/visual-references-screen.tsx", import.meta.url), "utf8");

  test("identity references can be downloaded by the user without an AI provider", () => {
    expect(references).toContain("downloadIdentityReference");
    expect(references).toContain("Download for ChatGPT");
    expect(references).toContain("Download ${subject === \"alloah\" ? \"Alloah's\" : \"Dominic's\"} face reference");
    expect(references).toContain('reference_strength === "primary"');
    expect(references).toContain("URL.createObjectURL(blob)");
    expect(references).not.toContain("Photo Engine");
  });
});
