import React, { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BookOpen, ChevronRight, RefreshCw } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import { computePageMastery, formatOneDecimal } from "../domain/pageMastery";
import { computeReviewSummary } from "../domain/reviewSummary";
import { computeStreakMetrics } from "../domain/streakMetrics";
import { parseDateKey } from "../domain/dailyLogRollup";
import { readLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import { findVerseSlotAcrossDataset, getAdjacentVerseKey } from "../domain/verseNavigation";
import { MemorizationCalendar } from "../components/MemorizationCalendar";
import { StreakGoalCard } from "../components/StreakGoalCard";
import { VerseStatusSheet } from "../components/VerseStatusSheet";
import { VERSE_SHEET_STATE } from "../domain/verseNavigation";

interface DashboardPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onSaveDailyNote: (dateKey: string, note: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onSaveDailyNote,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const todayKey = useTodayKey();
  const selectedDateKey = searchParams.get("date") || todayKey;

  const quranMastery = useMemo(
    () => computePageMastery(dataset.pages, progressByVerse),
    [dataset.pages, progressByVerse]
  );

  const lastPageNumber = readLastPage();
  const lastPageSurah = useMemo(() => {
    const surahNumber = lastPageNumber
      ? dataset.pages[lastPageNumber - 1]?.verses[0]?.surahNumber
      : undefined;
    return dataset.surahs.find((s) => s.number === surahNumber)?.nameTransliterated;
  }, [dataset.pages, dataset.surahs, lastPageNumber]);

  const reviewSummary = useMemo(
    () => computeReviewSummary(progressByVerse, todayKey),
    [progressByVerse, todayKey]
  );

  const streakMetrics = useMemo(
    () => computeStreakMetrics(dailyLogsByDate, 10),
    [dailyLogsByDate]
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

  const handleSelectDate = (dateKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("date", dateKey);
    setSearchParams(next, { replace: true });
  };

  const handleInspectVerse = (verseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("date", selectedDateKey);
    next.set("verse", verseKey);
    setSearchParams(next, { state: VERSE_SHEET_STATE });
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true, state: window.history.state?.usr });
  };

  const masteryLevels = [
    { label: "Solid", pages: quranMastery.solidPages, color: "var(--mastery-solid)" },
    { label: "Shaky", pages: quranMastery.shakyPages, color: "var(--mastery-shaky)" },
    { label: "Weak", pages: quranMastery.weakPages, color: "var(--mastery-weak)" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 700 }}>Today</h1>
        <div style={{ fontSize: "13px" }} className="muted">
          {parseDateKey(todayKey).toLocaleDateString(undefined, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </div>
      </div>

      <StreakGoalCard metrics={streakMetrics} />

      <button
        type="button"
        className="card today-action is-primary"
        onClick={() => navigate(lastPageNumber ? `/page/${lastPageNumber}` : "/surahs")}
      >
        <BookOpen size={22} aria-hidden="true" />
        <span className="today-action-text">
          <span className="today-action-title">
            {lastPageNumber ? "Continue where you left off" : "Start memorizing"}
          </span>
          <span className="today-action-sub">
            {lastPageNumber
              ? `${lastPageSurah ? `${lastPageSurah} · ` : ""}Page ${lastPageNumber}`
              : "Pick a surah to begin"}
          </span>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </button>

      <button type="button" className="card today-action" onClick={() => navigate("/review")}>
        <RefreshCw size={22} style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
        <span className="today-action-text">
          <span className="today-action-title">
            {reviewSummary.totalDue > 0
              ? `${reviewSummary.totalDue} ${reviewSummary.totalDue === 1 ? "verse" : "verses"} to revise`
              : "Revision"}
          </span>
          <span className="today-action-sub muted">
            {reviewSummary.totalDue > 0
              ? `${reviewSummary.weakCount} weak · ${reviewSummary.shakyCount} shaky`
              : "Nothing left to revise today"}
          </span>
        </span>
        <ChevronRight size={20} className="muted" aria-hidden="true" />
      </button>

      <div className="card">
        <div className="row-between" style={{ alignItems: "baseline" }}>
          <div className="today-card-label muted">Quran mastery</div>
          <div style={{ fontSize: "13px" }} className="muted">
            {formatOneDecimal(quranMastery.memorizedPages)} of {quranMastery.totalPages} pages
          </div>
        </div>
        <div className="today-big-number">{formatOneDecimal(quranMastery.percent)}%</div>

        <div
          className="mastery-bar"
          role="progressbar"
          aria-label="Quran mastery by pages"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(quranMastery.percent * 10) / 10}
        >
          {masteryLevels.map(({ label, pages, color }) =>
            pages > 0 ? (
              <span
                key={label}
                style={{
                  width: `${(pages / quranMastery.totalPages) * 100}%`,
                  background: color,
                }}
              />
            ) : null
          )}
        </div>

        <div className="mastery-legend">
          {masteryLevels.map(({ label, pages, color }) => (
            <span key={label}>
              <span className="mastery-legend-dot" style={{ background: color }} />
              <strong>{formatOneDecimal(pages)}</strong> <span className="muted">{label}</span>
            </span>
          ))}
        </div>
      </div>

      <MemorizationCalendar
        selectedDateKey={selectedDateKey}
        todayKey={todayKey}
        dailyLogsByDate={dailyLogsByDate}
        progressByVerse={progressByVerse}
        surahs={dataset.surahs}
        verseToPage={dataset.verseToPage}
        onSelectDate={handleSelectDate}
        onSaveNote={onSaveDailyNote}
        onInspectVerse={handleInspectVerse}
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
          onSaveVerseStatus(verseKey, status, note, selectedDateKey)
        }
      />
    </div>
  );
};
