import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const screen = read("../src/components/photo-engine-screen.tsx");
const provider = read("../src/lib/photo-provider.ts");
const route = read("../src/routes/api.photo-engine.ts");

describe("Create with ChatGPT Photo Engine handoff", () => {
  test("prepares a prompt package without invoking the paid image budget", () => {
    const start = route.indexOf("if (body.prepareChatGPT === true)");
    const end = route.indexOf("// Protect expensive manual photos", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const block = route.slice(start, end);
    expect(block).toContain("preparedForChatGPT: true");
    expect(block).toContain("noCreditsUsed: true");
    expect(block).toContain("prompt");
    expect(block).not.toContain("budgetRpc");
    expect(block).not.toContain("api/v1/images");
  });

  test("reuses the same Photo Engine context and references for prompt preparation", () => {
    const start = provider.indexOf("export async function preparePhotoPromptForChatGPT");
    const end = provider.indexOf("export async function auditPhotoProviderReferences", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const block = provider.slice(start, end);
    expect(block).toContain("generatePhotoProviderPreview");
    expect(block).toContain("background: false");
    expect(block).toContain("prepareChatGPT: true");
  });

  test("saves the prompt and reference roles before opening ChatGPT", () => {
    const start = screen.indexOf("async function prepareWithChatGPT()");
    const end = screen.indexOf("async function copyPromptAndOpenChatGPT", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const block = screen.slice(start, end);
    expect(block).toContain("preparePhotoPromptForChatGPT");
    expect(block).toContain("prepared.noCreditsUsed");
    expect(block).toContain('provider: "chatgpt_manual"');
    expect(block).toContain("final_prompt: prepared.prompt");
    expect(block).toContain("chatgpt_reference_roles");
    expect(block).toContain('status: "external_ready"');
  });

  test("opens ChatGPT with the prepared prompt copied to clipboard", () => {
    const start = screen.indexOf("async function copyPromptAndOpenChatGPT");
    const end = screen.indexOf("function openChatGPTUpload", start);
    const block = screen.slice(start, end);
    expect(block).toContain("https://chatgpt.com/");
    expect(block).toContain("navigator.clipboard.writeText(prompt)");
  });

  test("imports only supported image files and saves them to Gallery only after user selection", () => {
    const start = screen.indexOf("async function handleChatGPTUploadChange");
    const end = screen.indexOf("async function ", start + 20);
    const block = screen.slice(start, end);
    expect(block).toContain('["image/png", "image/jpeg", "image/webp"]');
    expect(block).toContain("20 * 1024 * 1024");
    expect(block).toContain("saveGeneratedPhoto");
    expect(block).toContain('provider: "chatgpt_manual"');
    expect(block).toContain("setChatGPTSaving(true)");
  });
});
