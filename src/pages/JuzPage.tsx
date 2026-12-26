import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import { getJuzSection, getSectionReaderPath } from "../domain/quranSection";
import { readReaderPath } from "../hooks/useReaderOrigin";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import { getJuzPages } from "../domain/juzPages";
import {
  findVerseSlotAcrossDataset,
  getAdjacentVerseKey,
  getNextKeyInList,
} from "../domain/verseNavigation";
import { useSwipeBack } from "../hooks/useSwipeBack";
import { useRecordLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { DetailHeroHeader } from "../components/DetailHeroHeader";
import { BackToTopButton } from "../components/BackToTopButton";
import { QuranListSwitch } from "../components/QuranListSwitch";
import { ProgressListRow } from "../components/ProgressListRow";
import { PageSectionCard } from "../components/PageSectionCard";
import { VerseStatusSheet } from "../components/VerseStatusSheet";
import { VERSE_SHEET_STATE } from "../domain/verseNavigation";

interface JuzPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel) => void;
}

export const JuzPage: React.FC<JuzPageProps> = ({
  dataset,
  progressByVerse,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onApplyBulkStatus,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayKey = useTodayKey();

  const selectedJuzParam = searchParams.get("juz");
  const activeJuzNumber = selectedJuzParam ? Number(selectedJuzParam) : null;
  const quickLogMode = searchParams.get("log") === "1";
  const [focusedPageNumber, setFocusedPageNumber] = useState<number | null>(null);

  const { newVerses, toggleVerse, openLog } = usePracticeLog();

  React.useEffect(() => {
    setFocusedPageNumber(null);
  }, [activeJuzNumber]);
  const activeSection = useMemo(
    () => (activeJuzNumber ? getJuzSection(dataset, activeJuzNumber) : null),
    [dataset, activeJuzNumber]
  );
  const backToMushaf = () => {
    if (activeSection) navigate(readReaderPath(activeSection), { replace: true });
  };
  const swipeHandlers = useSwipeBack(activeJuzNumber !== null, backToMushaf);

  const juzCards = useMemo(() => {
    return dataset.juzList.map((juz) => {
      const pagesInJuz = getJuzPages(dataset, juz.juzNumber);
      const keys: string[] = [];
      for (const page of pagesInJuz) {
        for (const v of page.verses) keys.push(v.verseKey);
      }
      const agg = computeMasteryAggregate(keys, progressByVerse, newVerses);
      return { juz, pagesInJuz, keys, agg };
    });
  }, [dataset, progressByVerse, newVerses]);

  const activeJuzEntry = useMemo(
    () => juzCards.find((entry) => entry.juz.juzNumber === activeJuzNumber) ?? null,
    [juzCards, activeJuzNumber]
  );

  const activeVerseKey = searchParams.get("verse");
  const selectedSlot = useMemo(
    () => findVerseSlotAcrossDataset(dataset, activeVerseKey),
    [dataset, activeVerseKey]
  );

  // The dashboard tab keeps this page mounted, so only record while a juz is open
  useRecordLastPage(activeJuzEntry ? selectedSlot?.pageNumber : null);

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

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true, state: window.history.state?.usr });
  };

  const handleBulkSelect = (keys: string[], status: MasteryLevel) => {
    onApplyBulkStatus(keys, status);
  };

  if (activeJuzEntry && activeSection) {
    const { juz, pagesInJuz, keys, agg } = activeJuzEntry;

    return (
      <div
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        onTouchStart={swipeHandlers.onTouchStart}
        onTouchEnd={swipeHandlers.onTouchEnd}
      >
        <DetailHeroHeader
          topLabel={activeSection.label}
          title={activeSection.title}
          subtitle={activeSection.subtitle}
          arabicLabel={activeSection.arabicLabel}
          agg={agg}
          quickLogMode={quickLogMode}
          onBack={backToMushaf}
          onStopPicking={toggleQuickLogMode}
          onOpenLog={() =>
            openLog({ scope: "juz", juzNumber: juz.juzNumber, onPickVerses: toggleQuickLogMode })
          }
          onOpenPageView={() =>
            focusedPageNumber
              ? navigate(getSectionReaderPath(activeSection, focusedPageNumber))
              : backToMushaf()
          }
          onApplyBulkStatus={(status) => handleBulkSelect(keys, status)}
        />

        {pagesInJuz.map((page) => (
          <PageSectionCard
            key={page.pageNumber}
            pageNumber={page.pageNumber}
            verses={page.verses}
            banners={page.banners}
            progressByVerse={progressByVerse}
            onOpenPage={() => navigate(getSectionReaderPath(activeSection, page.pageNumber))}
            onSelectVerse={(verseKey) => {
              setFocusedPageNumber(page.pageNumber);
              const next = new URLSearchParams(searchParams);
              next.set("juz", String(juz.juzNumber));
              next.set("verse", verseKey);
              setSearchParams(next, { state: VERSE_SHEET_STATE });
            }}
            onToggleQuickLog={
              quickLogMode
                ? (verseKey) => {
                    setFocusedPageNumber(page.pageNumber);
                    toggleVerse(verseKey);
                  }
                : undefined
            }
            onApplyBulkStatus={handleBulkSelect}
            onLogPage={() => openLog({ scope: "page", pageNumber: page.pageNumber })}
          />
        ))}

        <VerseStatusSheet
          verseSlot={selectedSlot}
          record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
          defaultAyatVisibility={defaultAyatVisibility}
          arabicScriptMode={arabicScriptMode}
          prevVerseKey={prevVerseKey}
          nextVerseKey={nextVerseKey}
          advanceToVerseKey={getNextKeyInList(keys, activeVerseKey)}
          onNavigateVerse={handleNavigateVerse}
          onSaveStatus={(verseKey, status, note) =>
            onSaveVerseStatus(verseKey, status, note, todayKey)
          }
        />
        <BackToTopButton />
      </div>
    );
  }

  return (
    <div className="progress-list">
      <QuranListSwitch active="/juz" />
      {juzCards.map(({ juz, agg }) => (
        <ProgressListRow
          key={juz.juzNumber}
          number={juz.juzNumber}
          title={`Juz' ${juz.juzNumber}`}
          meta={`${juz.surahRangeLabel.replace(/ \d+:\d+/g, "").replace(/ –$/, "")} · Page ${juz.startPage}`}
          agg={agg}
          onClick={() => navigate(getSectionReaderPath(getJuzSection(dataset, juz.juzNumber)))}
        />
      ))}
    </div>
  );
};
