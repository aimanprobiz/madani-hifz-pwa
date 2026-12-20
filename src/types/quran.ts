export type RevelationOrigin = "Makki" | "Madani";

export interface SurahInfo {
  number: number;
  nameArabic: string;
  nameTransliterated: string;
  nameEnglish: string;
  revelationType: RevelationOrigin;
  verseCount: number;
  startPage: number;
  endPage: number;
  juzNumbers: number[];
}

export interface PageVerseSlot {
  verseKey: string; // e.g. "2:1"
  surahNumber: number;
  verseNumber: number;
  pageNumber: number;
  juzNumber: number;
}

export interface SurahPageBanner {
  surahNumber: number;
  nameArabic: string;
  nameTransliterated: string;
  startsOnPage: boolean;
}

export interface MushafPageData {
  pageNumber: number; // 1..604
  juzNumbers: number[];
  surahNumbers: number[];
  banners: SurahPageBanner[];
  verses: PageVerseSlot[];
}

export interface JuzOverview {
  juzNumber: number;
  startPage: number;
  endPage: number;
  pageCount: number;
  totalVerses: number;
  surahRangeLabel: string;
  hizbNumbers: number[];
}

export interface MadaniDataset {
  edition: "Madani 1440";
  totalPages: 604;
  totalSurahs: 114;
  totalJuz: 30;
  totalVerses: 6236;
  surahs: SurahInfo[];
  pages: MushafPageData[];
  juzList: JuzOverview[];
  verseToPage: Record<string, number>;
}
