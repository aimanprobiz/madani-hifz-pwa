import React, { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Flame, RefreshCw } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import type { DailyPlan, PlanSettings } from "../types/plan";
import { refreshDailyPlan } from "../domain/dailyPlan";
import { buildReviewLists } from "../domain/reviewSummary";
import { computeStreakMetrics } from "../domain/streakMetrics";
import { parseDateKey } from "../domain/dailyLogRollup";
import { useTodayKey } from "../hooks/useTodayKey";
import { TodayPlan } from "../components/TodayPlan";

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

  const extraPractice = useMemo(
    () => buildReviewLists(progressByVerse, dailyLogsByDate[todayKey], plan, todayKey).pending,
    [progressByVerse, dailyLogsByDate, plan, todayKey]
  );
  const weakCount = extraPractice.filter((item) => item.status === "weak").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div className="row-between">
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
        {streakMetrics.currentStreakDays > 0 && (
          <span className="pill today-streak-pill">
            <Flame size={15} style={{ color: "var(--mastery-shaky)" }} aria-hidden="true" />
            <span>{streakMetrics.currentStreakDays}-day streak</span>
          </span>
        )}
      </div>

      <TodayPlan
        dataset={dataset}
        plan={plan}
        settings={planSettings}
        progressByVerse={progressByVerse}
        todayEntry={dailyLogsByDate[todayKey]}
        onSaveSettings={onSavePlanSettings}
      >
        {extraPractice.length > 0 && (
          <button type="button" className="card today-action" onClick={() => navigate("/review")}>
            <RefreshCw size={22} style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
            <span className="today-action-text">
              <span className="today-action-title">Extra practice</span>
              <span className="today-action-sub muted">
                {weakCount} weak · {extraPractice.length - weakCount} shaky, one by one
              </span>
            </span>
            <ChevronRight size={20} className="muted" aria-hidden="true" />
          </button>
        )}
      </TodayPlan>
    </div>
  );
};
