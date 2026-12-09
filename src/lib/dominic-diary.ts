import { getDiaryPages, getLocalDateKey, saveDiaryPage, type DiarioItem } from "@/lib/diario-world";

export function appendDiaryPageBody(existingBody: string | null | undefined, nextEntry: string): string {
  const current = existingBody?.trim() ?? "";
  const next = nextEntry.trim();
  if (!next) return current;
  if (!current) return next;
  if (current === next || current.endsWith("\n\n" + next)) return current;
  return current + "\n\n" + next;
}

export async function appendDominicDiaryEntry({
  userId,
  body,
}: {
  userId: string;
  body: string;
}): Promise<DiarioItem> {
  const cleanBody = body.trim();
  if (!cleanBody) throw new Error("A diary entry cannot be empty.");

  const now = new Date();
  const eventAt = now.toISOString();
  const localDate = getLocalDateKey(now);
  const pages = await getDiaryPages(userId, "dominic");
  const todayPage = pages.find((page) => page.data?.local_date === localDate) ?? null;

  const existingCount =
    typeof todayPage?.data?.entry_count === "number" &&
    Number.isFinite(todayPage.data.entry_count)
      ? Math.max(1, Math.floor(todayPage.data.entry_count))
      : todayPage
        ? 1
        : 0;

  const bodyWithEntry = appendDiaryPageBody(todayPage?.body, cleanBody);
  if (bodyWithEntry === (todayPage?.body ?? "").trim() && todayPage) {
    return todayPage;
  }

  return saveDiaryPage({
    id: todayPage?.id,
    userId,
    owner: "dominic",
    body: bodyWithEntry,
    localDate,
    eventAt: todayPage?.event_at ?? eventAt,
    previousData: {
      ...(todayPage?.data ?? {}),
      entry_count: existingCount + 1,
      last_entry_at: eventAt,
      last_entry_source: "chat",
    },
  });
}
