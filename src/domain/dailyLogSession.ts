import type { DailyLogEntry } from "../types/dailyLog";
import type { MasteryLevel } from "../types/memorization";

export function upsertDailyLogSessionVerses(
  prevLogs: Record<string, DailyLogEntry>,
  dateKey: string,
  updates: Record<string, MasteryLevel | null>,
  nowIso: string
): Record<string, DailyLogEntry> {
  const existing = prevLogs[dateKey] ?? {
    dateKey,
    loggedVerseKeys: [],
    statusSnapshot: {},
    note: "",
    updatedAt: nowIso,
  };

  const nextSet = new Set(existing.loggedVerseKeys);
  const nextSnap = { ...existing.statusSnapshot };

  for (const [verseKey, status] of Object.entries(updates)) {
    if (status === null) {
      nextSet.delete(verseKey);
      delete nextSnap[verseKey];
    } else {
      nextSet.add(verseKey);
      if (status !== "unmemorized") {
        nextSnap[verseKey] = status;
      }
    }
  }

  return {
    ...prevLogs,
    [dateKey]: {
      ...existing,
      loggedVerseKeys: Array.from(nextSet),
      statusSnapshot: nextSnap,
      updatedAt: nowIso,
    },
  };
}

export function buildScopeDailyLogUpdates(
  verseKeys: string[],
  mode: "log" | "clear"
): Record<string, MasteryLevel | null> {
  const updates: Record<string, MasteryLevel | null> = {};
  for (const key of verseKeys) {
    updates[key] = mode === "clear" ? null : "unmemorized";
  }
  return updates;
}
