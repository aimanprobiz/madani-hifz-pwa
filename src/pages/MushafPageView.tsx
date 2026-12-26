import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Bookmark } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type {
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
import { getSectionForPage } from "../domain/quranSection";
import type { DailyPlan } from "../types/plan";
import { listPlanItems } from "../domain/dailyPlan";
import { PlanDoneBar } from "../components/PlanDoneBar";
import { usePageSwipe } from "../hooks/usePageSwipe";
import { useSwipeBack } from "../hooks/useSwipeBack";
import { useRecordLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { readReaderOrigin } from "../hooks/useReaderOrigin";
import { ReadingBar } from "../components/ReadingBar";
import { ReaderBar } from "../components/ReaderBar";
import { LogKindPicker } from "../components/LogKindPicker";
import { ReaderMenu } from "../components/ReaderMenu";
import { MushafLinePage } from "../components/MushafLinePage";
import { VerseStatusSheet } from "../components/VerseStatusSheet";
import { VERSE_SHEET_STATE } from "../domain/verseNavigation";

interface MushafPageViewProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  plan: DailyPlan | null;
  readingTarget: number;
  defaultAyatVisibility: AyatVisibilityMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel) => void;
}

export const MushafPageView: React.FC<MushafPageViewProps> = ({
  dataset,
  progressByVerse,
  plan,
  readingTarget,
  defaultAyatVisibility,
  onSaveVerseStatus,
  onApplyBulkStatus,
}) => {
  const { pageNumber } = useParams<{ pageNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const todayKey = useTodayKey();

  const quickLogMode = searchParams.get("log") === "1";
  const [menuOpen, setMenuOpen] = useState(false);

  const { kind, kindLabel, loggedToday, newVerses, toggleVerse, logVerses, openLog, readingPage, setReadingPage } = usePracticeLog();

  const parsedPage = Math.min(604, Math.max(1, Number(pageNumber) || 1));
  const pageData = dataset.pages[parsedPage - 1] ?? dataset.pages[0];
  useRecordLastPage(pageData.pageNumber);

  // Sideways, the page scrolls, so each new page has to start from its first line
  const readerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    readerRef.current?.scrollTo(0, 0);
  }, [pageData.pageNumber]);

  const pageVerseKeys = useMemo(() => pageData.verses.map((v) => v.verseKey), [pageData.verses]);

  const loggedOnPage = pageVerseKeys.filter((k) => loggedToday.has(k)).length;

  const pageSurahLabel = useMemo(() => {
    const names = pageData.banners.map((b) => b.nameTransliterated);
    return names.length > 0 ? names.join(" · ") : `Page ${pageData.pageNumber}`;
  }, [pageData.banners, pageData.pageNumber]);

  const pageAggregate = useMemo(
    () => computeMasteryAggregate(pageVerseKeys, progressByVerse, newVerses),
    [pageVerseKeys, progressByVerse, newVerses]
  );

  const section = useMemo(
    () => getSectionForPage(dataset, pageData, searchParams),
    [dataset, pageData, searchParams]
  );
  const sectionAggregate = useMemo(
    () => computeMasteryAggregate(section.verseKeys, progressByVerse, newVerses),
    [section, progressByVerse, newVerses]
  );

  const isBookmarked = readingPage === pageData.pageNumber;

  // Only when the page was opened from the plan on Today
  const isFromPlan = searchParams.get("plan") === "1";
  const planItems = useMemo(
    () =>
      isFromPlan && plan?.dateKey === todayKey
        ? listPlanItems(dataset, plan).filter((item) => item.pageNumber === pageData.pageNumber)
        : [],
    [dataset, isFromPlan, pageData.pageNumber, plan, todayKey]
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

  // Swiping can lead to a verse on another page, so grading carries on through that page
  const advanceToVerseKey = useMemo(() => {
    const page = selectedSlot && dataset.pages[selectedSlot.pageNumber - 1];
    return page ? getNextKeyInList(page.verses.map((v) => v.verseKey), activeVerseKey) : null;
  }, [dataset, selectedSlot, activeVerseKey]);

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
      ref={readerRef}
      className="is-immersive-reader is-fullscreen-reader"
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
        pageNumber={pageData.pageNumber}
        menuOpen={menuOpen}
        isSheetOpen={Boolean(activeVerseKey)}
        onBack={() => navigate(readReaderOrigin())}
        onOpenMenu={() => setMenuOpen(true)}
      />

      <div className="reader-canvas">
        <MushafLinePage
          pageNumber={pageData.pageNumber}
          juzNumbers={pageData.juzNumbers}
          surahs={dataset.surahs}
          progressByVerse={progressByVerse}
          immersive
          onSelectVerse={handleOpenVerse}
          onToggleQuickLog={quickLogMode ? (verseKey) => toggleVerse(verseKey) : undefined}
          onOpenOverview={() => navigate(section.overviewPath)}
        />
      </div>

      {quickLogMode ? (
        <div className="reader-log-bar is-picking" data-no-page-swipe="true">
          <LogKindPicker compact />
          <button type="button" className="btn btn-primary" onClick={toggleQuickLogMode}>
            {loggedOnPage > 0 ? `Done (${loggedOnPage})` : "Done"}
          </button>
        </div>
      ) : planItems.length > 0 ? (
        <PlanDoneBar
          key={pageData.pageNumber}
          items={planItems}
          onFinish={() => navigate("/dashboard")}
        />
      ) : searchParams.get("read") === "1" ? (
        <ReadingBar
          page={pageData}
          dailyTarget={readingTarget}
          onNext={() =>
            pageData.pageNumber < 604 ? goToPage(pageData.pageNumber + 1) : navigate("/dashboard")
          }
        />
      ) : (
        <button
          type="button"
          className="reader-page-number"
          onClick={() => setMenuOpen(true)}
          aria-label={`Page ${pageData.pageNumber}, open page menu`}
        >
          {isBookmarked && <Bookmark size={13} fill="currentColor" aria-label="Reading bookmark" />}
          {pageData.pageNumber}
        </button>
      )}

      {menuOpen && !activeVerseKey && (
        <ReaderMenu
          pageNumber={pageData.pageNumber}
          section={section}
          sectionAggregate={sectionAggregate}
          summary={`${pageAggregate.gradedCount} of ${pageVerseKeys.length} verses graded`}
          quickLogMode={quickLogMode}
          verseCount={pageVerseKeys.length}
          gradedCount={pageAggregate.gradedCount}
          onClose={() => setMenuOpen(false)}
          onOpenOverview={() => navigate(section.overviewPath)}
          onJumpPage={goToPage}
          onToggleQuickLog={toggleQuickLogMode}
          logKindLabel={kindLabel}
          isBookmarked={isBookmarked}
          onToggleBookmark={() => setReadingPage(isBookmarked ? null : pageData.pageNumber)}
          isPageLogged={loggedOnPage === pageVerseKeys.length}
          onLogPage={() => {
            setMenuOpen(false);
            logVerses(pageVerseKeys, kind, `Page ${pageData.pageNumber} logged as ${kindLabel}`);
            goToPage(pageData.pageNumber + 1);
          }}
          onOpenLogOptions={() => {
            setMenuOpen(false);
            openLog({ scope: "page", pageNumber: pageData.pageNumber });
          }}
          onApplyBulkStatus={handleBulkPick}
        />
      )}

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        advanceToVerseKey={advanceToVerseKey}
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={(verseKey, status, note) =>
          onSaveVerseStatus(verseKey, status, note, todayKey)
        }
      />
    </div>
  );
};





