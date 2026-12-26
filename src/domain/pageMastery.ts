import type { MushafPageData } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";

export interface PageMastery {
  totalPages: number;
  /** Partly memorized pages count in part: 6 of 12 verses is half a page. */
  memorizedPages: number;
  weakPages: number;
  shakyPages: number;
  solidPages: number;
  /** New hifz without a grade yet. */
  newPages: number;
  percent: number;
}

export function computePageMastery(
  pages: MushafPageData[],
  progressByVerse: Record<string, VerseProgressRecord>,
  newVerses: Set<string>
): PageMastery {
  const sums = { weak: 0, shaky: 0, solid: 0, new: 0 };

  for (const page of pages) {
    for (const verse of page.verses) {
      const status = progressByVerse[verse.verseKey]?.status;
      if (status && status !== "unmemorized") sums[status] += 1 / page.verses.length;
      else if (newVerses.has(verse.verseKey)) sums.new += 1 / page.verses.length;
    }
  }

  const memorizedPages = sums.weak + sums.shaky + sums.solid + sums.new;
  return {
    totalPages: pages.length,
    memorizedPages,
    weakPages: sums.weak,
    shakyPages: sums.shaky,
    solidPages: sums.solid,
    newPages: sums.new,
    percent: pages.length > 0 ? (memorizedPages / pages.length) * 100 : 0,
  };
}

/** One decimal, without a trailing ".0". Tiny amounts show as "<0.1" rather than 0. */
export function formatOneDecimal(value: number): string {
  if (value > 0 && value < 0.1) return "<0.1";
  return String(Math.round(value * 10) / 10);
}
