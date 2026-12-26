import React, { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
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
import { usePracticeLog } from "../hooks/usePracticeLog";
import { readReaderOrigin } from "../hooks/useReaderOrigin";
import { ReaderBar } from "../components/ReaderBar";
import { LogKindPicker } from "../components/LogKindPicker";
import { ReaderMenu } from "../components/ReaderMenu";
import { VerseBoxGrid } from "../components/VerseBoxGrid";
import { MushafLinePage } from "../components/MushafLinePage";
import { VerseStatusSheet } from "../components/VerseStatusSheet";
import { VERSE_SHEET_STATE } from "../domain/verseNavigation";

interface MushafPageViewProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel) => void;
}

export const MushafPageView: React.FC<MushafPageViewProps> = ({
  dataset,
  progressByVerse,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onApplyBulkStatus,
}) => {
  const { pageNumber } = useParams<{ pageNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const todayKey = useTodayKey();

  const quickLogMode = searchParams.get("log") === "1";
  const viewMode: "boxes" | "page" =
    searchParams.get("view") === "boxes" ? "boxes" : "page";

  const [menuOpen, setMenuOpen] = useState(false);

  const { loggedToday, toggleVerse, openLog } = usePracticeLog();

  const parsedPage = Math.min(604, Math.max(1, Number(pageNumber) || 1));
  const pageData = dataset.pages[parsedPage - 1] ?? dataset.pages[0];
  useRecordLastPage(pageData.pageNumber);
  const pageVerseKeys = useMemo(() => pageData.verses.map((v) => v.verseKey), [pageData.verses]);

  const loggedOnPage = pageVerseKeys.filter((k) => loggedToday.has(k)).length;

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

  const swipeBackHandlers = useSwipeBack(!activeVerseKey && !menuOpen, () => navigate(readReaderOrigin()));
  const pageSwipeHandlers = usePageSwipe({
    disabled: Boolean(activeVerseKey) || menuOpen,
    onSwipeLeft: () => goToPage(pageData.pageNumber - 1),
    onSwipeRight: () => goToPage(pageData.pageNumber + 1),
  });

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
    setSearchParams(next, { state: VERSE_SHEET_STATE });
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true, state: window.history.state?.usr });
  };

  const handleBulkPick = (status: MasteryLevel) => {
    onApplyBulkStatus(pageVerseKeys, status);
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
      <ReaderBar
        title={pageSurahLabel}
        subtitle={`Juz' ${pageData.juzNumbers.join(", ")} · ${pageAggregate.completionPercent}% memorized`}
        menuOpen={menuOpen}
        onBack={() => navigate(readReaderOrigin())}
        onOpenMenu={() => setMenuOpen(true)}
      />

      <div className={`reader-canvas ${viewMode === "boxes" ? "is-boxes-mode" : ""}`}>
        {viewMode === "page" ? (
          <MushafLinePage
            pageNumber={pageData.pageNumber}
            juzNumbers={pageData.juzNumbers}
            surahs={dataset.surahs}
            progressByVerse={progressByVerse}
            arabicScriptMode={arabicScriptMode}
            loggedTodaySet={quickLogMode ? loggedToday : undefined}
            immersive
            onSelectVerse={handleOpenVerse}
            onToggleQuickLog={
              quickLogMode
                ? (verseKey) => toggleVerse(verseKey)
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
            loggedTodaySet={quickLogMode ? loggedToday : undefined}
            onToggleQuickLog={
              quickLogMode
                ? (verseKey) => toggleVerse(verseKey)
                : undefined
            }
          />
        )}
      </div>

      {quickLogMode ? (
        <div className="reader-log-bar" data-no-page-swipe="true">
          <LogKindPicker compact />
          <button type="button" className="btn btn-primary" onClick={toggleQuickLogMode}>
            {loggedOnPage > 0 ? `Done (${loggedOnPage})` : "Done"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="reader-page-number"
          onClick={() => setMenuOpen(true)}
          aria-label={`Page ${pageData.pageNumber}, open page menu`}
        >
          {pageData.pageNumber}
        </button>
      )}

      {menuOpen && !activeVerseKey && (
        <ReaderMenu
          pageNumber={pageData.pageNumber}
          summary={`${pageSurahLabel} · ${pageAggregate.memorizedCount} of ${pageVerseKeys.length} verses graded`}
          viewMode={viewMode}
          quickLogMode={quickLogMode}
          verseCount={pageVerseKeys.length}
          gradedCount={pageAggregate.memorizedCount}
          onClose={() => setMenuOpen(false)}
          onGoTo={navigate}
          onJumpPage={goToPage}
          onToggleQuickLog={toggleQuickLogMode}
          onLogPage={() => {
            setMenuOpen(false);
            openLog({ scope: "page", pageNumber: pageData.pageNumber });
          }}
          onApplyBulkStatus={handleBulkPick}
          onChangeViewMode={setViewMode}
        />
      )}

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





