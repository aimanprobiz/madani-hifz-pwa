import type { VerseProgressRecord } from "../types/memorization";
import type { HifzTarget } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import { VERSE_LINES } from "../data/verseLines";
import { parseDateKey, toLocalDateKey } from "./dailyLogRollup";

type Progress = Record<string, VerseProgressRecord>;

export const DEFAULT_CHECK_DAYS = 3;
export const MAX_CHECK_DAYS = 90;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function addDays(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((parseDateKey(toKey).getTime() - parseDateKey(fromKey).getTime()) / 86_400_000);
}

export function parseHifzTarget(value: unknown): HifzTarget | null {
  if (typeof value !== "object" || value === null) return null;
  const { surahNumber, fromVerse, toVerse, setOn, checkAfterDays, checkOn, ...saved } =
    value as Partial<HifzTarget>;
  const isWhole = (n: unknown, min: number, max: number): n is number =>
    typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
  if (!isWhole(surahNumber, 1, 114)) return null;
  const verseCount = VERSE_LINES[surahNumber - 1].length / 2;
  if (!isWhole(fromVerse, 1, verseCount) || !isWhole(toVerse, fromVerse, verseCount)) return null;
  if (typeof setOn !== "string" || !DATE_KEY.test(setOn)) return null;
  const pageNumber = isWhole(saved.pageNumber, 1, 604) ? saved.pageNumber : null;
  return {
    surahNumber,
    fromVerse,
    toVerse,
    pageNumber,
    // Targets saved before page ranges existed are a single page
    lastPage:
      pageNumber && isWhole(saved.lastPage, pageNumber, 604) ? saved.lastPage : pageNumber,
    setOn,
    checkAfterDays: isWhole(checkAfterDays, 0, MAX_CHECK_DAYS) ? checkAfterDays : 0,
    checkOn: typeof checkOn === "string" && DATE_KEY.test(checkOn) ? checkOn : null,
  };
}

export type HifzRange = Pick<
  HifzTarget,
  "surahNumber" | "fromVerse" | "toVerse" | "pageNumber" | "lastPage"
>;

export type TargetScope = "verses" | "page" | "surah";

export function getPageRange(
  dataset: MadaniDataset,
  pageNumber: number,
  lastPage: number
): HifzRange {
  const { verses } = dataset.pages[pageNumber - 1];
  const { surahNumber } = verses[0];
  const inSurah = verses.filter((v) => v.surahNumber === surahNumber);
  return {
    surahNumber,
    fromVerse: inSurah[0].verseNumber,
    toVerse: inSurah[inSurah.length - 1].verseNumber,
    pageNumber,
    lastPage,
  };
}

export function getSurahRange(dataset: MadaniDataset, surahNumber: number): HifzRange {
  const { verseCount } = dataset.surahs[surahNumber - 1];
  return { surahNumber, fromVerse: 1, toVerse: verseCount, pageNumber: null, lastPage: null };
}

export function getTargetScope(dataset: MadaniDataset, range: HifzRange): TargetScope {
  if (range.pageNumber) return "page";
  const { verseCount } = dataset.surahs[range.surahNumber - 1];
  return range.fromVerse === 1 && range.toVerse === verseCount ? "surah" : "verses";
}

export function getRangeVerses(
  dataset: MadaniDataset,
  { surahNumber, fromVerse, toVerse, pageNumber, lastPage }: HifzRange
): string[] {
  if (pageNumber) {
    return dataset.pages
      .slice(pageNumber - 1, lastPage ?? pageNumber)
      .flatMap((page) => page.verses.map((v) => v.verseKey));
  }
  return Array.from({ length: toVerse - fromVerse + 1 }, (_, i) => `${surahNumber}:${fromVerse + i}`);
}

