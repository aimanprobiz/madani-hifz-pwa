import type { SurahInfo } from "../types/quran";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";

export interface LoggedRangeSpan {
  startVerse: number;
  endVerse: number;
  verseKeys: string[];
  count: number;
  pageStart: number | null;
  pageEnd: number | null;
  worstStatus: MasteryLevel;
}

export interface LoggedSurahAccordionGroup {
  surahNumber: number;
  nameTransliterated: string;
  nameArabic: string;
  totalCount: number;
  weakCount: number;
  shakyCount: number;
  solidCount: number;
  unmemorizedCount: number;
  loggedPercent: number;
  completionPercent: number;
  worstStatus: MasteryLevel;
  ranges: LoggedRangeSpan[];
  verseKeys: string[];
}

export interface LoggedVersesSummaryData {
  totalCount: number;
  weakCount: number;
  shakyCount: number;
  solidCount: number;
  unmemorizedCount: number;
  surahGroups: LoggedSurahAccordionGroup[];
}

const STATUS_SEVERITY: Record<MasteryLevel, number> = {
  weak: 4,
  shaky: 3,
  solid: 2,
  unmemorized: 1,
};

function pickWorstStatus(a: MasteryLevel, b: MasteryLevel): MasteryLevel {
  return STATUS_SEVERITY[a] >= STATUS_SEVERITY[b] ? a : b;
}

function parseKey(key: string): { surah: number; verse: number } | null {
  const parts = key.split(":");
  if (parts.length !== 2) return null;
  const surah = Number(parts[0]);
  const verse = Number(parts[1]);
  if (!Number.isInteger(surah) || !Number.isInteger(verse) || surah < 1 || verse < 1) {
    return null;
  }
  return { surah, verse };
}

export function resolveLoggedVerseStatus(
  rawKey: string,
  statusSnapshot: Record<string, MasteryLevel> | undefined,
  progressByVerse: Record<string, VerseProgressRecord>
): MasteryLevel {
  const progressStatus = progressByVerse[rawKey]?.status;
  if (progressStatus === "unmemorized") {
    return "unmemorized";
  }
  return statusSnapshot?.[rawKey] ?? progressStatus ?? "unmemorized";
}

export function buildLoggedVersesSummary(
  loggedVerseKeys: string[],
  statusSnapshot: Record<string, MasteryLevel> | undefined,
  progressByVerse: Record<string, VerseProgressRecord>,
  surahs: SurahInfo[],
  verseToPage?: Record<string, number>
): LoggedVersesSummaryData {
  const surahMap = new Map<number, SurahInfo>(surahs.map((s) => [s.number, s]));

  const bySurah = new Map<
    number,
    Array<{ key: string; verse: number; status: MasteryLevel; page: number | null }>
  >();

  let weakCount = 0;
  let shakyCount = 0;
  let solidCount = 0;
  let unmemorizedCount = 0;

  for (const rawKey of loggedVerseKeys) {
    const parsed = parseKey(rawKey);
    if (!parsed) continue;
    const status = resolveLoggedVerseStatus(rawKey, statusSnapshot, progressByVerse);

    if (status === "weak") weakCount += 1;
    else if (status === "shaky") shakyCount += 1;
    else if (status === "solid") solidCount += 1;
    else unmemorizedCount += 1;

    const page = verseToPage && rawKey in verseToPage ? verseToPage[rawKey] : null;
    const list = bySurah.get(parsed.surah) ?? [];
    list.push({ key: rawKey, verse: parsed.verse, status, page });
    bySurah.set(parsed.surah, list);
  }

  const surahGroups: LoggedSurahAccordionGroup[] = Array.from(bySurah.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([surahNumber, items]) => {
      const sorted = [...items].sort((a, b) => a.verse - b.verse);
      const info = surahMap.get(surahNumber);

      let sWeak = 0;
      let sShaky = 0;
      let sSolid = 0;
      let sUnmem = 0;
      let sWorst: MasteryLevel = "unmemorized";

      const ranges: LoggedRangeSpan[] = [];
      let current: {
        startVerse: number;
        endVerse: number;
        verseKeys: string[];
        pages: number[];
        worstStatus: MasteryLevel;
      } | null = null;

      for (const item of sorted) {
        if (item.status === "weak") sWeak += 1;
        else if (item.status === "shaky") sShaky += 1;
        else if (item.status === "solid") sSolid += 1;
        else sUnmem += 1;
        sWorst = pickWorstStatus(sWorst, item.status);

        if (!current) {
          current = {
            startVerse: item.verse,
            endVerse: item.verse,
            verseKeys: [item.key],
            pages: item.page !== null ? [item.page] : [],
            worstStatus: item.status,
          };
          continue;
        }

        if (item.verse === current.endVerse + 1) {
          current.endVerse = item.verse;
          current.verseKeys.push(item.key);
          if (item.page !== null) current.pages.push(item.page);
          current.worstStatus = pickWorstStatus(current.worstStatus, item.status);
        } else {
          ranges.push({
            startVerse: current.startVerse,
            endVerse: current.endVerse,
            verseKeys: current.verseKeys,
            count: current.verseKeys.length,
            pageStart: current.pages.length ? Math.min(...current.pages) : null,
            pageEnd: current.pages.length ? Math.max(...current.pages) : null,
            worstStatus: current.worstStatus,
          });
          current = {
            startVerse: item.verse,
            endVerse: item.verse,
            verseKeys: [item.key],
            pages: item.page !== null ? [item.page] : [],
            worstStatus: item.status,
          };
        }
      }

      if (current) {
        ranges.push({
          startVerse: current.startVerse,
          endVerse: current.endVerse,
          verseKeys: current.verseKeys,
          count: current.verseKeys.length,
          pageStart: current.pages.length ? Math.min(...current.pages) : null,
          pageEnd: current.pages.length ? Math.max(...current.pages) : null,
          worstStatus: current.worstStatus,
        });
      }

      const totalCount = sorted.length;
      const denom = info?.verseCount && info.verseCount > 0 ? info.verseCount : totalCount;
      const loggedPercent = Math.min(100, Math.round((totalCount / denom) * 100));

      return {
        surahNumber,
        nameTransliterated: info?.nameTransliterated ?? `Surah ${surahNumber}`,
        nameArabic: info?.nameArabic ?? "",
        totalCount,
        weakCount: sWeak,
        shakyCount: sShaky,
        solidCount: sSolid,
        unmemorizedCount: sUnmem,
        loggedPercent,
        completionPercent: loggedPercent,
        worstStatus: sWorst,
        ranges,
        verseKeys: sorted.map((x) => x.key),
      };
    });

  return {
    totalCount: loggedVerseKeys.length,
    weakCount,
    shakyCount,
    solidCount,
    unmemorizedCount,
    surahGroups,
  };
}
