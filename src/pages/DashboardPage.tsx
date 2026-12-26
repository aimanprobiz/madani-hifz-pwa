import React, { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, ChevronRight, RefreshCw } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import type { DailyPlan, PlanSettings } from "../types/plan";
import { refreshDailyPlan } from "../domain/dailyPlan";
import { computeReviewSummary } from "../domain/reviewSummary";
import { computeStreakMetrics } from "../domain/streakMetrics";
import { parseDateKey } from "../domain/dailyLogRollup";
import { readLastPage } from "../hooks/useLastPage";
import { useTodayKey } from "../hooks/useTodayKey";
import { TodayPlanCard } from "../components/TodayPlanCard";

interface DashboardPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  planSettings: PlanSettings;
  savedPlan: DailyPlan | null;
  onSavePlanSettings: (settings: PlanSettings) => void;
  onSaveTodayPlan: (plan: DailyPlan) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  planSettings,
  savedPlan,
  onSavePlanSettings,
  onSaveTodayPlan,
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

  const plan = useMemo(
    () =>
      refreshDailyPlan(
        {
          dataset,
          progress: progressByVerse,
          logs: dailyLogsByDate,
          settings: planSettings,
          todayKey,
        },
        savedPlan
      ),
    [dataset, progressByVerse, dailyLogsByDate, planSettings, todayKey, savedPlan]
  );
  useEffect(() => {
    if (plan !== savedPlan) onSaveTodayPlan(plan);
  }, [plan, savedPlan, onSaveTodayPlan]);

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

      <TodayPlanCard
        dataset={dataset}
        plan={plan}
        settings={planSettings}
        todayEntry={dailyLogsByDate[todayKey]}
        streakDays={streakMetrics.currentStreakDays}
        onSaveSettings={onSavePlanSettings}
      />

      <button
        type="button"
        className="card today-action"
        onClick={() => navigate(lastPageNumber ? `/page/${lastPageNumber}` : "/surahs")}
      >
        <BookOpen size={22} style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
        <span className="today-action-text">
          <span className="today-action-title">
            {lastPageNumber ? "Continue where you left off" : "Start memorizing"}
          </span>
          <span className="today-action-sub muted">
            {lastPageNumber
              ? `${lastPageSurah ? `${lastPageSurah} · ` : ""}Page ${lastPageNumber}`
              : "Pick a surah to begin"}
          </span>
        </span>
        <ChevronRight size={20} className="muted" aria-hidden="true" />
      </button>

      {reviewSummary.totalDue > 0 && (
        <button type="button" className="card today-action" onClick={() => navigate("/review")}>
          <RefreshCw size={22} style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
          <span className="today-action-text">
            <span className="today-action-title">Practise weak and shaky verses</span>
            <span className="today-action-sub muted">
              {reviewSummary.weakCount} weak · {reviewSummary.shakyCount} shaky, one by one
            </span>
          </span>
          <ChevronRight size={20} className="muted" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
