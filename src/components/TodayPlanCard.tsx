import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronRight, Flame, Plus, SlidersHorizontal } from "lucide-react";
import type { LogKind, DailyLogEntry } from "../types/dailyLog";
import type { DailyPlan, PlanSettings, RevisionItem, RevisionReason } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import {
  computePlanProgress,
  getLineSpan,
  groupPassages,
  type PlanPassage,
} from "../domain/dailyPlan";
import { parseDateKey } from "../domain/dailyLogRollup";
import { formatOneDecimal } from "../domain/pageMastery";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { PlanSettingsSheet } from "./PlanSettingsSheet";
import { ProgressBar } from "./ProgressBar";

interface TodayPlanCardProps {
  dataset: MadaniDataset;
  plan: DailyPlan;
  settings: PlanSettings;
  todayEntry: DailyLogEntry | undefined;
  streakDays: number;
  onSaveSettings: (settings: PlanSettings) => void;
}

const REASONS: Record<RevisionReason, string> = {
  weak: "Has weak verses",
  new: "Newly memorised",
  ungraded: "Not graded yet",
  shaky: "Has shaky verses",
  solid: "Solid",
};

function describeLastPractised(item: RevisionItem, todayKey: string): string {
  if (!item.lastPractised) return "not practised yet";
  const days = Math.round(
    (parseDateKey(todayKey).getTime() - parseDateKey(item.lastPractised).getTime()) / 86_400_000
  );
  if (days <= 0) return "graded today";
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export const TodayPlanCard: React.FC<TodayPlanCardProps> = ({
  dataset,
  plan,
  settings,
  todayEntry,
  streakDays,
  onSaveSettings,
}) => {
  const navigate = useNavigate();
  const { isLoggedToday, logVerses, removeVerses, openLog } = usePracticeLog();
  const [isEditing, setIsEditing] = useState(false);

  const progress = computePlanProgress(dataset, plan, todayEntry);
  const surahName = (number: number) => dataset.surahs[number - 1].nameTransliterated;
  const verseRange = ({ surahNumber, firstVerse, lastVerse }: PlanPassage) =>
    `${surahName(surahNumber)} ${firstVerse}${lastVerse > firstVerse ? `–${lastVerse}` : ""}`;

  const newDone = progress.newLinesDone >= progress.newLinesTotal;
  const revisionDone = progress.revisionPagesDone >= plan.revision.length - 0.01;
  const hasPlan = plan.newVerses.length + plan.revision.length > 0;
  const waiting = plan.dueCount - plan.revision.length;

  const renderItem = (
    pageNumber: number,
    title: string,
    detail: string,
    verseKeys: string[],
    kind: LogKind
  ) => {
    const isDone = verseKeys.every((key) => isLoggedToday(key, kind));
    return (
      <li key={`${kind}-${verseKeys[0]}`} className={isDone ? "is-done" : ""}>
        <button
          type="button"
          className="plan-check"
          aria-pressed={isDone}
          aria-label={`Done: ${title}`}
          onClick={() =>
            isDone ? removeVerses(verseKeys, plan.dateKey, kind) : logVerses(verseKeys, kind)
          }
        >
          <span>{isDone && <Check size={17} strokeWidth={3} aria-hidden="true" />}</span>
        </button>
        <button
          type="button"
          className="plan-open"
          onClick={() => navigate(`/page/${pageNumber}`)}
          aria-label={`Open page ${pageNumber}: ${title}`}
        >
          <span>
            <span className="plan-title">{title}</span>
            <span className="muted">{detail}</span>
          </span>
          <ChevronRight size={18} className="muted" aria-hidden="true" />
        </button>
      </li>
    );
  };

  return (
    <section className="card plan-card">
      <div className="row-between">
        <h2 className="progress-heading">Today&apos;s plan</h2>
        {streakDays > 0 && (
          <span className="pill today-streak-pill">
            <Flame size={15} style={{ color: "var(--mastery-shaky)" }} aria-hidden="true" />
            <span>{streakDays}-day streak</span>
          </span>
        )}
      </div>

      {hasPlan && newDone && revisionDone && (
        <p className="plan-finished" role="status">
          <Check size={17} strokeWidth={3} aria-hidden="true" /> Today&apos;s plan is done, well done!
        </p>
      )}

      {plan.newVerses.length > 0 && (
        <div>
          <div className="plan-section">
            <h3>New hifz</h3>
            <span className="muted">
              {progress.newLinesDone} of {progress.newLinesTotal}{" "}
              {progress.newLinesTotal === 1 ? "line" : "lines"}
            </span>
          </div>
          <ProgressBar
            percent={(progress.newLinesDone / progress.newLinesTotal) * 100}
            colorHex="var(--log-new)"
            ariaLabel="New lines memorised today"
          />
          <ul className="plan-list">
            {groupPassages(dataset, plan.newVerses).map((passage) => {
              const first = getLineSpan(passage.verseKeys[0]).first;
              const last = getLineSpan(passage.verseKeys[passage.verseKeys.length - 1]).last;
              return renderItem(
                passage.pageNumber,
                verseRange(passage),
                `Page ${passage.pageNumber} · ${first === last ? `line ${first}` : `lines ${first}–${last}`}`,
                passage.verseKeys,
                "new"
              );
            })}
          </ul>
        </div>
      )}

      {settings.revisionPages > 0 && (
        <div>
          <div className="plan-section">
            <h3>Revision</h3>
            {plan.revision.length > 0 && (
              <span className="muted">
                {formatOneDecimal(progress.revisionPagesDone)} of {plan.revision.length}{" "}
                {plan.revision.length === 1 ? "page" : "pages"}
              </span>
            )}
          </div>
          {plan.revision.length > 0 ? (
            <>
              <ProgressBar
                percent={(progress.revisionPagesDone / plan.revision.length) * 100}
                colorHex="var(--log-revision)"
                ariaLabel="Pages revised today"
              />
              <ul className="plan-list">
                {plan.revision.map((item) => {
                  const passages = groupPassages(dataset, item.verseKeys);
                  const title =
                    passages.length > 2
                      ? `${verseRange(passages[0])} and ${passages.length - 1} more parts`
                      : passages.map(verseRange).join(", ");
                  return renderItem(
                    item.pageNumber,
                    title,
                    `Page ${item.pageNumber} · ${REASONS[item.reason]} · ${describeLastPractised(item, plan.dateKey)}`,
                    item.verseKeys,
                    "revision"
                  );
                })}
              </ul>
              {waiting > 0 && (
                <p className="progress-note muted">
                  {waiting} more {waiting === 1 ? "page is" : "pages are"} due. They&apos;ll come up
                  over the next days.
                </p>
              )}
            </>
          ) : (
            <div className="plan-empty">
              <p className="muted">
                Nothing to revise yet. Grade what you already know by heart and it will come up here.
              </p>
              <button type="button" className="btn" onClick={() => navigate("/surahs")}>
                Grade what I know
              </button>
            </div>
          )}
        </div>
      )}

      {settings.newLines + settings.revisionPages === 0 && (
        <p className="muted">Your daily amounts are set to 0, so there&apos;s nothing planned.</p>
      )}

      <div className="plan-actions">
        <button type="button" className="btn" onClick={() => openLog()}>
          <Plus size={17} aria-hidden="true" />
          <span>Log other</span>
        </button>
        <button type="button" className="btn" onClick={() => setIsEditing(true)}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>Daily amounts</span>
        </button>
      </div>

      {isEditing && (
        <PlanSettingsSheet
          dataset={dataset}
          settings={settings}
          onSave={(next) => {
            onSaveSettings(next);
            setIsEditing(false);
          }}
          onClose={() => setIsEditing(false)}
        />
      )}
    </section>
  );
};
