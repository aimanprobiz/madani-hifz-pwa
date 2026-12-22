import React, { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  CalendarCheck,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Grid,
  RotateCcw,
} from "lucide-react";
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
  const swipeHandlers = useSwipeBack(true);
  const [bulkOpen, setBulkOpen] = useState(false);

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

  const goToPage = (targetPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.delete("verse");
    const qs = next.toString();
    navigate(`/page/${targetPage}${qs ? `?${qs}` : ""}`);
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
    setBulkOpen(false);
  };

  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: "14px" }}
      onTouchStart={swipeHandlers.onTouchStart}
      onTouchEnd={swipeHandlers.onTouchEnd}
    >
      <div className="card">
        <div className="row-between" style={{ marginBottom: "8px", flexWrap: "wrap", gap: "8px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Grid size={18} style={{ color: pageAggregate.colorHex }} />
            <div>
              <h1 style={{ margin: 0, fontSize: "18px", fontWeight: 700 }}>
                Page {pageData.pageNumber}{" "}
                <span className="muted" style={{ fontSize: "13px" }}>
                  / 604
                </span>
              </h1>
              <div style={{ fontSize: "12px" }} className="muted">
                Madani 1440 · Juz&apos; {pageData.juzNumbers.join(", ")} · {pageData.verses.length}{" "}
                verses
                {quickLogMode && ` · Auto-logging to ${todayKey}`}
              </div>
            </div>
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <div className="mushaf-view-toggle" role="group" aria-label="Page display mode">
              <button
                type="button"
                className={`mushaf-view-toggle-btn ${viewMode === "boxes" ? "is-active" : ""}`}
                aria-pressed={viewMode === "boxes"}
                onClick={() => setViewMode("boxes")}
              >
                <Grid size={13} />
                <span>Boxes</span>
              </button>
              <button
                type="button"
                className={`mushaf-view-toggle-btn ${viewMode === "page" ? "is-active" : ""}`}
                aria-pressed={viewMode === "page"}
                onClick={() => setViewMode("page")}
              >
                <BookOpen size={13} />
                <span>Page</span>
              </button>
            </div>

            <span
              className="pill"
              style={{
                color: pageAggregate.colorHex,
                border: `1px solid ${pageAggregate.borderHex}`,
                background: pageAggregate.softBgHex,
              }}
            >
              {pageAggregate.completionPercent}%
            </span>
          </div>
        </div>

        <ProgressBar
          percent={pageAggregate.completionPercent}
          colorHex={pageAggregate.colorHex}
          height={8}
          ariaLabel={`Page ${pageData.pageNumber} mastery progress`}
        />

        <div className="row-between" style={{ marginTop: "12px", gap: "6px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn"
            style={{ minHeight: "38px", fontSize: "12px" }}
            disabled={pageData.pageNumber <= 1}
            onClick={() => goToPage(Math.max(1, pageData.pageNumber - 1))}
          >
            <ChevronLeft size={15} />
            <span>Prev</span>
          </button>

          <button
            type="button"
            className={`btn ${quickLogMode ? "btn-primary" : ""}`}
            style={{ minHeight: "38px", fontSize: "12px" }}
            aria-pressed={quickLogMode}
            onClick={toggleQuickLogMode}
          >
            <CalendarCheck size={15} />
            <span>{quickLogMode ? "Quick Log" : "Log Today"}</span>
          </button>

          <button
            type="button"
            className="btn"
            style={{ minHeight: "38px", fontSize: "12px" }}
            onClick={() => setBulkOpen((prev) => !prev)}
          >
            <CheckCheck size={15} />
            <span>Apply to All</span>
          </button>

          <button
            type="button"
            className="btn"
            style={{ minHeight: "38px", fontSize: "12px" }}
            disabled={pageData.pageNumber >= 604}
            onClick={() => goToPage(Math.min(604, pageData.pageNumber + 1))}
          >
            <span>Next</span>
            <ChevronRight size={15} />
          </button>
        </div>

        {bulkOpen && (
          <div
            style={{
              marginTop: "10px",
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
              style={{
                fontSize: "12px",
                borderColor: "var(--mastery-weak)",
                color: "var(--mastery-weak)",
              }}
              onClick={() => handleBulkPick("weak")}
            >
              Red (Weak)
            </button>
            <button
              type="button"
              className="btn"
              style={{
                fontSize: "12px",
                borderColor: "var(--mastery-shaky)",
                color: "var(--mastery-shaky)",
              }}
              onClick={() => handleBulkPick("shaky")}
            >
              Orange (Shaky)
            </button>
            <button
              type="button"
              className="btn"
              style={{
                fontSize: "12px",
                borderColor: "var(--mastery-solid)",
                color: "var(--mastery-solid)",
              }}
              onClick={() => handleBulkPick("solid")}
            >
              Green (Solid)
            </button>
            <button
              type="button"
              className="btn"
              style={{ fontSize: "12px" }}
              onClick={() => handleBulkPick("unmemorized")}
            >
              <RotateCcw size={14} />
              <span>Clear All</span>
            </button>
          </div>
        )}
      </div>

      {viewMode === "page" ? (
        <MushafLinePage
          pageNumber={pageData.pageNumber}
          juzNumbers={pageData.juzNumbers}
          surahs={dataset.surahs}
          progressByVerse={progressByVerse}
          arabicScriptMode={arabicScriptMode}
          loggedTodaySet={quickLogMode ? loggedTodaySet : undefined}
          onSelectVerse={handleOpenVerse}
          onToggleQuickLog={
            quickLogMode
              ? (verseKey) => onToggleQuickLog(todayKey, verseKey, "weak")
              : undefined
          }
          onSwitchToBoxes={() => setViewMode("boxes")}
        />
      ) : (
        <div className="card">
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
        </div>
      )}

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
