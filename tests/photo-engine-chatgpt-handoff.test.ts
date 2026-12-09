import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("Photo Engine ChatGPT handoff", () => {
  test("prepares the same prompt before any paid budget reservation", () => {
    const route = read("../src/routes/api.photo-engine.ts");
    const prepareIndex = route.indexOf("if (body.prepareChatGPT === true)");
    const budgetIndex = route.indexOf("// Protect expensive manual photos");
    expect(route).toContain("prepareChatGPT?: boolean");
    expect(route).toContain("body.prepareChatGPT !== true");
    expect(prepareIndex).toBeGreaterThan(0);
    expect(prepareIndex).toBeLessThan(budgetIndex);
    expect(route).toContain("preparedForChatGPT: true");
    expect(route).toContain("noCreditsUsed: true");
    expect(route).toContain("prompt,");
  });

  test("the client sends the ChatGPT-only flag and validates the no-credit response", () => {
    const provider = read("../src/lib/photo-provider.ts");
    expect(provider).toContain("prepareChatGPT,");
    expect(provider).toContain("preparePhotoPromptForChatGPT");
    expect(provider).toContain("prepared.noCreditsUsed === true");
    expect(provider).toContain("Omit<GeneratePreviewInput, \"background\" | \"auditOnly\" | \"prepareChatGPT\">");
  });

  test("the handoff does not enqueue a paid provider job", () => {
    const screen = read("../src/components/photo-engine-screen.tsx");
    const start = screen.indexOf("async function prepareWithChatGPT");
    const end = screen.indexOf("async function copyPromptAndOpenChatGPT", start);
    const prepare = screen.slice(start, end);
    expect(prepare).toContain("preparePhotoPromptForChatGPT");
    expect(prepare).toContain('provider: "chatgpt_manual"');
    expect(prepare).toContain('status: "preparing"');
    expect(prepare).not.toContain("enqueuePhotoProviderJob");
  });

  test("the user chooses what to attach and can return the image to Gallery", () => {
    const screen = read("../src/components/photo-engine-screen.tsx");
    expect(screen).toContain("Create with ChatGPT");
    expect(screen).toContain('window.open("https://chatgpt.com/"');
    expect(screen).toContain("navigator.clipboard.writeText(prompt)");
    expect(screen).toContain("Nothing is sent to ChatGPT automatically.");
    expect(screen).toContain("async function handleChatGPTUploadChange");
    expect(screen).toContain("saveGeneratedPhoto({");
    expect(screen).toContain('external_provider: "chatgpt_manual"');
    expect(screen).toContain("Reference images to attach");
  });
});
