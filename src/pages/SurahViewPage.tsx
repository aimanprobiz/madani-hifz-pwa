import { useScrollToTopOnKey } from "../hooks/useScrollToTopOnKey";
import { useRecordLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { readReaderPath } from "../hooks/useReaderOrigin";
import React, { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { MadaniDataset, PageVerseSlot } from "../types/quran";
import type { ArabicScriptMode, AyatVisibilityMode, MasteryLevel, VerseProgressRecord } from "../types/memorization";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import { getSectionReaderPath, getSurahSection } from "../domain/quranSection";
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
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel) => void;
}

interface SurahPageSection {
  pageNumber: number;
  verses: PageVerseSlot[];
  verseKeys: string[];
}

export const SurahViewPage: React.FC<SurahViewPageProps> = ({
  dataset,
  progressByVerse,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onApplyBulkStatus,
}) => {
  const { surahNumber } = useParams<{ surahNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const todayKey = useTodayKey();
  const [focusedPageNumber, setFocusedPageNumber] = useState<number | null>(null);

  const quickLogMode = searchParams.get("log") === "1";

  const { newVerses, toggleVerse, openLog } = usePracticeLog();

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

  const section = useMemo(
    () => getSurahSection(dataset, parsedSurahNum),
    [dataset, parsedSurahNum]
  );
  const allSurahVerseKeys = section.verseKeys;

  const surahAggregate = useMemo(
    () => computeMasteryAggregate(allSurahVerseKeys, progressByVerse, newVerses),
    [allSurahVerseKeys, progressByVerse, newVerses]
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
    onApplyBulkStatus(verseKeys, status);
  };

  const backToMushaf = () => navigate(readReaderPath(section), { replace: true });

  if (!surah) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <DetailHeroHeader
        topLabel={section.label}
        title={section.title}
        subtitle={section.subtitle}
        arabicLabel={section.arabicLabel}
        agg={surahAggregate}
        quickLogMode={quickLogMode}
        onBack={backToMushaf}
        onStopPicking={toggleQuickLogMode}
        onOpenLog={() =>
          openLog({ scope: "surah", surahNumber: surah.number, onPickVerses: toggleQuickLogMode })
        }
        onOpenPageView={() =>
          focusedPageNumber
            ? navigate(getSectionReaderPath(section, focusedPageNumber))
            : backToMushaf()
        }
        onApplyBulkStatus={(status) => handleBulkPick(allSurahVerseKeys, status)}
      />

      {pageSections.map((pageSection) => (
        <PageSectionCard
          key={pageSection.pageNumber}
          pageNumber={pageSection.pageNumber}
          verses={pageSection.verses}
          progressByVerse={progressByVerse}
          onOpenPage={() => navigate(getSectionReaderPath(section, pageSection.pageNumber))}
          onSelectVerse={handleOpenVerse}
          onToggleQuickLog={
            quickLogMode ? (verseKey) => toggleVerse(verseKey) : undefined
          }
          onApplyBulkStatus={handleBulkPick}
          onLogPage={() => openLog({ scope: "page", pageNumber: pageSection.pageNumber })}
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
