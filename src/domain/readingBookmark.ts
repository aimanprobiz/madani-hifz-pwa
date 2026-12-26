import type { MadaniDataset } from "../types/quran";

export const LAST_PAGE = 604;

export function parseReadingPage(value: unknown): number | null {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= LAST_PAGE ? page : null;
}

/** Moves the bookmark past every page read in full. After the last page it starts again at 1. */
export function advanceBookmark(
  dataset: MadaniDataset,
  bookmark: number,
  readVerseKeys: string[]
): number {
  const read = new Set(readVerseKeys);
  let page = bookmark;
  while (page <= LAST_PAGE && dataset.pages[page - 1].verses.every((v) => read.has(v.verseKey))) {
    page += 1;
  }
  return page > LAST_PAGE ? 1 : page;
}
