import { useScrollToTopOnKey } from "../hooks/useScrollToTopOnKey";
import { useRecordLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import React, { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { MadaniDataset, PageVerseSlot } from "../types/quran";
import type { ArabicScriptMode, AyatVisibilityMode, GradedMasteryLevel, MasteryLevel, VerseProgressRecord } from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import {
  findVerseSlotAcrossDataset,
  getAdjacentVerseKey,
  getNextKeyInList,
} from "../domain/verseNavigation";
import { DetailHeroHeader } from "../components/DetailHeroHeader";
import { BackToTopButton } from "../components/BackToTopButton";
import { PageSectionCard } from "../components/PageSectionCard";
import { VerseStatusSheet } from "../components/VerseStatusSheet";
import { VERSE_SHEET_STATE } from "../domain/verseNavigation";

interface SurahViewPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel, dateKey?: string) => void;
  onToggleQuickLog: (dateKey: string, verseKey: string, strength?: GradedMasteryLevel) => void;
}

interface SurahPageSection {
  pageNumber: number;
  verses: PageVerseSlot[];
  verseKeys: string[];
}

export const SurahViewPage: React.FC<SurahViewPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onApplyBulkStatus,
  onToggleQuickLog,
}) => {
  const { surahNumber } = useParams<{ surahNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const todayKey = useTodayKey();
  const [focusedPageNumber, setFocusedPageNumber] = useState<number | null>(null);

  const quickLogMode = searchParams.get("log") === "1";

  const loggedTodaySet = useMemo(
    () => new Set(dailyLogsByDate[todayKey]?.loggedVerseKeys ?? []),
    [dailyLogsByDate, todayKey]
  );

  const parsedSurahNum = Math.min(114, Math.max(1, Number(surahNumber) || 1));
  React.useEffect(() => {
    setFocusedPageNumber(null);
  }, [parsedSurahNum]);
  useScrollToTopOnKey(parsedSurahNum);
  const surah = useMemo(
    () => dataset.surahs.find((s) => s.number === parsedSurahNum) ?? dataset.surahs[0],
    [dataset.surahs, parsedSurahNum]
  );

  const pageSections = useMemo<SurahPageSection[]>(() => {
    if (!surah) return [];
    const sections: SurahPageSection[] = [];
    for (const page of dataset.pages) {
      const matchingVerses = page.verses.filter((v) => v.surahNumber === surah.number);
      if (matchingVerses.length > 0) {
        sections.push({
          pageNumber: page.pageNumber,
          verses: matchingVerses,
          verseKeys: matchingVerses.map((v) => v.verseKey),
        });
      }
    }
    return sections;
  }, [dataset.pages, surah]);

  const allSurahVerseKeys = useMemo(() => {
    if (!surah) return [];
    const fromPages = pageSections.flatMap((sec) => sec.verseKeys);
    if (fromPages.length > 0) return fromPages;
    return Array.from({ length: surah.verseCount }, (_, i) => `${surah.number}:${i + 1}`);
  }, [pageSections, surah]);

  const surahAggregate = useMemo(
    () => computeMasteryAggregate(allSurahVerseKeys, progressByVerse),
    [allSurahVerseKeys, progressByVerse]
  );

  const activeVerseKey = searchParams.get("verse");
  const selectedSlot = useMemo(
    () => findVerseSlotAcrossDataset(dataset, activeVerseKey),
    [dataset, activeVerseKey]
  );

  useRecordLastPage(selectedSlot?.pageNumber);

  const prevVerseKey = useMemo(
    () => (activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, -1) : null),
    [dataset, activeVerseKey]
  );
  const nextVerseKey = useMemo(
    () => (activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, 1) : null),
    [dataset, activeVerseKey]
  );

  const toggleQuickLogMode = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (prev.get("log") === "1") next.delete("log");
        else next.set("log", "1");
        return next;
      },
      { replace: true }
    );
  };

  const handleOpenVerse = (verseKey: string) => {
    const pageNum = dataset.verseToPage[verseKey];
    if (typeof pageNum === "number") {
      setFocusedPageNumber(pageNum);
    }
    const next = new URLSearchParams(searchParams);
    next.set("verse", verseKey);
    setSearchParams(next, { state: VERSE_SHEET_STATE });
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true, state: window.history.state?.usr });
  };

  const handleBulkPick = (verseKeys: string[], status: MasteryLevel) => {
    onApplyBulkStatus(verseKeys, status, status === "unmemorized" ? undefined : todayKey);
  };

  if (!surah) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <DetailHeroHeader
        topLabel={`Surah ${surah.number}`}
        title={surah.nameTransliterated}
        subtitle={`${surah.revelationType} · ${allSurahVerseKeys.length} verses · ${pageSections.length} ${pageSections.length === 1 ? "page" : "pages"}`}
        arabicLabel={surah.nameArabic}
        agg={surahAggregate}
        quickLogMode={quickLogMode}
        pageViewAriaLabel={`Open Page View for Page ${focusedPageNumber ?? surah.startPage}`}
        onBack={() => navigate("/surahs")}
        onToggleQuickLog={toggleQuickLogMode}
        onOpenPageView={() => navigate(`/page/${focusedPageNumber ?? surah.startPage}`)}
        onApplyBulkStatus={(status) => handleBulkPick(allSurahVerseKeys, status)}
      />

      {pageSections.map((section) => (
        <PageSectionCard
          key={section.pageNumber}
          pageNumber={section.pageNumber}
          verses={section.verses}
          progressByVerse={progressByVerse}
          onOpenPage={() => navigate(`/page/${section.pageNumber}`)}
          onSelectVerse={handleOpenVerse}
          loggedTodaySet={quickLogMode ? loggedTodaySet : undefined}
          onToggleQuickLog={
            quickLogMode ? (verseKey) => onToggleQuickLog(todayKey, verseKey, "weak") : undefined
          }
          onApplyBulkStatus={handleBulkPick}
        />
      ))}

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        arabicScriptMode={arabicScriptMode}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        advanceToVerseKey={getNextKeyInList(allSurahVerseKeys, activeVerseKey)}
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={(verseKey, status, note) =>
          onSaveVerseStatus(verseKey, status, note, todayKey)
        }
      />
      <BackToTopButton />
    </div>
  );
};
