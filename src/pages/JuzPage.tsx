import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  GradedMasteryLevel,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import {
  findVerseSlotAcrossDataset,
  getAdjacentVerseKey,
  getNextKeyInList,
} from "../domain/verseNavigation";
import {
  filterByNumber,
  isNumberSearch,
  matchesSurahName,
  normalizeSearch,
} from "../domain/listSearch";
import { useSwipeBack } from "../hooks/useSwipeBack";
import { useRecordLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import { DetailHeroHeader } from "../components/DetailHeroHeader";
import { BackToTopButton } from "../components/BackToTopButton";
import { ListSearch } from "../components/ListSearch";
import { ProgressListRow } from "../components/ProgressListRow";
import { PageSectionCard } from "../components/PageSectionCard";
import { VerseStatusSheet } from "../components/VerseStatusSheet";
import { VERSE_SHEET_STATE } from "../domain/verseNavigation";

interface JuzPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel, dateKey?: string) => void;
  onToggleQuickLog: (dateKey: string, verseKey: string, strength?: GradedMasteryLevel) => void;
}

export const JuzPage: React.FC<JuzPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onApplyBulkStatus,
  onToggleQuickLog,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayKey = useTodayKey();

  const selectedJuzParam = searchParams.get("juz");
  const activeJuzNumber = selectedJuzParam ? Number(selectedJuzParam) : null;
  const quickLogMode = searchParams.get("log") === "1";
  const [focusedPageNumber, setFocusedPageNumber] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const loggedTodaySet = useMemo(
    () => new Set(dailyLogsByDate[todayKey]?.loggedVerseKeys ?? []),
    [dailyLogsByDate, todayKey]
  );

  React.useEffect(() => {
    setFocusedPageNumber(null);
  }, [activeJuzNumber]);
  const swipeHandlers = useSwipeBack(activeJuzNumber !== null, () => navigate("/juz"));

  const juzCards = useMemo(() => {
    return dataset.juzList.map((juz) => {
      const pagesInJuz = dataset.pages.filter(
        (p) => p.pageNumber >= juz.startPage && p.pageNumber <= juz.endPage
      );
      const keys: string[] = [];
      for (const page of pagesInJuz) {
        for (const v of page.verses) keys.push(v.verseKey);
      }
      const agg = computeMasteryAggregate(keys, progressByVerse);
      return { juz, pagesInJuz, keys, agg };
    });
  }, [dataset.juzList, dataset.pages, progressByVerse]);

  const visibleJuzCards = useMemo(() => {
    const query = normalizeSearch(search).replace(/^juz(?=\d)/, "");
    if (!query) return juzCards.map((card) => ({ ...card, foundSurahs: "" }));
    if (isNumberSearch(query)) {
      return filterByNumber(juzCards, query, (c) => c.juz.juzNumber).map((card) => ({
        ...card,
        foundSurahs: "",
      }));
    }
    const surahs = dataset.surahs.filter((surah) => matchesSurahName(surah, query));
    return juzCards
      .map((card) => ({
        ...card,
        foundSurahs: surahs
          .filter((surah) => surah.juzNumbers.includes(card.juz.juzNumber))
          .map((surah) => surah.nameTransliterated)
          .join(", "),
      }))
      .filter((card) => card.foundSurahs);
  }, [juzCards, dataset.surahs, search]);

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

  const openFullScreenJuz = (juzNumber: number) => {
    setSearchParams({ juz: String(juzNumber) });
  };

  const closeFullScreenJuz = () => {
    navigate("/juz");
  };

  const handleBulkSelect = (keys: string[], status: MasteryLevel) => {
    onApplyBulkStatus(keys, status, status === "unmemorized" ? undefined : todayKey);
  };

  if (activeJuzEntry) {
    const { juz, pagesInJuz, keys, agg } = activeJuzEntry;

    return (
      <div
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        onTouchStart={swipeHandlers.onTouchStart}
        onTouchEnd={swipeHandlers.onTouchEnd}
      >
        <DetailHeroHeader
          topLabel={`Juz' ${juz.juzNumber}`}
          title={`Juz' ${juz.juzNumber}`}
          subtitle={`${juz.surahRangeLabel} · Pages ${juz.startPage}–${juz.endPage}`}
          arabicLabel={`جزء ${juz.juzNumber}`}
          agg={agg}
          quickLogMode={quickLogMode}
          pageViewAriaLabel={`Open Page View for Page ${focusedPageNumber ?? juz.startPage}`}
          onBack={closeFullScreenJuz}
          onToggleQuickLog={toggleQuickLogMode}
          onOpenPageView={() => navigate(`/page/${focusedPageNumber ?? juz.startPage}`)}
          onApplyBulkStatus={(status) => handleBulkSelect(keys, status)}
        />

        {pagesInJuz.map((page) => (
          <PageSectionCard
            key={page.pageNumber}
            pageNumber={page.pageNumber}
            verses={page.verses}
            banners={page.banners}
            progressByVerse={progressByVerse}
            onOpenPage={() => navigate(`/page/${page.pageNumber}`)}
            onSelectVerse={(verseKey) => {
              setFocusedPageNumber(page.pageNumber);
              const next = new URLSearchParams(searchParams);
              next.set("juz", String(juz.juzNumber));
              next.set("verse", verseKey);
              setSearchParams(next, { state: VERSE_SHEET_STATE });
            }}
            loggedTodaySet={quickLogMode ? loggedTodaySet : undefined}
            onToggleQuickLog={
              quickLogMode
                ? (verseKey) => {
                    setFocusedPageNumber(page.pageNumber);
                    onToggleQuickLog(todayKey, verseKey, "weak");
                  }
                : undefined
            }
            onApplyBulkStatus={handleBulkSelect}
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
      <ListSearch
        value={search}
        placeholder="Juz' number, surah or page"
        resultCount={visibleJuzCards.length}
        onChange={setSearch}
      />
      {visibleJuzCards.map(({ juz, agg, foundSurahs }) => (
        <ProgressListRow
          key={juz.juzNumber}
          number={juz.juzNumber}
          title={`Juz' ${juz.juzNumber}`}
          meta={
            foundSurahs
              ? `Includes ${foundSurahs}`
              : `${juz.surahRangeLabel.replace(/ \d+:\d+/g, "").replace(/ –$/, "")} · Page ${juz.startPage}`
          }
          agg={agg}
          onClick={() => openFullScreenJuz(juz.juzNumber)}
        />
      ))}
    </div>
  );
};
