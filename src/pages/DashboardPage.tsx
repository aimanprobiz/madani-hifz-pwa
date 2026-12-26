import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, ChevronRight, RefreshCw } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import { computeReviewSummary } from "../domain/reviewSummary";
import { computeStreakMetrics } from "../domain/streakMetrics";
import { parseDateKey } from "../domain/dailyLogRollup";
import { readLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import { StreakGoalCard } from "../components/StreakGoalCard";

interface DashboardPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
}) => {
  const navigate = useNavigate();

  const todayKey = useTodayKey();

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

    </div>
  );
};
