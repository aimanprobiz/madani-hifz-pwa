import type { ArabicScriptMode } from "./memorization";

/** A word as drawn in the 1441H print: one character of one of its fonts. */
export interface PrintGlyph {
  char: string;
  font: string;
}

export interface MushafWordToken {
  id: number;
  verseKey: string;
  surahNumber: number;
  verseNumber: number;
  lineNumber: number;
  position: number;
  charTypeName: string;
  textUthmani: string;
  textQpcHafs: string;
  textImlaei: string;
  codeV2: string;
  /** Missing on pages saved before the print's lettering was added. */
  glyph?: PrintGlyph;
}

export type MushafLineRow =
  | {
      lineNumber: number;
      type: "words";
      words: MushafWordToken[];
    }
  | {
      lineNumber: number;
      type: "surah-name";
      surahNumber: number;
    }
  | {
      lineNumber: number;
      type: "bismillah";
      surahNumber: number;
    };

export interface MushafPageLayoutPayload {
  pageNumber: number;
  mushafId: number;
  lineCount: number;
  rows: MushafLineRow[];
  fetchedAt: string;
}

export interface QuranApiWordRaw {
  id: number;
  position: number;
  char_type_name?: string;
  verse_key?: string;
  line_number?: number;
  page_number?: number;
  text_uthmani?: string;
  text_qpc_hafs?: string;
  text_imlaei?: string;
  code_v2?: string;
}

export interface QuranApiPageVerseRaw {
  id: number;
  chapter_id?: number;
  verse_number: number;
  verse_key: string;
  words?: QuranApiWordRaw[];
}

export type MushafDisplayScript = ArabicScriptMode;
