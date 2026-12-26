import type {
  MushafLineRow,
  MushafPageLayoutPayload,
  MushafWordToken,
  PrintGlyph,
  QuranApiPageVerseRaw,
  QuranApiWordRaw,
} from "../types/mushafLayout";
import { BROKEN_SAJDAH_WORD, buildMushafPageRows } from "../domain/mushafLineLayout";
import { listPrintFonts, PRINT_SOURCE } from "./printFonts";
import {
  readCachedMushafPage,
  writeCachedMushafPage,
} from "./mushafPageCache";

interface QuranByPageApiResponse {
  verses?: QuranApiPageVerseRaw[];
  pagination?: {
    per_page?: number;
    current_page?: number;
    total_pages?: number;
    total_records?: number;
  };
}

interface QuranByKeyApiResponse {
  verse?: QuranApiPageVerseRaw;
}

interface Qcf4WordRaw {
  code?: number;
  char?: string;
  font?: string;
  text?: string;
  type: "word" | "end" | "surah_header" | "bismillah" | string;
  verse_key?: string;
  position?: number;
  sura?: number;
}

interface Qcf4LineRaw {
  line: number;
  words: Qcf4WordRaw[];
}

interface Qcf4PageRaw {
  page: number;
  lines: Qcf4LineRaw[];
}

/** The 1441H page layout. */
export const MUSHAF_ID = 1441;
/** quran.com's own id for the words we take from it. */
const API_MUSHAF_ID = 1;
const WORD_FIELDS =
  "text_uthmani,text_qpc_hafs,text_imlaei,page_number,line_number,code_v2";

const inFlight = new Map<number, Promise<MushafPageLayoutPayload>>();

function parseVerseKey(verseKey: string): {
  surahNumber: number;
  verseNumber: number;
} {
  const [s, v] = verseKey.split(":").map(Number);
  return {
    surahNumber: Number.isFinite(s) && s > 0 ? s : 1,
    verseNumber: Number.isFinite(v) && v > 0 ? v : 1,
  };
}

function toArabicIndicDigits(value: number): string {
  const digits = "٠١٢٣٤٥٦٧٨٩";
  return String(value).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

async function fetchQcf4Page(
  pageNumber: number
): Promise<Qcf4PageRaw> {
  const padded = String(pageNumber).padStart(3, "0");
  const res = await fetch(`${PRINT_SOURCE}/pages/${padded}.json`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(`QCF4 1441H page request failed (${res.status}).`);
  }

  return (await res.json()) as Qcf4PageRaw;
}

async function fetchPageSlice(
  pageNumber: number,
  apiPage: number
): Promise<QuranByPageApiResponse> {
  const params = new URLSearchParams({
    words: "true",
    word_fields: WORD_FIELDS,
    per_page: "50",
    page: String(apiPage),
    mushaf: String(API_MUSHAF_ID),
  });
  const url = `https://api.quran.com/api/v4/verses/by_page/${pageNumber}?${params.toString()}`;

  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(`Quran.com page request failed (${res.status}).`);
  }

  return (await res.json()) as QuranByPageApiResponse;
}

async function fetchAllPageVerses(
  pageNumber: number
): Promise<QuranApiPageVerseRaw[]> {
  const first = await fetchPageSlice(pageNumber, 1);
  const allVerses: QuranApiPageVerseRaw[] = [...(first.verses ?? [])];
  const totalPages = first.pagination?.total_pages ?? 1;

  for (let apiPage = 2; apiPage <= totalPages; apiPage += 1) {
    const nextSlice = await fetchPageSlice(pageNumber, apiPage);
    if (nextSlice.verses?.length) {
      allVerses.push(...nextSlice.verses);
    }
  }

  return allVerses;
}

async function fetchVerseByKey(
  verseKey: string
): Promise<QuranApiPageVerseRaw | null> {
  const params = new URLSearchParams({
    words: "true",
    word_fields: WORD_FIELDS,
  });
  const url = `https://api.quran.com/api/v4/verses/by_key/${verseKey}?${params.toString()}`;
  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as QuranByKeyApiResponse;
  return data.verse ?? null;
}

const getGlyph = ({ char, font }: Qcf4WordRaw): PrintGlyph | undefined =>
  char && font ? { char, font } : undefined;

