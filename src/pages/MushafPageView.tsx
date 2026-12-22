import React, { useCallback, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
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
import { findVerseSlotAcrossDataset, getAdjacentVerseKey } from "../domain/verseNavigation";
import { usePageSwipe } from "../hooks/usePageSwipe";
import { useSwipeBack } from "../hooks/useSwipeBack";
import { useTodayKey } from "../hooks/useTodayKey";
import { ReaderTopBar } from "../components/ReaderTopBar";
import { ReaderFloatingDock } from "../components/ReaderFloatingDock";
import { VerseBoxGrid } from "../components/VerseBoxGrid";
import { MushafLinePage } from "../components/MushafLinePage";
import { VerseStatusSheet } from "../components/VerseStatusSheet";

interface MushafPageViewProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel, dateKey?: string) => void;
  onToggleQuickLog: (dateKey: string, verseKey: string, strength?: GradedMasteryLevel) => void;
}

export const MushafPageView: React.FC<MushafPageViewProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onApplyBulkStatus,
  onToggleQuickLog,
}) => {
  const { pageNumber } = useParams<{ pageNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const todayKey = useTodayKey();

  const quickLogMode = searchParams.get("log") === "1";
  const viewMode: "boxes" | "page" =
    searchParams.get("view") === "page" ? "page" : "boxes";

  const loggedTodaySet = useMemo(
    () => new Set(dailyLogsByDate[todayKey]?.loggedVerseKeys ?? []),
    [dailyLogsByDate, todayKey]
  );

  const parsedPage = Math.min(604, Math.max(1, Number(pageNumber) || 1));
  const pageData = dataset.pages[parsedPage - 1] ?? dataset.pages[0];
  const pageVerseKeys = useMemo(() => pageData.verses.map((v) => v.verseKey), [pageData.verses]);

  const pageAggregate = useMemo(
    () => computeMasteryAggregate(pageVerseKeys, progressByVerse),
    [pageVerseKeys, progressByVerse]
  );

  const activeVerseKey = searchParams.get("verse");
  const selectedSlot = useMemo(
    () => findVerseSlotAcrossDataset(dataset, activeVerseKey),
    [dataset, activeVerseKey]
  );

  const prevVerseKey = useMemo(
    () => (activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, -1) : null),
    [dataset, activeVerseKey]
  );
  const nextVerseKey = useMemo(
    () => (activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, 1) : null),
    [dataset, activeVerseKey]
  );

  const goToPage = useCallback(
    (targetPage: number) => {
      const clamped = Math.min(604, Math.max(1, targetPage));
      if (clamped === pageData.pageNumber) return;
      const next = new URLSearchParams(searchParams);
      next.delete("verse");
      const qs = next.toString();
      navigate(`/page/${clamped}${qs ? `?${qs}` : ""}`, { replace: true });
    },
    [navigate, pageData.pageNumber, searchParams]
  );

  const swipeBackHandlers = useSwipeBack(!activeVerseKey);
  const pageSwipeHandlers = usePageSwipe({
    disabled: Boolean(activeVerseKey),
    onSwipeLeft: () => goToPage(pageData.pageNumber + 1),
    onSwipeRight: () => goToPage(pageData.pageNumber - 1),
  });

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/surahs");
    }
  };

  const setViewMode = (nextMode: "boxes" | "page") => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextMode === "page") next.set("view", "page");
        else next.delete("view");
        return next;
      },
      { replace: true }
    );
  };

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
    const next = new URLSearchParams(searchParams);
    next.set("verse", verseKey);
    setSearchParams(next);
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true });
  };

  const handleBulkPick = (status: MasteryLevel) => {
    onApplyBulkStatus(pageVerseKeys, status, status === "unmemorized" ? undefined : todayKey);
  };

  return (
    <div
      className="is-immersive-reader"
      onTouchStart={(e) => {
        swipeBackHandlers.onTouchStart(e);
        pageSwipeHandlers.onTouchStart(e);
      }}
      onTouchMove={pageSwipeHandlers.onTouchMove}
      onTouchEnd={(e) => {
        swipeBackHandlers.onTouchEnd(e);
        pageSwipeHandlers.onTouchEnd(e);
      }}
      onTouchCancel={pageSwipeHandlers.onTouchCancel}
    >
      <ReaderTopBar
        pageNumber={pageData.pageNumber}
        juzNumbers={pageData.juzNumbers}
        agg={pageAggregate}
        viewMode={viewMode}
        onBack={handleBack}
        onChangeViewMode={setViewMode}
        onApplyBulkStatus={handleBulkPick}
      />

      <div className={`reader-canvas ${viewMode === "boxes" ? "is-boxes-mode" : ""}`}>
        {viewMode === "page" ? (
          <MushafLinePage
            pageNumber={pageData.pageNumber}
            juzNumbers={pageData.juzNumbers}
            surahs={dataset.surahs}
            progressByVerse={progressByVerse}
            arabicScriptMode={arabicScriptMode}
            loggedTodaySet={quickLogMode ? loggedTodaySet : undefined}
            immersive
            onSelectVerse={handleOpenVerse}
            onToggleQuickLog={
              quickLogMode
                ? (verseKey) => onToggleQuickLog(todayKey, verseKey, "weak")
                : undefined
            }
            onSwitchToBoxes={() => setViewMode("boxes")}
          />
        ) : (
          <VerseBoxGrid
            banners={pageData.banners}
            verses={pageData.verses}
            progressByVerse={progressByVerse}
            onSelectVerse={handleOpenVerse}
            loggedTodaySet={quickLogMode ? loggedTodaySet : undefined}
            onToggleQuickLog={
              quickLogMode
                ? (verseKey) => onToggleQuickLog(todayKey, verseKey, "weak")
                : undefined
            }
          />
        )}
      </div>

      <ReaderFloatingDock
        pageNumber={pageData.pageNumber}
        quickLogMode={quickLogMode}
        onToggleQuickLog={toggleQuickLogMode}
      />

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        arabicScriptMode={arabicScriptMode}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={(verseKey, status, note) =>
          onSaveVerseStatus(verseKey, status, note, todayKey)
        }
      />
    </div>
  );
};
