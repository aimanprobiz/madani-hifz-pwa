import type { PageVerseSlot, SurahInfo } from "../types/quran";
import type { DailyLogScopeType } from "../types/dailyLog";

export interface DailyLogPageSection {
  pageNumber: number;
  juzNumbers: number[];
  slots: PageVerseSlot[];
  verseKeys: string[];
}

export interface DailyLogSurahGroup {
  surahNumber: number;
  info: SurahInfo | undefined;
  slots: PageVerseSlot[];
  verseKeys: string[];
  pageSections: DailyLogPageSection[];
}

export interface GroupedDailyLogLayout {
  kind: "surah-pages" | "juz-surah-pages" | "flat-surah";
  pageSections: DailyLogPageSection[];
  surahGroups: DailyLogSurahGroup[];
}

function buildSurahGroups(
  verses: PageVerseSlot[],
  surahs: SurahInfo[],
  includeNestedPages: boolean
): DailyLogSurahGroup[] {
  const surahMap = new Map<number, SurahInfo>(surahs.map((s) => [s.number, s]));
  const groups: DailyLogSurahGroup[] = [];
  const groupIndexBySurah = new Map<number, number>();
  const pageIndexByGroupAndPage = new Map<string, number>();

  for (const slot of verses) {
    let gIdx = groupIndexBySurah.get(slot.surahNumber);
    if (gIdx === undefined) {
      gIdx = groups.length;
      groupIndexBySurah.set(slot.surahNumber, gIdx);
      groups.push({
        surahNumber: slot.surahNumber,
        info: surahMap.get(slot.surahNumber),
        slots: [],
        verseKeys: [],
        pageSections: [],
      });
    }

    const group = groups[gIdx];
    group.slots.push(slot);
    group.verseKeys.push(slot.verseKey);

    if (includeNestedPages) {
      const pKey = `${gIdx}:${slot.pageNumber}`;
      let pIdx = pageIndexByGroupAndPage.get(pKey);
      if (pIdx === undefined) {
        pIdx = group.pageSections.length;
        pageIndexByGroupAndPage.set(pKey, pIdx);
        group.pageSections.push({
          pageNumber: slot.pageNumber,
          juzNumbers: [slot.juzNumber],
          slots: [],
          verseKeys: [],
        });
      }
      const sec = group.pageSections[pIdx];
      sec.slots.push(slot);
      sec.verseKeys.push(slot.verseKey);
      if (!sec.juzNumbers.includes(slot.juzNumber)) {
        sec.juzNumbers.push(slot.juzNumber);
      }
    }
  }

  return groups;
}

function buildTopLevelPageSections(verses: PageVerseSlot[]): DailyLogPageSection[] {
  const sections: DailyLogPageSection[] = [];
  const indexByPage = new Map<number, number>();

  for (const slot of verses) {
    let idx = indexByPage.get(slot.pageNumber);
    if (idx === undefined) {
      idx = sections.length;
      indexByPage.set(slot.pageNumber, idx);
      sections.push({
        pageNumber: slot.pageNumber,
        juzNumbers: [slot.juzNumber],
        slots: [],
        verseKeys: [],
      });
    }
    const sec = sections[idx];
    sec.slots.push(slot);
    sec.verseKeys.push(slot.verseKey);
    if (!sec.juzNumbers.includes(slot.juzNumber)) {
      sec.juzNumbers.push(slot.juzNumber);
    }
  }

  return sections;
}

export function groupVersesForDailyLog(
  verses: PageVerseSlot[],
  surahs: SurahInfo[],
  scopeType: DailyLogScopeType,
  showPageSections: boolean
): GroupedDailyLogLayout {
  if (!showPageSections || scopeType === "page") {
    return {
      kind: "flat-surah",
      pageSections: [],
      surahGroups: buildSurahGroups(verses, surahs, false),
    };
  }

  if (scopeType === "surah") {
    return {
      kind: "surah-pages",
      pageSections: buildTopLevelPageSections(verses),
      surahGroups: [],
    };
  }

  return {
    kind: "juz-surah-pages",
    pageSections: [],
    surahGroups: buildSurahGroups(verses, surahs, true),
  };
}