/** How the person chose it: "Page 562", "Pages 562–564", "Surah Al-Mulk" or "Al-Mulk 1–10". */
export function describeTarget(dataset: MadaniDataset, range: HifzRange): string {
  const scope = getTargetScope(dataset, range);
  if (scope === "page") {
    return range.lastPage === range.pageNumber
      ? `Page ${range.pageNumber}`
      : `Pages ${range.pageNumber}–${range.lastPage}`;
  }
  if (scope === "surah") return `Surah ${dataset.surahs[range.surahNumber - 1].nameTransliterated}`;
  return describeRange(dataset, range);
}

export function describeRange(
  dataset: MadaniDataset,
  { surahNumber, fromVerse, toVerse }: Omit<HifzRange, "pageNumber" | "lastPage">
): string {
  const name = dataset.surahs[surahNumber - 1].nameTransliterated;
  return `${name} ${fromVerse}${toVerse > fromVerse ? `–${toVerse}` : ""}`;
}

/** Verses still to memorise: neither logged as new hifz nor graded. */
export function getRemainingVerses(
  dataset: MadaniDataset,
  range: HifzRange,
  progress: Progress,
  newVerses: Set<string>
): string[] {
  return getRangeVerses(dataset, range).filter(
    (key) => !newVerses.has(key) && (progress[key]?.status ?? "unmemorized") === "unmemorized"
  );
}

/** A new target counts from today. Saving the same verses again keeps the day they were set. */
export function setHifzTarget(
  range: HifzRange,
  checkAfterDays: number,
  todayKey: string,
  current: HifzTarget | null
): HifzTarget {
  const isSame =
    current?.surahNumber === range.surahNumber &&
    current.pageNumber === range.pageNumber &&
    current.lastPage === range.lastPage &&
    current.fromVerse === range.fromVerse &&
    current.toVerse === range.toVerse;
  if (isSame && current.checkAfterDays === checkAfterDays) return current;
  return {
    ...range,
    setOn: isSame ? current.setOn : todayKey,
    checkAfterDays,
    checkOn: checkAfterDays > 0 ? addDays(todayKey, checkAfterDays) : null,
  };
}

/** Not memorised yet: ask again after the same number of days. */
export function askAgainLater(target: HifzTarget, todayKey: string): HifzTarget {
  return {
    ...target,
    checkOn: target.checkAfterDays > 0 ? addDays(todayKey, target.checkAfterDays) : null,
  };
}

/** What to offer next: the verses after the last target, or after the latest new hifz. */
export function suggestNextRange(
  dataset: MadaniDataset,
  last: HifzRange | null,
  progress: Progress,
  newVerses: Set<string>
): HifzRange {
  const length = last ? last.toVerse - last.fromVerse + 1 : 5;
  const startAt = (surahNumber: number, fromVerse: number): HifzRange => ({
    surahNumber,
    fromVerse,
    pageNumber: null,
    lastPage: null,
    toVerse: Math.min(dataset.surahs[surahNumber - 1].verseCount, fromVerse + length - 1),
  });
  const scope = last && getTargetScope(dataset, last);
  if (last?.pageNumber) {
    const lastPage = last.lastPage ?? last.pageNumber;
    const first = (lastPage % 604) + 1;
    return getPageRange(dataset, first, Math.min(604, first + lastPage - last.pageNumber));
  }
  if (last && scope === "surah") return getSurahRange(dataset, (last.surahNumber % 114) + 1);
  if (last) {
    return last.toVerse < dataset.surahs[last.surahNumber - 1].verseCount
      ? startAt(last.surahNumber, last.toVerse + 1)
      : startAt((last.surahNumber % 114) + 1, 1);
  }
  // First target: carry on in a surah that was started but not finished
  for (const { number, verseCount } of dataset.surahs) {
    const whole = getSurahRange(dataset, number);
    const remaining = getRemainingVerses(dataset, whole, progress, newVerses);
    if (remaining.length > 0 && remaining.length < verseCount) {
      return startAt(number, Number(remaining[0].split(":")[1]));
    }
  }
  return startAt(1, 1);
}
