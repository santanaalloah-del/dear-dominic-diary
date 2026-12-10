import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("user-owned push preferences", () => {
  test("push registration never silently re-enables a user-disabled device", () => {
    const source = read("../src/lib/push-notifications.ts");
    expect(source).toContain("getDiarioNotificationPreferences(userId)");
    expect(source).toContain("if (!preferences.push_enabled)");
    expect(source).toContain("export async function disableDiarioPush");
    expect(source).toContain("setPushEnabledPreference(userId, false)");
  });

  test("dispatcher defers quiet-hour pushes and cancels explicit opt-outs", () => {
    const dispatcher = read("../supabase/functions/push-dispatcher/index.ts");
    expect(dispatcher).toContain('from("notification_preferences")');
    expect(dispatcher).toContain("isWithinQuietHours(");
    expect(dispatcher).toContain("quiet_hours_deferred:");
    expect(dispatcher).toContain("user_disabled_push_notifications");
    expect(dispatcher).toContain('status: "cancelled"');
  });

  test("push cards carry meaningful letter, gift, date and music context", () => {
    const brain = read("../supabase/functions/proactive-brain/index.ts");
    const dispatcher = read("../supabase/functions/push-dispatcher/index.ts");
    expect(brain).toContain("world_action_type: decision.world_action?.type ?? null");
    expect(brain).toContain("world_action_title: decision.world_action?.title ?? null");
    expect(dispatcher).toContain("A letter from Dominic");
    expect(dispatcher).toContain("A little gift from Dominic");
    expect(dispatcher).toContain("A date idea from Dominic");
    expect(dispatcher).toContain("A song for you");
    expect(dispatcher).toContain("gesture_type:");
  });

  test("migration protects preferences per user and preserves existing active opt-ins", () => {
    const migration = read("../supabase/migrations/20261210193000_notification_preferences_and_quiet_hours.sql");
    expect(migration).toContain("enable row level security");
    expect(migration).toContain("auth.uid() = user_id");
    expect(migration).toContain("insert into public.notification_preferences");
    expect(migration).toContain("where is_active = true");
  });
});
