import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

const config = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8");
const functions = {
  "clever-service": false,
  "dominic-life-loop": false,
  "dominic-photo-autonomy": true,
  "dominic-voice-tts": false,
  "memory": true,
  "openrouter-usage": true,
  "photo-background-worker": false,
  "proactive-brain": false,
  "proactive-scheduler": false,
  "push-dispatcher": false,
  "spotify-auth": true,
  "spotify-refresh": true,
  "spotify-sync": true,
} as const;

describe("deployed Supabase Edge Function source inventory", () => {
  test("tracks every deployed function and its JWT verification mode", () => {
    for (const [slug, verifyJwt] of Object.entries(functions)) {
      const path = new URL(`../supabase/functions/${slug}/index.ts`, import.meta.url);
      expect(existsSync(path)).toBe(true);
      expect(config).toMatch(new RegExp(`\\[functions\\.${slug}\\]\\s*verify_jwt = ${verifyJwt}\\b`));
    }
  });

  test("keeps the photo autonomy and background worker explicitly disabled", () => {
    const autonomy = readFileSync(new URL("../supabase/functions/dominic-photo-autonomy/index.ts", import.meta.url), "utf8");
    const worker = readFileSync(new URL("../supabase/functions/photo-background-worker/index.ts", import.meta.url), "utf8");
    expect(autonomy).toContain("disabled: true");
    expect(autonomy).toContain("Autonomous Dominic features are disabled by the user.");
    expect(worker).toContain("photo_generation_disabled_by_user");
    expect(worker).toContain("disabled: true");
    expect(worker).toContain("status = 410");
  });
});
