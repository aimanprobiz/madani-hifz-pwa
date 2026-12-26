import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bookmark, Check, ChevronRight, Flame, Plus, SlidersHorizontal } from "lucide-react";
import type { DailyLogEntry } from "../types/dailyLog";
import type { DailyPlan, PlanSettings, RevisionItem, RevisionReason } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import {
  computePlanProgress,
  getLineSpan,
  listPlanItems,
  type PlanItem,
} from "../domain/dailyPlan";
import { parseDateKey } from "../domain/dailyLogRollup";
import { formatOneDecimal } from "../domain/pageMastery";
import { readLastPage } from "../hooks/useLastPage";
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
  const { isLoggedToday, logVerses, readingPage, removeVerses, openLog } = usePracticeLog();
  const [isEditing, setIsEditing] = useState(false);

  const progress = computePlanProgress(dataset, plan, todayEntry);
  const items = listPlanItems(dataset, plan);

  const newDone = progress.newLinesDone >= progress.newLinesTotal;
  const revisionDone = progress.revisionPagesDone >= plan.revision.length - 0.01;
  const readingDone = progress.readingPages >= settings.readingPages - 0.01;
  const hasPlan = plan.newVerses.length + plan.revision.length + settings.readingPages > 0;
  const waiting = plan.dueCount - plan.revision.length;

  // Until there's a bookmark, offer the last page opened
  const lastPage = readLastPage();
  const readFrom = readingPage ?? lastPage ?? 1;
  const readFromSurah = dataset.surahs[dataset.pages[readFrom - 1].verses[0].surahNumber - 1];
  const readFromNote = readingPage
    ? "Your bookmark"
    : lastPage
      ? "Last page you opened"
      : "Start from the beginning";
  const pagesRead = formatOneDecimal(progress.readingPages);

  const renderItem = ({ id, kind, pageNumber, title, verseKeys }: PlanItem, detail: string) => {
    const isDone = verseKeys.every((key) => isLoggedToday(key, kind));
    return (
      <li key={id} className={isDone ? "is-done" : ""}>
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
          onClick={() => navigate(`/page/${pageNumber}?plan=1`)}
          aria-label={`Open page ${pageNumber}: ${title}`}
        >
          <span>
            <span className="plan-title">{title}</span>
            <span className="muted">
              Page {pageNumber} · {isDone ? "Done today" : detail}
            </span>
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

      {hasPlan && newDone && revisionDone && readingDone && (
        <p className="plan-finished" role="status">
          <Check size={17} strokeWidth={3} aria-hidden="true" /> Today&apos;s plan is done, well done!
        </p>
      )}

      {plan.newVerses.length > 0 && (
        <div className="plan-part">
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
            {items
              .filter((item) => item.kind === "new")
              .map((item) => {
                const { first } = getLineSpan(item.verseKeys[0]);
                const { last } = getLineSpan(item.verseKeys[item.verseKeys.length - 1]);
                return renderItem(
                  item,
                  first === last ? `line ${first}` : `lines ${first}–${last}`
                );
              })}
          </ul>
        </div>
      )}

      {settings.revisionPages > 0 && (
        <div className="plan-part">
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
                {items
                  .filter((item) => item.kind === "revision")
                  .map((item, i) =>
                    renderItem(
                      item,
                      `${REASONS[plan.revision[i].reason]} · ${describeLastPractised(plan.revision[i], plan.dateKey)}`
                    )
                  )}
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

      <div className="plan-part">
        <div className="plan-section">
          <h3>Reading</h3>
          {settings.readingPages > 0 ? (
            <span className="muted">
              {pagesRead} of {settings.readingPages} {settings.readingPages === 1 ? "page" : "pages"}
            </span>
          ) : (
            progress.readingPages > 0 && (
              <span className="muted">
                {pagesRead} {pagesRead === "1" ? "page" : "pages"} today
              </span>
            )
          )}
        </div>
        {settings.readingPages > 0 && (
          <ProgressBar
            percent={(progress.readingPages / settings.readingPages) * 100}
            colorHex="var(--log-reading)"
            ariaLabel="Pages read today"
          />
        )}
        <button
          type="button"
          className="plan-open plan-reading"
          onClick={() => navigate(`/page/${readFrom}?read=1`)}
          aria-label={`Read from page ${readFrom}, ${readFromSurah.nameTransliterated}`}
        >
          <Bookmark
            size={24}
            fill={readingPage ? "currentColor" : "none"}
            aria-hidden="true"
          />
          <span>
            <span className="plan-title">{readFromSurah.nameTransliterated}</span>
            <span className="muted">
              Page {readFrom} · {readFromNote}
            </span>
          </span>
          <ChevronRight size={18} className="muted" aria-hidden="true" />
        </button>
      </div>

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
