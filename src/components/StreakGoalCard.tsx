import React from "react";
import { Flame } from "lucide-react";
import type { StreakMetrics } from "../domain/streakMetrics";
import { ProgressBar } from "./ProgressBar";

interface StreakGoalCardProps {
  metrics: StreakMetrics;
}

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export const StreakGoalCard: React.FC<StreakGoalCardProps> = ({ metrics }) => {
  const { todayLoggedCount, dailyGoal, currentStreakDays } = metrics;
  const remaining = Math.max(0, dailyGoal - todayLoggedCount);

  let message = `${remaining} more to reach today's goal`;
  if (remaining === 0) message = "Goal reached, well done!";
  else if (todayLoggedCount === 0 && currentStreakDays > 0) {
    message = "Log a verse to keep your streak";
  } else if (todayLoggedCount === 0) message = "Grade or log a verse to get started";

  return (
    <div className="card">
      <div className="row-between" style={{ alignItems: "flex-start" }}>
        <div>
          <div className="today-card-label muted">Today&apos;s goal</div>
          <div>
            <span className="today-big-number">{todayLoggedCount}</span>{" "}
            <span className="muted" style={{ fontSize: "15px", fontWeight: 600 }}>
              of {dailyGoal} verses
            </span>
          </div>
        </div>
        <span className="pill today-streak-pill">
          <Flame size={15} style={{ color: "var(--mastery-shaky)" }} aria-hidden="true" />
          <span>{currentStreakDays}-day streak</span>
        </span>
      </div>

      <div style={{ margin: "8px 0" }}>
        <ProgressBar
          percent={metrics.goalPercent}
          colorHex="var(--accent-primary)"
          height={10}
          ariaLabel="Daily verse goal progress"
        />
      </div>

      <div style={{ fontSize: "13px" }} className="muted">
        {message}
        {metrics.bestStreakDays > 0 && ` · Best: ${days(metrics.bestStreakDays)}`}
      </div>
    </div>
  );
};
