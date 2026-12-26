import React, { useMemo, useState } from "react";
import { Flame } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type { DailyLogEntry } from "../types/dailyLog";
import { formatOneDecimal } from "../domain/pageMastery";
import { parseDateKey } from "../domain/dailyLogRollup";
import {
  ACTIVITY_KINDS,
  computeActivity,
  shiftDays,
  type ActivityDay,
  type ActivityKind,
} from "../domain/progressStats";
import { computeStreakMetrics } from "../domain/streakMetrics";

interface ActivityCardProps {
  dataset: MadaniDataset;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  todayKey: string;
}

const RANGES = [7, 30] as const;

const pagesText = (n: number) => {
  const shown = formatOneDecimal(n);
  return `${shown} ${shown === "1" ? "page" : "pages"}`;
};
const dayText = (dateKey: string, options: Intl.DateTimeFormatOptions) =>
  parseDateKey(dateKey).toLocaleDateString(undefined, options);
const sumDays = (days: ActivityDay[], pick: (day: ActivityDay) => number) =>
  days.reduce((sum, day) => sum + pick(day), 0);

function describeDay(day: ActivityDay): string {
  const date = dayText(day.dateKey, { weekday: "short", day: "numeric", month: "short" });
  if (day.total === 0) return `${date}: nothing logged`;
  const parts = ACTIVITY_KINDS.filter(({ id }) => day.pages[id] > 0).map(
    ({ id, label }) => `${label} ${formatOneDecimal(day.pages[id])}`
  );
  return `${date}: ${pagesText(day.total)} (${parts.join(", ")})`;
}

export const ActivityCard: React.FC<ActivityCardProps> = ({
  dataset,
  dailyLogsByDate,
  todayKey,
}) => {
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const days = useMemo(
    () => computeActivity(dataset, dailyLogsByDate, todayKey, range),
    [dataset, dailyLogsByDate, todayKey, range]
  );
  const previousTotal = useMemo(
    () =>
      sumDays(
        computeActivity(dataset, dailyLogsByDate, shiftDays(todayKey, -range), range),
        (day) => day.total
      ),
    [dataset, dailyLogsByDate, todayKey, range]
  );
  const streak = useMemo(
    () => computeStreakMetrics(dailyLogsByDate, 10, parseDateKey(todayKey)),
    [dailyLogsByDate, todayKey]
  );

  const total = sumDays(days, (day) => day.total);
  const activeDays = days.filter((day) => day.total > 0).length;
  const busiest = Math.max(...days.map((day) => day.total));
  const kindTotal = (id: ActivityKind) => sumDays(days, (day) => day.pages[id]);
  // Older untyped logs only get a legend entry while they're in view
  const shownKinds = ACTIVITY_KINDS.filter(({ id }) => id !== "recited" || kindTotal(id) > 0);
  const selected = days.find((day) => day.dateKey === selectedKey);

  const change = total - previousTotal;
  const comparison =
    previousTotal === 0
      ? null
      : Math.abs(change) < 0.05
        ? `Same as the ${range} days before`
        : `${formatOneDecimal(Math.abs(change))} ${change > 0 ? "more" : "fewer"} than the ${range} days before`;

  return (
    <section className="card">
      <div className="row-between">
        <h2 className="progress-heading">Activity</h2>
        <div className="progress-switch" role="group" aria-label="Period">
          {RANGES.map((days) => (
            <button
              key={days}
              type="button"
              className={range === days ? "is-on" : ""}
              aria-pressed={range === days}
              onClick={() => {
                setRange(days);
                setSelectedKey(null);
              }}
            >
              {days} days
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="today-big-number">{formatOneDecimal(total)}</span>{" "}
        <span className="muted progress-unit">pages recited</span>
      </div>
      <div className="muted progress-note">
        Active on {activeDays} of {range} days{comparison && ` · ${comparison}`}
      </div>

      {total > 0 && (
        <>
          <div className="activity-legend">
            {shownKinds.map(({ id, label }) => (
              <span key={id}>
                <span className={`activity-key is-${id}`} />
                <strong>{formatOneDecimal(kindTotal(id))}</strong>{" "}
                <span className="muted">{label}</span>
              </span>
            ))}
          </div>

          <div className="activity-chart">
            <span className="activity-max muted">{pagesText(busiest)}</span>
            <div className={`activity-columns ${range === 30 ? "is-dense" : ""}`}>
              {days.map((day, index) => (
                <button
                  key={day.dateKey}
                  type="button"
                  className={selectedKey === day.dateKey ? "is-selected" : ""}
                  aria-label={describeDay(day)}
                  aria-pressed={selectedKey === day.dateKey}
                  onClick={() => setSelectedKey(day.dateKey)}
                  onMouseEnter={() => setSelectedKey(day.dateKey)}
                >
                  <span className="activity-stack">
                    {ACTIVITY_KINDS.filter(({ id }) => day.pages[id] > 0).map(({ id }) => (
                      <span
                        key={id}
                        className={`is-${id}`}
                        style={{ flexGrow: day.pages[id], flexBasis: 0 }}
                      />
                    ))}
                    <span
                      className="activity-space"
                      style={{ flexGrow: busiest - day.total, flexBasis: 0 }}
                    />
                  </span>
                  <span className="activity-day muted">
                    {range === 7
                      ? dayText(day.dateKey, { weekday: "short" })
                      : index % 7 === 1
                        ? dayText(day.dateKey, { day: "numeric" })
                        : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <p className="progress-note activity-detail" role="status">
            {selected ? describeDay(selected) : "Tap a bar to see that day."}
          </p>
        </>
      )}

      <div className="progress-tiles">
        <div>
          <Flame size={16} style={{ color: "var(--mastery-shaky)" }} aria-hidden="true" />{" "}
          <strong>{streak.currentStreakDays}</strong>
          <div className="muted">Day streak</div>
        </div>
        <div>
          <strong>{streak.bestStreakDays}</strong>
          <div className="muted">Best streak</div>
        </div>
      </div>
    </section>
  );
};
