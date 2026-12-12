import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Create with ChatGPT photo handoff", () => {
  test("provides current-look and Wardrobe reference downloads", () => {
    const references = read("../src/components/visual-references-screen.tsx");
    const wardrobe = read("../src/components/wardrobe-screen.tsx");
    const chat = read("../src/components/diario-chat.tsx");
    expect(references).toContain("current-look-download");
    expect(references).toContain("Download for ChatGPT");
    expect(wardrobe).toContain("downloadClothingForChatGPT");
    expect(chat).toContain("Download the exact Current Look image");
    expect(chat).toContain("open the clothing item in Wardrobe");
  });

  test("imports ChatGPT-selected images with explicit source and approval metadata", () => {
    const gallery = read("../src/routes/index.tsx");
    const world = read("../src/lib/diario-world.ts");
    expect(gallery).toContain("Import from ChatGPT");
    expect(gallery).toContain("source: pendingUploadSource");
    expect(world).toContain('source?: "device_upload" | "chatgpt"');
    expect(world).toContain("user_approved: true");
    expect(world).toContain("context_version: source === \"chatgpt\"");
    expect(world).toContain("title: null");
  });
});
