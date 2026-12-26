import type { MadaniDataset, MushafPageData } from "../types/quran";

export function getVerseJuz(dataset: MadaniDataset, verseKey: string): number {
  const page = dataset.pages[dataset.verseToPage[verseKey] - 1];
  return page.verses.find((v) => v.verseKey === verseKey)!.juzNumber;
}

/** The pages of a Juz', keeping only its own verses where it shares a page with another. */
export function getJuzPages(dataset: MadaniDataset, juzNumber: number): MushafPageData[] {
  return dataset.pages
    .filter((page) => page.juzNumbers.includes(juzNumber))
    .map((page) => {
      if (page.juzNumbers.length === 1) return page;
      const verses = page.verses.filter((v) => v.juzNumber === juzNumber);
      const surahNumbers = [...new Set(verses.map((v) => v.surahNumber))];
      return {
        ...page,
        juzNumbers: [juzNumber],
        surahNumbers,
        banners: page.banners
          .filter((b) => surahNumbers.includes(b.surahNumber))
          .map((b) => ({
            ...b,
            startsOnPage: verses.some(
              (v) => v.surahNumber === b.surahNumber && v.verseNumber === 1
            ),
          })),
        verses,
      };
    });
}
