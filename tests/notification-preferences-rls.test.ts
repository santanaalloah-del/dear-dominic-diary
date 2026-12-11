import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261211110000_optimize_notification_preferences_rls.sql", import.meta.url),
  "utf8",
);

describe("notification preference RLS query planning", () => {
  test("evaluates auth.uid once per statement without widening user access", () => {
    expect(migration).toContain("using (user_id = (select auth.uid()))");
    expect(migration).toContain("with check (user_id = (select auth.uid()))");
    expect(migration).not.toMatch(/(?:using|with check)\s*\(\s*auth\.uid\(\)\s*=/i);
  });
});
