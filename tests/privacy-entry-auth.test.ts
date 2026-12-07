import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const entry = readFileSync(
  new URL("../src/components/private-diario.tsx", import.meta.url),
  "utf8",
);
const settings = readFileSync(
  new URL("../src/routes/index.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/styles.css", import.meta.url),
  "utf8",
);

describe("privacy entry and real device authentication", () => {
  test("removes the decorative app-switcher cover and misleading toggle", () => {
    expect(entry).not.toContain("PrivacyCover");
    expect(entry).not.toContain("privacy-cover");
    expect(settings).not.toContain("Hide app preview");
    expect(styles).not.toContain(".privacy-cover");
  });

  test("keeps account authentication and optional Face ID/passkey lock", () => {
    expect(entry).toContain("supabase.auth.getSession()");
    expect(entry).toContain("supabase.auth.onAuthStateChange");
    expect(entry).toContain("verifyDeviceUnlock");
    expect(entry).toContain("deviceLocked && biometricEnabled");
    expect(entry).toContain("Use account password");
  });

  test("does not weaken sign-out or password recovery flows", () => {
    expect(entry).toContain("supabase.auth.signOut()");
    expect(entry).toContain("PasswordRecovery");
    expect(entry).toContain("supabase.auth.updateUser({ password })");
  });
});
