import type { DailyLogEntry, LogKind } from "../types/dailyLog";
import type { VerseProgressRecord } from "../types/memorization";
import type { MadaniDataset, MushafPageData } from "../types/quran";
import { getJuzPages } from "./juzPages";
import { computePageMastery, type PageMastery } from "./pageMastery";
import { parseDateKey, toLocalDateKey } from "./dailyLogRollup";
import { getUngradedNewVerses } from "./practiceLog";

type Progress = Record<string, VerseProgressRecord>;
type DailyLogs = Record<string, DailyLogEntry>;

export function shiftDays(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

/* ---------- Memorised ---------- */

/** Surahs and Juz' where every verse is memorised, graded or not. */
export function countCompleted(
  dataset: MadaniDataset,
  progress: Progress,
  newVerses: Set<string>
): { surahs: number; juz: number } {
  const known = (verseKey: string) =>
    newVerses.has(verseKey) || (progress[verseKey]?.status ?? "unmemorized") !== "unmemorized";
  const surahs = dataset.surahs.filter((s) =>
    Array.from({ length: s.verseCount }, (_, i) => `${s.number}:${i + 1}`).every(known)
  ).length;
  const juz = dataset.juzList.filter((j) =>
    getJuzPages(dataset, j.juzNumber).every((p) => p.verses.every((v) => known(v.verseKey)))
  ).length;
  return { surahs, juz };
}

/* ---------- Activity ---------- */

/** "recited" is for logs made before the app stored what kind of practice it was. */
export type ActivityKind = LogKind | "recited";

export const ACTIVITY_KINDS: { id: ActivityKind; label: string }[] = [
  { id: "reading", label: "Reading" },
  { id: "new", label: "New hifz" },
  { id: "revision", label: "Revision" },
  { id: "recited", label: "Recited" },
];

export interface ActivityDay {
  dateKey: string;
  pages: Record<ActivityKind, number>;
  total: number;
}

/**
 * Pages recited per day, oldest first. Verses count as their share of a page, and
 * a verse both read and revised on one day counts once for each.
 */
export function computeActivity(
  dataset: MadaniDataset,
  logs: DailyLogs,
  lastDateKey: string,
  dayCount: number
): ActivityDay[] {
  return Array.from({ length: dayCount }, (_, i) => {
    const dateKey = shiftDays(lastDateKey, i - dayCount + 1);
    const pages: ActivityDay["pages"] = { reading: 0, new: 0, revision: 0, recited: 0 };
    const entry = logs[dateKey];
    for (const verseKey of entry?.loggedVerseKeys ?? []) {
      const page = dataset.pages[dataset.verseToPage[verseKey] - 1];
      if (!page) continue;
      const kinds = entry.kinds?.[verseKey];
      for (const kind of kinds?.length ? kinds : (["recited"] as const)) {
        pages[kind] += 1 / page.verses.length;
      }
    }
    return { dateKey, pages, total: Object.values(pages).reduce((a, b) => a + b, 0) };
  });
}

/* ---------- Quran map ---------- */

export type PageRecency = "week" | "month" | "older" | "never";

export interface MapPage {
  pageNumber: number;
  /** Shares of the page's verses at each grade, 0–1. */
  solid: number;
  shaky: number;
  weak: number;
  new: number;
  recency: PageRecency;
}

export interface MapJuz {
  juzNumber: number;
  pages: MapPage[];
  mastery: PageMastery;
}

function getRecency(
  page: MushafPageData,
  lastRecited: Map<string, string>,
  weekStart: string,
  monthStart: string
): PageRecency {
  // The day by which at least half the page had been recited
  const dates = page.verses.map((v) => lastRecited.get(v.verseKey) ?? "").sort().reverse();
  const date = dates[Math.ceil(dates.length / 2) - 1];
  if (!date) return "never";
  if (date >= weekStart) return "week";
  return date >= monthStart ? "month" : "older";
}

/** A row per Juz'. A page shared by two is in both rows, each with its own verses. */
export function buildQuranMap(
  dataset: MadaniDataset,
  progress: Progress,
  logs: DailyLogs,
  todayKey: string
): { rows: MapJuz[]; neglectedPages: number } {
  const lastRecited = new Map<string, string>();
  for (const dateKey of Object.keys(logs).sort()) {
    if (dateKey > todayKey) continue;
    for (const verseKey of logs[dateKey].loggedVerseKeys) lastRecited.set(verseKey, dateKey);
  }
  const weekStart = shiftDays(todayKey, -6);
  const monthStart = shiftDays(todayKey, -29);

  const newVerses = getUngradedNewVerses(logs, progress);

  const toMapPage = (page: MushafPageData): MapPage => {
    const mastery = computePageMastery([page], progress, newVerses);
    return {
      pageNumber: page.pageNumber,
      solid: mastery.solidPages,
      shaky: mastery.shakyPages,
      weak: mastery.weakPages,
      new: mastery.newPages,
      recency: getRecency(page, lastRecited, weekStart, monthStart),
    };
  };

  return {
    rows: dataset.juzList.map(({ juzNumber }) => {
      const pages = getJuzPages(dataset, juzNumber);
      return {
        juzNumber,
        mastery: computePageMastery(pages, progress, newVerses),
        pages: pages.map(toMapPage),
      };
    }),
    neglectedPages: countNeglected(dataset.pages.map(toMapPage)),
  };
}

/** Pages at least half memorised but not recited in the last 30 days. */
function countNeglected(pages: MapPage[]): number {
  return pages
    .filter((p) => p.solid + p.shaky + p.weak + p.new >= 0.5 && (p.recency === "older" || p.recency === "never"))
    .length;
}
