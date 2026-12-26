import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, CheckCheck, Layers, RotateCcw } from "lucide-react";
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
import { useSwipeBack } from "../hooks/useSwipeBack";
import { useRecordLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import { DetailHeroHeader } from "../components/DetailHeroHeader";
import { BackToTopButton } from "../components/BackToTopButton";
import { ProgressBar } from "../components/ProgressBar";
import { VerseBoxGrid } from "../components/VerseBoxGrid";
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
  const [openSectionPage, setOpenSectionPage] = useState<number | null>(null);

  const loggedTodaySet = useMemo(
    () => new Set(dailyLogsByDate[todayKey]?.loggedVerseKeys ?? []),
    [dailyLogsByDate, todayKey]
  );

  React.useEffect(() => {
    setFocusedPageNumber(null);
    setOpenSectionPage(null);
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

  const handleSectionBulkPick = (pKeys: string[], status: MasteryLevel) => {
    onApplyBulkStatus(pKeys, status, status === "unmemorized" ? undefined : todayKey);
    setOpenSectionPage(null);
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

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {pagesInJuz.map((page) => {
            const pKeys = page.verses.map((v) => v.verseKey);
            const pAgg = computeMasteryAggregate(pKeys, progressByVerse);
            const isSectionBulkOpen = openSectionPage === page.pageNumber;

            return (
              <div
                key={page.pageNumber}
                className="card ed-page-section"
                style={{ borderLeft: `4px solid ${pAgg.colorHex}` }}
              >
                <div className="row-between" style={{ marginBottom: "10px", gap: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                    <Layers size={16} style={{ color: pAgg.colorHex, flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: "15px" }}>Page {page.pageNumber}</strong>
                      <div style={{ fontSize: "11px" }} className="muted">
                        {page.banners.map((b) => b.nameTransliterated).join(", ")} · {page.verses.length} verses
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn ed-apply-all-btn"
                      onClick={() =>
                        setOpenSectionPage((prev) =>
                          prev === page.pageNumber ? null : page.pageNumber
                        )
                      }
                    >
                      <CheckCheck size={13} />
                      <span>Apply to All</span>
                    </button>

                    <span
                      className={`pill ${pAgg.completionPercent === 0 ? "ed-pct-pill" : ""}`}
                      style={{
                        color: pAgg.completionPercent === 0 ? "var(--text-muted)" : pAgg.colorHex,
                        border: `1px solid ${pAgg.borderHex}`,
                        background: pAgg.softBgHex,
                        fontSize: "11px",
                      }}
                    >
                      {pAgg.completionPercent}%
                    </span>
                  </div>
                </div>

                {isSectionBulkOpen && (
                  <div
                    style={{
                      marginBottom: "10px",
                      paddingTop: "10px",
                      borderTop: "1px solid var(--border-subtle)",
                      display: "grid",
                      gridTemplateColumns: "repeat(2, 1fr)",
                      gap: "8px",
                    }}
                  >
                    <button
                      type="button"
                      className="btn"
                      style={{ fontSize: "12px", borderColor: "var(--mastery-weak)", color: "var(--mastery-weak)" }}
                      onClick={() => handleSectionBulkPick(pKeys, "weak")}
                    >
                      Red (Weak)
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ fontSize: "12px", borderColor: "var(--mastery-shaky)", color: "var(--mastery-shaky)" }}
                      onClick={() => handleSectionBulkPick(pKeys, "shaky")}
                    >
                      Orange (Shaky)
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ fontSize: "12px", borderColor: "var(--mastery-solid)", color: "var(--mastery-solid)" }}
                      onClick={() => handleSectionBulkPick(pKeys, "solid")}
                    >
                      Green (Solid)
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ fontSize: "12px" }}
                      onClick={() => handleSectionBulkPick(pKeys, "unmemorized")}
                    >
                      <RotateCcw size={14} />
                      <span>Clear All</span>
                    </button>
                  </div>
                )}

                <div style={{ marginBottom: "10px" }}>
                  <ProgressBar
                    percent={pAgg.completionPercent}
                    colorHex={pAgg.colorHex}
                    height={6}
                    ariaLabel={`Page ${page.pageNumber} progress`}
                  />
                </div>

                <VerseBoxGrid
                  banners={[]}
                  verses={page.verses}
                  progressByVerse={progressByVerse}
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
                />
              </div>
            );
          })}
        </div>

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
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {juzCards.map(({ juz, pagesInJuz, agg }) => {
        const hasProgress = agg.memorizedCount > 0;
        const isComplete = agg.completionPercent === 100;
        const ringPct = hasProgress ? Math.max(8, agg.completionPercent) : 0;
        const ringColor = hasProgress ? agg.colorHex : "var(--aq-ring-track, var(--border-strong))";

        return (
          <button
            key={juz.juzNumber}
            type="button"
            className="surah-row-card"
            onClick={() => openFullScreenJuz(juz.juzNumber)}
          >
            <div className="surah-row-top">
              <div className="surah-row-left">
                <span
                  className={`surah-ring-badge ${hasProgress ? "" : "is-muted"}`}
                  style={
                    {
                      "--ring-pct": ringPct,
                      "--ring-color": ringColor,
                    } as React.CSSProperties
                  }
                >
                  <span className="surah-ring-number">{juz.juzNumber}</span>
                  {isComplete && (
                    <span className="surah-ring-check" aria-hidden="true">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </span>

                <div>
                  <div className="surah-row-title">Juz&apos; {juz.juzNumber}</div>
                  <div className="surah-row-meta">
                    {juz.surahRangeLabel} · Pages {juz.startPage}–{juz.endPage} ({pagesInJuz.length} pages) ·{" "}
                    {juz.totalVerses} verses
                  </div>
                </div>
              </div>

              <div className="surah-row-right">
                <span className="surah-row-arabic" lang="ar" dir="rtl">
                  جزء {juz.juzNumber}
                </span>
                <span
                  className="surah-row-pct"
                  style={{ color: hasProgress ? agg.colorHex : "var(--text-muted)" }}
                >
                  {agg.completionPercent}%
                </span>
              </div>
            </div>

            <div
              className="surah-row-track"
              role="progressbar"
              aria-label={`Juz ${juz.juzNumber} mastery progress`}
              aria-valuenow={agg.completionPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="surah-row-fill"
                style={{
                  width: `${agg.completionPercent}%`,
                  backgroundColor: hasProgress ? agg.colorHex : "transparent",
                }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
};
