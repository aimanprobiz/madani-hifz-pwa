import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CheckCheck, SlidersHorizontal } from "lucide-react";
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
import { usePageSwipe } from "../hooks/usePageSwipe";
import { useSwipeBack } from "../hooks/useSwipeBack";
import { useRecordLastPage } from "../hooks/useLastPage";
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
  onApplyBulkDailyLog?: (dateKey: string, verseKeys: string[], mode: "log" | "clear") => void;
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
  onApplyBulkDailyLog,
}) => {
  const { pageNumber } = useParams<{ pageNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const todayKey = useTodayKey();

  const quickLogMode = searchParams.get("log") === "1";
  const viewMode: "boxes" | "page" =
    searchParams.get("view") === "boxes" ? "boxes" : "page";

  const [hudOpen, setHudOpen] = useState(false);

  const loggedTodaySet = useMemo(
    () => new Set(dailyLogsByDate[todayKey]?.loggedVerseKeys ?? []),
    [dailyLogsByDate, todayKey]
  );

  const parsedPage = Math.min(604, Math.max(1, Number(pageNumber) || 1));
  const pageData = dataset.pages[parsedPage - 1] ?? dataset.pages[0];
  useRecordLastPage(pageData.pageNumber);
  const pageVerseKeys = useMemo(() => pageData.verses.map((v) => v.verseKey), [pageData.verses]);

  const allLoggedToday = useMemo(
    () => pageVerseKeys.length > 0 && pageVerseKeys.every((k) => loggedTodaySet.has(k)),
    [pageVerseKeys, loggedTodaySet]
  );

  const handleToggleLogAll = useCallback(() => {
    if (!onApplyBulkDailyLog || pageVerseKeys.length === 0) return;
    onApplyBulkDailyLog(todayKey, pageVerseKeys, allLoggedToday ? "clear" : "log");
  }, [onApplyBulkDailyLog, todayKey, pageVerseKeys, allLoggedToday]);

  const pageSurahLabel = useMemo(() => {
    const names = pageData.banners.map((b) => b.nameTransliterated);
    return names.length > 0 ? names.join(" · ") : `Page ${pageData.pageNumber}`;
  }, [pageData.banners, pageData.pageNumber]);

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

  // Auto-hide HUD when turning pages or opening the verse grading sheet
  useEffect(() => {
    setHudOpen(false);
  }, [pageData.pageNumber]);

  useEffect(() => {
    if (activeVerseKey) {
      setHudOpen(false);
    }
  }, [activeVerseKey]);

  const goToPage = useCallback(
    (targetPage: number) => {
      const clamped = Math.min(604, Math.max(1, targetPage));
      if (clamped === pageData.pageNumber) return;
      setHudOpen(false);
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
    onSwipeLeft: () => goToPage(pageData.pageNumber - 1),
    onSwipeRight: () => goToPage(pageData.pageNumber + 1),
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
        if (nextMode === "boxes") next.set("view", "boxes");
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

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        ".mushaf-word-btn, .mushaf-ayah-end, .verse-box, .log-eye-chip, button, input, [data-no-page-swipe='true']"
      )
    ) {
      return;
    }
    setHudOpen((prev) => !prev);
  };

  return (
    <div
      className={`is-immersive-reader ${
        viewMode === "page" ? "is-fullscreen-reader" : "is-fullscreen-boxes"
      }`}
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
      <div
        className="reader-ambient-top"
        onClick={() => setHudOpen((prev) => !prev)}
      >
        <span className="reader-ambient-top-meta is-left">Juz&apos; {pageData.juzNumbers.join(", ")} · {pageAggregate.completionPercent}%</span>
        <div className="reader-center-controls" data-no-page-swipe="true">
          <button
            type="button"
            className={`reader-controls-pill-btn ${hudOpen ? "is-active" : ""}`}
            data-no-page-swipe="true"
            aria-label={hudOpen ? "Hide reader controls" : "Show reader controls"}
            aria-expanded={hudOpen}
            onClick={(e) => {
              e.stopPropagation();
              setHudOpen((prev) => !prev);
            }}
          >
            <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
            {quickLogMode && (
              <span className="reader-controls-pill-dot" aria-hidden="true" />
            )}
          </button>

          {quickLogMode && onApplyBulkDailyLog && (
            <button
              type="button"
              className={`reader-controls-pill-btn ${allLoggedToday ? "is-log-all-active" : ""}`}
              data-no-page-swipe="true"
              aria-pressed={allLoggedToday}
              aria-label={
                allLoggedToday
                  ? "Unlog all verses on this page for today"
                  : "Log all verses on this page for today"
              }
              title={allLoggedToday ? "Unlog all today" : "Log all today"}
              onClick={(e) => {
                e.stopPropagation();
                handleToggleLogAll();
              }}
            >
              <CheckCheck size={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>
        <span className="reader-ambient-top-meta is-right">{pageSurahLabel}</span>
      </div>

      <ReaderTopBar
        open={hudOpen}
        pageNumber={pageData.pageNumber}
        juzNumbers={pageData.juzNumbers}
        agg={pageAggregate}
        viewMode={viewMode}
        onBack={handleBack}
        onClose={() => setHudOpen(false)}
        onChangeViewMode={setViewMode}
        onApplyBulkStatus={handleBulkPick}
      />

      <div
        className={`reader-canvas ${viewMode === "boxes" ? "is-boxes-mode" : ""}`}
        onClick={handleCanvasClick}
      >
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

      <div
        className="reader-ambient-bottom"
        role="button"
        tabIndex={0}
        aria-label={hudOpen ? "Hide reader controls" : "Show reader controls"}
        onClick={() => setHudOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setHudOpen((prev) => !prev);
          }
        }}
      >
        · {pageData.pageNumber} ·
      </div>

      <ReaderFloatingDock
        open={hudOpen}
        pageNumber={pageData.pageNumber}
        quickLogMode={quickLogMode}
        onToggleQuickLog={toggleQuickLogMode}
        onJumpPage={goToPage}
      />

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        arabicScriptMode={arabicScriptMode}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        advanceToVerseKey={getNextKeyInList(pageVerseKeys, activeVerseKey)}
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={(verseKey, status, note) =>
          onSaveVerseStatus(verseKey, status, note, todayKey)
        }
      />
    </div>
  );
};





