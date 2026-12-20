import React from "react";
import { Flame, Target, Trophy } from "lucide-react";
import type { StreakMetrics } from "../domain/streakMetrics";
import { ProgressBar } from "./ProgressBar";

interface StreakGoalCardProps {
  metrics: StreakMetrics;
  onJumpToday?: () => void;
  showJumpToday?: boolean;
}

export const StreakGoalCard: React.FC<StreakGoalCardProps> = ({
  metrics,
  onJumpToday,
  showJumpToday = false,
}) => {
  return (
    <div className="card" data-no-tab-swipe="true">
      <div className="row-between" style={{ marginBottom: "8px", gap: "8px" }}>
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700 }}>Daily Goal &amp; Streak</div>
          <div style={{ fontSize: "11px" }} className="muted">
            {metrics.todayLoggedCount} / {metrics.dailyGoal} verses logged today ({metrics.goalPercent}%)
          </div>
        </div>
        {showJumpToday && onJumpToday && (
          <button
            type="button"
            className="btn"
            style={{ minHeight: "34px", padding: "4px 10px", fontSize: "12px" }}
            onClick={onJumpToday}
          >
            Today
          </button>
        )}
      </div>

      <ProgressBar
        percent={metrics.goalPercent}
        colorHex="var(--accent-primary)"
        height={7}
        ariaLabel="Daily verse goal progress"
      />

      <div className="streak-strip" style={{ marginTop: "10px" }}>
        <div className="streak-metric">
          <div className="muted" style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <Flame size={12} style={{ color: "var(--accent-primary)" }} />
            <span>Streak</span>
          </div>
          <div style={{ fontSize: "15px", fontWeight: 700 }}>{metrics.currentStreakDays}d</div>
        </div>
        <div className="streak-metric">
          <div className="muted" style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <Trophy size={12} style={{ color: "var(--mastery-shaky)" }} />
            <span>Best</span>
          </div>
          <div style={{ fontSize: "15px", fontWeight: 700 }}>{metrics.bestStreakDays}d</div>
        </div>
        <div className="streak-metric">
          <div className="muted" style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <Target size={12} style={{ color: "var(--mastery-solid)" }} />
            <span>Active Days</span>
          </div>
          <div style={{ fontSize: "15px", fontWeight: 700 }}>{metrics.activeDaysCount}</div>
        </div>
      </div>
    </div>
  );
};