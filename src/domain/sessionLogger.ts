import type { DailyLogActivityEntry, DailyLogActivityKind, DailyLogEntry } from "../types/dailyLog";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import type { SurahInfo } from "../types/quran";

export function expandSurahRangeKeys(
  surah: SurahInfo,
  rawStart: number,
  rawEnd: number
): { startVerse: number; endVerse: number; verseKeys: string[] } {
  const maxV = Math.max(1, surah.verseCount);
  const startVerse = Math.min(maxV, Math.max(1, Math.floor(rawStart)));
  const endVerse = Math.min(maxV, Math.max(startVerse, Math.floor(rawEnd)));
  const verseKeys: string[] = [];
  for (let v = startVerse; v <= endVerse; v += 1) {
    verseKeys.push(`${surah.number}:${v}`);
  }
  return { startVerse, endVerse, verseKeys };
}

export function appendSessionActivity(
  prevLogs: Record<string, DailyLogEntry>,
  params: {
    dateKey: string;
    surah: SurahInfo;
    startVerse: number;
    endVerse: number;
    kind: DailyLogActivityKind;
    progressByVerse: Record<string, VerseProgressRecord>;
    nowIso: string;
  }
): Record<string, DailyLogEntry> {
  const { dateKey, surah, kind, progressByVerse, nowIso } = params;
  const { startVerse, endVerse, verseKeys } = expandSurahRangeKeys(
    surah,
    params.startVerse,
    params.endVerse
  );

  const existing = prevLogs[dateKey] ?? {
    dateKey,
    loggedVerseKeys: [],
    statusSnapshot: {},
    activities: [],
    note: "",
    updatedAt: nowIso,
  };

  const nextLoggedSet = new Set(existing.loggedVerseKeys);
  const nextSnapshot = { ...existing.statusSnapshot };

  for (const key of verseKeys) {
    nextLoggedSet.add(key);
    const currentMastery: MasteryLevel = progressByVerse[key]?.status ?? "unmemorized";
    if (!(key in nextSnapshot)) {
      nextSnapshot[key] = currentMastery;
    }
  }

  const entryActivity: DailyLogActivityEntry = {
    id: `${dateKey}:${surah.number}:${startVerse}-${endVerse}:${kind}:${nowIso}`,
    surahNumber: surah.number,
    startVerse,
    endVerse,
    verseKeys,
    kind,
    createdAt: nowIso,
  };

  return {
    ...prevLogs,
    [dateKey]: {
      ...existing,
      loggedVerseKeys: Array.from(nextLoggedSet),
      statusSnapshot: nextSnapshot,
      activities: [entryActivity, ...(existing.activities ?? [])],
      updatedAt: nowIso,
    },
  };
}

export function summarizeActivitiesByKind(
  activities: DailyLogActivityEntry[] | undefined
): Record<DailyLogActivityKind, number> {
  const counts: Record<DailyLogActivityKind, number> = {
    "new-hifz": 0,
    murajaah: 0,
    "tilawah-prep": 0,
  };
  for (const act of activities ?? []) {
    counts[act.kind] += act.verseKeys.length;
  }
  return counts;
}
