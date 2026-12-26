import type { SurahInfo } from "../types/quran";

/**
 * Makes spellings comparable: ignores case, hyphens, apostrophes and Arabic vowel
 * marks, and treats common transliteration variants (Yaseen / Ya-Sin) as the same.
 */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u");
}

/** `query` must already be normalized. */
export function matchesSurahName(surah: SurahInfo, query: string): boolean {
  return [surah.nameTransliterated, surah.nameEnglish, surah.nameArabic].some((name) =>
    normalizeSearch(name).includes(query)
  );
}

/** Exact number first ("2"), then numbers that start with it ("20", "21"). */
export function filterByNumber<T>(items: T[], query: string, getNumber: (item: T) => number): T[] {
  const target = String(Number(query));
  return items
    .filter((item) => String(getNumber(item)).startsWith(target))
    .sort((a, b) => getNumber(a) - getNumber(b));
}

export function isNumberSearch(query: string): boolean {
  return /^\d+$/.test(query);
}

/** Accepts "562", "page 562" and "p562". */
export function getSearchedPage(query: string): number | null {
  const match = /^(?:page|p)?(\d{1,3})$/.exec(query);
  const page = match ? Number(match[1]) : 0;
  return page >= 1 && page <= 604 ? page : null;
}
