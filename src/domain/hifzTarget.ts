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
  const { surahNumber, fromVerse, toVerse, setOn, checkAfterDays, checkOn } =
    value as Partial<HifzTarget>;
  const isWhole = (n: unknown, min: number, max: number): n is number =>
    typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
  if (!isWhole(surahNumber, 1, 114)) return null;
  const verseCount = VERSE_LINES[surahNumber - 1].length / 2;
  if (!isWhole(fromVerse, 1, verseCount) || !isWhole(toVerse, fromVerse, verseCount)) return null;
  if (typeof setOn !== "string" || !DATE_KEY.test(setOn)) return null;
  return {
    surahNumber,
    fromVerse,
    toVerse,
    setOn,
    checkAfterDays: isWhole(checkAfterDays, 0, MAX_CHECK_DAYS) ? checkAfterDays : 0,
    checkOn: typeof checkOn === "string" && DATE_KEY.test(checkOn) ? checkOn : null,
  };
}

export type HifzRange = Pick<HifzTarget, "surahNumber" | "fromVerse" | "toVerse">;

export function getRangeVerses({ surahNumber, fromVerse, toVerse }: HifzRange): string[] {
  return Array.from({ length: toVerse - fromVerse + 1 }, (_, i) => `${surahNumber}:${fromVerse + i}`);
}

export function describeRange(
  dataset: MadaniDataset,
  { surahNumber, fromVerse, toVerse }: HifzRange
): string {
  const name = dataset.surahs[surahNumber - 1].nameTransliterated;
  return `${name} ${fromVerse}${toVerse > fromVerse ? `–${toVerse}` : ""}`;
}

/** Verses still to memorise: neither logged as new hifz nor graded. */
export function getRemainingVerses(
  range: HifzRange,
  progress: Progress,
  newVerses: Set<string>
): string[] {
  return getRangeVerses(range).filter(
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
    toVerse: Math.min(dataset.surahs[surahNumber - 1].verseCount, fromVerse + length - 1),
  });
  if (last) {
    return last.toVerse < dataset.surahs[last.surahNumber - 1].verseCount
      ? startAt(last.surahNumber, last.toVerse + 1)
      : startAt((last.surahNumber % 114) + 1, 1);
  }
  // First target: carry on in a surah that was started but not finished
  for (const { number, verseCount } of dataset.surahs) {
    const whole = { surahNumber: number, fromVerse: 1, toVerse: verseCount };
    const remaining = getRemainingVerses(whole, progress, newVerses);
    if (remaining.length > 0 && remaining.length < verseCount) {
      return startAt(number, Number(remaining[0].split(":")[1]));
    }
  }
  return startAt(1, 1);
}