function build1441Rows(
  qcfPage: Qcf4PageRaw,
  verses: QuranApiPageVerseRaw[]
): { lineCount: number; rows: MushafLineRow[] } {
  const wordByKeyPos = new Map<string, QuranApiWordRaw>();
  const endByVerseKey = new Map<string, QuranApiWordRaw>();

  for (const verse of verses) {
    for (const rawWord of verse.words ?? []) {
      const vKey = rawWord.verse_key || verse.verse_key;
      if (rawWord.char_type_name === "end") {
        endByVerseKey.set(vKey, rawWord);
      } else {
        wordByKeyPos.set(`${vKey}:${rawWord.position}`, rawWord);
      }
    }
  }

  const rows: MushafLineRow[] = [];
  let syntheticId = -1;

  for (const line of qcfPage.lines ?? []) {
    const lineWords = line.words ?? [];
    if (lineWords.length === 0) continue;

    const firstType = lineWords[0]?.type;
    if (firstType === "surah_header") {
      rows.push({
        lineNumber: line.line,
        type: "surah-name",
        surahNumber: lineWords[0].sura ?? 1,
      });
      continue;
    }

    if (firstType === "bismillah") {
      rows.push({
        lineNumber: line.line,
        type: "bismillah",
        surahNumber: lineWords[0].sura ?? 1,
      });
      continue;
    }

    const tokens: MushafWordToken[] = [];
    for (const w of lineWords) {
      if (w.type === "surah_header" || w.type === "bismillah") continue;

      const verseKey = w.verse_key ?? "1:1";
      const parsed = parseVerseKey(verseKey);
      // The prostration and quarter signs are words of their own in the print. In the
      // other scripts they come attached to a word, so there they have no text.
      const signOnly: MushafWordToken = {
        id: syntheticId--,
        verseKey,
        surahNumber: parsed.surahNumber,
        verseNumber: parsed.verseNumber,
        lineNumber: line.line,
        position: w.position ?? 0,
        charTypeName: "sign",
        textUthmani: "",
        textQpcHafs: "",
        textImlaei: "",
        codeV2: "",
        glyph: getGlyph(w),
      };
      if (w.text === BROKEN_SAJDAH_WORD) {
        tokens.push(signOnly);
        continue;
      }

      const isEnd = w.type === "end";
      const matched = isEnd
        ? endByVerseKey.get(verseKey)
        : wordByKeyPos.get(`${verseKey}:${w.position ?? 0}`);

      const fallbackText = isEnd
        ? toArabicIndicDigits(parsed.verseNumber)
        : (w.text ?? "").trim();

      const candidateText = (matched?.text_qpc_hafs ?? matched?.text_uthmani ?? fallbackText).trim();
      if (!isEnd && /^[A-Za-z]+$/.test(candidateText)) {
        tokens.push(signOnly);
        continue;
      }

      tokens.push({
        id: matched?.id ?? syntheticId--,
        verseKey,
        surahNumber: parsed.surahNumber,
        verseNumber: parsed.verseNumber,
        lineNumber: line.line,
        position: w.position ?? matched?.position ?? 0,
        charTypeName: isEnd ? "end" : (matched?.char_type_name ?? "word"),
        textUthmani: (matched?.text_uthmani ?? fallbackText).trim(),
        textQpcHafs: (matched?.text_qpc_hafs ?? fallbackText).trim(),
        textImlaei: (matched?.text_imlaei ?? fallbackText).trim(),
        codeV2: (matched?.code_v2 ?? "").trim(),
        glyph: getGlyph(w),
      });
    }

    if (tokens.length > 0) {
      rows.push({
        lineNumber: line.line,
        type: "words",
        words: tokens,
      });
    }
  }

  return {
    lineCount: rows.length > 0 ? Math.max(...rows.map((r) => r.lineNumber)) : 15,
    rows,
  };
}

export async function fetchMushafPageLayout(
  pageNumber: number,
  /** Pages saved before the print's lettering was added have to be fetched again. */
  needsGlyphs: boolean
): Promise<MushafPageLayoutPayload> {
  const cached = await readCachedMushafPage(pageNumber, MUSHAF_ID);
  if (cached && cached.rows.length > 0 && (!needsGlyphs || listPrintFonts(cached.rows))) {
    return cached;
  }

  const pending = inFlight.get(pageNumber);
  if (pending) return pending;

  const request = downloadPage(pageNumber, cached).finally(() => inFlight.delete(pageNumber));
  inFlight.set(pageNumber, request);
  return request;
}

async function downloadPage(
  pageNumber: number,
  cached: MushafPageLayoutPayload | null
): Promise<MushafPageLayoutPayload> {
  const fetchedAt = new Date().toISOString();
  try {
    const [qcfPage, apiVerses] = await Promise.all([
      fetchQcf4Page(pageNumber),
      fetchAllPageVerses(pageNumber),
    ]);

    // Fetch any verses that shifted across page boundaries between 1421H and 1441H
    const haveKeys = new Set(apiVerses.map((v) => v.verse_key));
    const missingKeys = new Set(
      (qcfPage.lines ?? [])
        .flatMap((line) => line.words ?? [])
        .flatMap((w) => (w.verse_key && !haveKeys.has(w.verse_key) ? [w.verse_key] : []))
    );
    const extras = await Promise.all([...missingKeys].map(fetchVerseByKey));
    apiVerses.push(...extras.filter((verse) => verse !== null));

    const { lineCount, rows } = build1441Rows(qcfPage, apiVerses);
    if (rows.length === 0) {
      throw new Error(`No 1441H layout rows built for page ${pageNumber}.`);
    }
    const payload = { pageNumber, mushafId: MUSHAF_ID, lineCount, rows, fetchedAt };
    await writeCachedMushafPage(payload);
    return payload;
  } catch (err) {
    if (cached && cached.rows.length > 0) return cached;
    // Fall back to the 1421H layout if the 1441H one is unreachable
    const verses = await fetchAllPageVerses(pageNumber);
    if (verses.length === 0) throw err;
    return {
      pageNumber,
      mushafId: API_MUSHAF_ID,
      ...buildMushafPageRows(pageNumber, verses),
      fetchedAt,
    };
  }
}
