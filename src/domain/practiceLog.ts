import { getJuzPages } from "./juzPages";
import type { DailyLogEntry, LogKind } from "../types/dailyLog";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import type { MadaniDataset } from "../types/quran";

export type DailyLogs = Record<string, DailyLogEntry>;

export const LOG_KINDS: { id: LogKind; label: string; short: string }[] = [
  { id: "reading", label: "Reading", short: "Reading" },
  { id: "new", label: "New memorisation", short: "New hifz" },
  { id: "revision", label: "Revision", short: "Revision" },
];

export type LogScope = "verses" | "page" | "surah" | "juz";

export interface LogSelection {
  scope: LogScope;
  surahNumber: number;
  fromVerse: number;
  toVerse: number;
  fromPage: number;
  toPage: number;
  juzNumber: number;
}

function emptyEntry(dateKey: string): DailyLogEntry {
  return { dateKey, loggedVerseKeys: [], statusSnapshot: {}, note: "", updatedAt: "" };
}

/** Records what was recited. Grades are only copied for display, never changed. */
export function addToLog(
  logs: DailyLogs,
  dateKey: string,
  verseKeys: string[],
  kind: LogKind,
  progress: Record<string, VerseProgressRecord>
): DailyLogs {
  const entry = logs[dateKey] ?? emptyEntry(dateKey);
  const statusSnapshot = { ...entry.statusSnapshot };
  const kinds = { ...entry.kinds };
  for (const key of verseKeys) {
    statusSnapshot[key] = progress[key]?.status ?? "unmemorized";
    if (!kinds[key]?.includes(kind)) kinds[key] = [...(kinds[key] ?? []), kind];
  }
  return {
    ...logs,
    [dateKey]: {
      ...entry,
      loggedVerseKeys: [...new Set([...entry.loggedVerseKeys, ...verseKeys])],
      statusSnapshot,
      kinds,
      updatedAt: new Date().toISOString(),
    },
  };
}

/** Removes one kind of practice, or everything for these verses when no kind is given. */
export function removeFromLog(
  logs: DailyLogs,
  dateKey: string,
  verseKeys: string[],
  kind?: LogKind
): DailyLogs {
  const entry = logs[dateKey];
  if (!entry) return logs;
  const statusSnapshot = { ...entry.statusSnapshot };
  const kinds = { ...entry.kinds };
  const removed = new Set<string>();
  for (const key of verseKeys) {
    const left = kind ? (kinds[key] ?? []).filter((k) => k !== kind) : [];
    if (left.length > 0) {
      kinds[key] = left;
    } else {
      delete kinds[key];
      delete statusSnapshot[key];
      removed.add(key);
    }
  }
  return {
    ...logs,
    [dateKey]: {
      ...entry,
      loggedVerseKeys: entry.loggedVerseKeys.filter((key) => !removed.has(key)),
      statusSnapshot,
      kinds,
      updatedAt: new Date().toISOString(),
    },
  };
}

/** Keeps the grade shown on a day's log up to date. Verses that weren't logged stay unlogged. */
export function updateLoggedGrades(
  logs: DailyLogs,
  dateKey: string,
  verseKeys: string[],
  status: MasteryLevel
): DailyLogs {
  const entry = logs[dateKey];
  if (!entry) return logs;
  const logged = new Set(entry.loggedVerseKeys);
  const changed = verseKeys.filter((key) => logged.has(key));
  if (changed.length === 0) return logs;
  const statusSnapshot = { ...entry.statusSnapshot };
  for (const key of changed) statusSnapshot[key] = status;
  return { ...logs, [dateKey]: { ...entry, statusSnapshot } };
}

export function getVersesOfKind(entry: DailyLogEntry | undefined, kind: LogKind): Set<string> {
  return new Set(entry?.loggedVerseKeys.filter((key) => entry.kinds?.[key]?.includes(kind)));
}

/** Pages these verses add up to. Half a page's verses count as half a page. */
export function countPages(dataset: MadaniDataset, verseKeys: Iterable<string>): number {
  let total = 0;
  for (const key of verseKeys) {
    const page = dataset.pages[dataset.verseToPage[key] - 1];
    if (page) total += 1 / page.verses.length;
  }
  return total;
}

/** Verses logged as new hifz on any day that haven't been graded yet. */
export function getUngradedNewVerses(
  logs: DailyLogs,
  progress: Record<string, VerseProgressRecord>
): Set<string> {
  const verses = new Set<string>();
  for (const entry of Object.values(logs)) {
    for (const key of getVersesOfKind(entry, "new")) {
      if ((progress[key]?.status ?? "unmemorized") === "unmemorized") verses.add(key);
    }
  }
  return verses;
}

export function countKinds(
  verseKeys: string[],
  kinds: Record<string, LogKind[]> | undefined
): { label: string; count: number }[] {
  const counts = LOG_KINDS.map(({ id, short }) => ({
    label: short,
    count: verseKeys.filter((key) => kinds?.[key]?.includes(id)).length,
  }));
  counts.push({ label: "Recited", count: verseKeys.filter((key) => !kinds?.[key]?.length).length });
  return counts.filter(({ count }) => count > 0);
}

/** Turns the choices in the log sheet into verses and a readable name. Null when out of range. */
export function resolveSelection(
  dataset: MadaniDataset,
  selection: LogSelection
): { label: string; verseKeys: string[] } | null {
  const surah = dataset.surahs.find((s) => s.number === selection.surahNumber);
  const pageVerses = (from: number, to: number) =>
    dataset.pages
      .filter((p) => p.pageNumber >= from && p.pageNumber <= to)
      .flatMap((p) => p.verses.map((v) => v.verseKey));
  const inRange = (from: number, to: number, max: number) =>
    Number.isInteger(from) && Number.isInteger(to) && from >= 1 && from <= to && to <= max;

  switch (selection.scope) {
    case "surah":
    case "verses": {
      if (!surah) return null;
      const isWhole = selection.scope === "surah";
      const from = isWhole ? 1 : selection.fromVerse;
      const to = isWhole ? surah.verseCount : selection.toVerse;
      if (!inRange(from, to, surah.verseCount)) return null;
      const range = isWhole ? "" : from === to ? ` ${from}` : ` ${from}–${to}`;
      return {
        label: `${surah.nameTransliterated}${range}`,
        verseKeys: Array.from({ length: to - from + 1 }, (_, i) => `${surah.number}:${from + i}`),
      };
    }
    case "page": {
      const { fromPage: from, toPage: to } = selection;
      if (!inRange(from, to, 604)) return null;
      return {
        label: from === to ? `Page ${from}` : `Pages ${from}–${to}`,
        verseKeys: pageVerses(from, to),
      };
    }
    case "juz": {
      const juz = dataset.juzList.find((j) => j.juzNumber === selection.juzNumber);
      return juz
        ? {
            label: `Juz' ${juz.juzNumber}`,
            verseKeys: getJuzPages(dataset, juz.juzNumber).flatMap((p) =>
              p.verses.map((v) => v.verseKey)
            ),
          }
        : null;
    }
  }
}
