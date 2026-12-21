import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CalendarCheck, Check, CheckCheck, RotateCcw } from "lucide-react";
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
import { useSwipeBack } from "../hooks/useSwipeBack";
import { useTodayKey } from "../hooks/useTodayKey";
import { ProgressBar } from "../components/ProgressBar";
import { VerseBoxGrid } from "../components/VerseBoxGrid";
import { VerseStatusSheet } from "../components/VerseStatusSheet";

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
  const [bulkOpen, setBulkOpen] = useState(false);

  const selectedJuzParam = searchParams.get("juz");
  const activeJuzNumber = selectedJuzParam ? Number(selectedJuzParam) : null;
  const quickLogMode = searchParams.get("log") === "1";
  const [focusedPageNumber, setFocusedPageNumber] = useState<number | null>(null);

  const loggedTodaySet = useMemo(
    () => new Set(dailyLogsByDate[todayKey]?.loggedVerseKeys ?? []),
    [dailyLogsByDate, todayKey]
  );

  React.useEffect(() => {
    setFocusedPageNumber(null);
  }, [activeJuzNumber]);
  const swipeHandlers = useSwipeBack(activeJuzNumber !== null);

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
    setSearchParams(next, { replace: true });
  };

  const openFullScreenJuz = (juzNumber: number) => {
    setBulkOpen(false);
    setSearchParams({ juz: String(juzNumber) });
  };

  const closeFullScreenJuz = () => {
    setBulkOpen(false);
    navigate(-1);
  };

  const handleBulkSelect = (keys: string[], status: MasteryLevel) => {
    onApplyBulkStatus(keys, status, status === "unmemorized" ? undefined : todayKey);
    setBulkOpen(false);
  };

  if (activeJuzEntry) {
    const { juz, pagesInJuz, keys, agg } = activeJuzEntry;

    return (
      <div
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        onTouchStart={swipeHandlers.onTouchStart}
        onTouchEnd={swipeHandlers.onTouchEnd}
      >
        <div className="row-between" style={{ gap: "6px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn ed-apply-all-btn"
            style={{ minHeight: "38px", padding: "6px 12px", fontSize: "12px" }}
            onClick={closeFullScreenJuz}
          >
            <ArrowLeft size={15} />
            <span>All Juz&apos;</span>
          </button>

          <button
            type="button"
            className={`btn ed-apply-all-btn ${quickLogMode ? "btn-primary" : ""}`}
            style={{ minHeight: "38px", padding: "6px 12px", fontSize: "12px" }}
            aria-pressed={quickLogMode}
            onClick={toggleQuickLogMode}
          >
            <CalendarCheck size={15} />
            <span>{quickLogMode ? "Quick Log" : "Log Today"}</span>
          </button>

          <button
            type="button"
            className="btn ed-apply-all-btn"
            style={{ minHeight: "38px", padding: "6px 12px", fontSize: "12px" }}
            onClick={() => navigate(`/page/${focusedPageNumber ?? juz.startPage}`)}
            aria-label={`Open Page View for Page ${focusedPageNumber ?? juz.startPage}`}
          >
            <BookOpen size={15} />
            <span>Page View</span>
          </button>

          <button
            type="button"
            className="btn ed-apply-all-btn"
            style={{ minHeight: "38px", padding: "6px 12px", fontSize: "12px" }}
            onClick={() => setBulkOpen((prev) => !prev)}
          >
            <CheckCheck size={15} />
            <span>Apply to All</span>
          </button>
        </div>

        <div className="card ed-page-section" style={{ borderTop: `4px solid ${agg.colorHex}` }}>
          <div className="row-between" style={{ marginBottom: "8px" }}>
            <div>
              <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>
                Juz&apos; {juz.juzNumber} Progress
              </h1>
              <div style={{ fontSize: "12px" }} className="muted">
                {juz.surahRangeLabel} · Pages {juz.startPage}–{juz.endPage}
                {quickLogMode && ` · Auto-logging to ${todayKey}`}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "18px", fontWeight: 800, color: agg.colorHex }}>
                {agg.completionPercent}%
              </div>
              <div style={{ fontSize: "11px" }} className="muted">
                {agg.memorizedCount} / {agg.totalVerses} verses
              </div>
            </div>
          </div>

          <ProgressBar
            percent={agg.completionPercent}
            colorHex={agg.colorHex}
            height={9}
            ariaLabel={`Juz ${juz.juzNumber} full progress`}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "8px",
              marginTop: "12px",
              fontSize: "12px",
            }}
          >
            <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
              <div className="muted">Weak</div>
              <strong style={{ color: "var(--mastery-weak)" }}>{agg.weakCount}</strong>
            </div>
            <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
              <div className="muted">Shaky</div>
              <strong style={{ color: "var(--mastery-shaky)" }}>{agg.shakyCount}</strong>
            </div>
            <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
              <div className="muted">Solid</div>
              <strong style={{ color: "var(--mastery-solid)" }}>{agg.solidCount}</strong>
            </div>
          </div>

          {bulkOpen && (
            <div
              style={{
                marginTop: "12px",
                paddingTop: "12px",
                borderTop: "1px solid var(--border-subtle)",
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: "8px",
              }}
            >
              <button
                type="button"
                className="btn ed-apply-all-btn"
                style={{ fontSize: "12px", borderColor: "var(--mastery-weak)", color: "var(--mastery-weak)" }}
                onClick={() => handleBulkSelect(keys, "weak")}
              >
                Red (Weak)
              </button>
              <button
                type="button"
                className="btn ed-apply-all-btn"
                style={{ fontSize: "12px", borderColor: "var(--mastery-shaky)", color: "var(--mastery-shaky)" }}
                onClick={() => handleBulkSelect(keys, "shaky")}
              >
                Orange (Shaky)
              </button>
              <button
                type="button"
                className="btn ed-apply-all-btn"
                style={{ fontSize: "12px", borderColor: "var(--mastery-solid)", color: "var(--mastery-solid)" }}
                onClick={() => handleBulkSelect(keys, "solid")}
              >
                Green (Solid)
              </button>
              <button
                type="button"
                className="btn ed-apply-all-btn"
                style={{ fontSize: "12px" }}
                onClick={() => handleBulkSelect(keys, "unmemorized")}
              >
                <RotateCcw size={14} />
                <span>Clear All</span>
              </button>
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {pagesInJuz.map((page) => {
            const pKeys = page.verses.map((v) => v.verseKey);
            const pAgg = computeMasteryAggregate(pKeys, progressByVerse);

            return (
              <div
                key={page.pageNumber}
                className="card ed-page-section"
                style={{ borderLeft: `4px solid ${pAgg.colorHex}` }}
              >
                <div className="row-between" style={{ marginBottom: "8px" }}>
                  <div>
                    <strong style={{ fontSize: "14px" }}>Page {page.pageNumber}</strong>
                    <span style={{ fontSize: "11px", marginLeft: "8px" }} className="muted">
                      {page.banners.map((b) => b.nameTransliterated).join(", ")}
                    </span>
                  </div>
                </div>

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
                    setSearchParams(next);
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
          onNavigateVerse={handleNavigateVerse}
          onSaveStatus={(verseKey, status, note) =>
            onSaveVerseStatus(verseKey, status, note, todayKey)
          }
        />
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

