import type { MadaniDataset, MushafPageData } from "../types/quran";
import { getJuzPages } from "./juzPages";

/** A surah or Juz' with everything its overview shows. */
export interface QuranSection {
  label: string;
  title: string;
  subtitle: string;
  arabicLabel: string;
  verseKeys: string[];
  /** Its screen with all the verse boxes. */
  overviewPath: string;
  /** Tells the Mushaf which surah or Juz' it was opened from. */
  readerQuery: string;
  startPage: number;
  isOnPage: (pageNumber: number) => boolean;
}

export function getSurahSection(dataset: MadaniDataset, surahNumber: number): QuranSection {
  const surah = dataset.surahs[surahNumber - 1] ?? dataset.surahs[0];
  const verseKeys = Array.from({ length: surah.verseCount }, (_, i) => `${surah.number}:${i + 1}`);
  const pages = new Set(verseKeys.map((key) => dataset.verseToPage[key]));
  return {
    label: `Surah ${surah.number}`,
    title: surah.nameTransliterated,
    subtitle: `${surah.revelationType} · ${verseKeys.length} verses · ${pages.size} ${pages.size === 1 ? "page" : "pages"}`,
    arabicLabel: surah.nameArabic,
    verseKeys,
    overviewPath: `/surah/${surah.number}`,
    readerQuery: `surah=${surah.number}`,
    startPage: dataset.verseToPage[verseKeys[0]] ?? surah.startPage,
    isOnPage: (pageNumber) => pages.has(pageNumber),
  };
}

export function getJuzSection(dataset: MadaniDataset, juzNumber: number): QuranSection {
  const juz = dataset.juzList[juzNumber - 1] ?? dataset.juzList[0];
  const pages = getJuzPages(dataset, juz.juzNumber);
  const pageNumbers = new Set(pages.map((page) => page.pageNumber));
  return {
    label: `Juz' ${juz.juzNumber}`,
    title: `Juz' ${juz.juzNumber}`,
    subtitle: `${juz.surahRangeLabel} · Pages ${juz.startPage}–${juz.endPage}`,
    arabicLabel: `جزء ${juz.juzNumber}`,
    verseKeys: pages.flatMap((page) => page.verses.map((v) => v.verseKey)),
    overviewPath: `/juz?juz=${juz.juzNumber}`,
    readerQuery: `juz=${juz.juzNumber}`,
    startPage: juz.startPage,
    isOnPage: (pageNumber) => pageNumbers.has(pageNumber),
  };
}

export function getSectionReaderPath(section: QuranSection, pageNumber = section.startPage): string {
  return `/page/${pageNumber}?${section.readerQuery}`;
}

/** What the Mushaf was opened from, or whatever is on the page once you've swiped past it. */
export function getSectionForPage(
  dataset: MadaniDataset,
  page: MushafPageData,
  params: URLSearchParams
): QuranSection {
  const juz = Number(params.get("juz"));
  if (juz) return getJuzSection(dataset, page.juzNumbers.includes(juz) ? juz : page.juzNumbers[0]);
  const surah = Number(params.get("surah"));
  const onPage = page.verses.map((v) => v.surahNumber);
  return getSurahSection(dataset, onPage.includes(surah) ? surah : onPage[0]);
}
