import React, { useState } from "react";
import { Check, Target } from "lucide-react";
import type { HifzTarget } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import type { PlanItem } from "../domain/dailyPlan";
import { parseDateKey } from "../domain/dailyLogRollup";
import {
  askAgainLater,
  daysBetween,
  describeRange,
  getRangeVerses,
  getRemainingVerses,
} from "../domain/hifzTarget";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { HifzTargetSheet } from "./HifzTargetSheet";
import { ProgressBar } from "./ProgressBar";

interface HifzTargetPartProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  target: HifzTarget | null;
  todayKey: string;
  /** The target's verses, one item per Mushaf page. */
  items: PlanItem[];
  renderItem: (item: PlanItem, detail: string) => React.ReactNode;
  onSave: (target: HifzTarget | null) => void;
}

/** A long target only lists the pages around where the person has reached. */
const PAGES_SHOWN = 3;

const formatDay = (dateKey: string) =>
  parseDateKey(dateKey).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export const HifzTargetPart: React.FC<HifzTargetPartProps> = ({
  dataset,
  progressByVerse,
  target,
  todayKey,
  items,
  renderItem,
  onSave,
}) => {
  const { isLoggedToday, logVerses, newVerses, openLog } = usePracticeLog();
  const [isEditing, setIsEditing] = useState(false);

  const remaining = target ? getRemainingVerses(target, progressByVerse, newVerses) : [];
  const total = target ? getRangeVerses(target).length : 0;
  const isReached = target !== null && remaining.length === 0;
  const isCheckDue = !isReached && !!target?.checkOn && todayKey >= target.checkOn;
  const daysAgo = target ? daysBetween(target.setOn, todayKey) : 0;

  const isLeft = (verseKey: string) => remaining.includes(verseKey);
  const current = items.findIndex((item) => item.verseKeys.some(isLeft));
  const firstShown = Math.max(
    0,
    Math.min(current === -1 ? items.length : current - 1, items.length - PAGES_SHOWN)
  );
  const shown = items.slice(firstShown, firstShown + PAGES_SHOWN);
  const pagesAfter = items.length - firstShown - shown.length;

  return (
    <div className="plan-part">
      <div className="plan-section">
        <h3>New hifz</h3>
        {target && !isReached && (
          <button type="button" className="plan-link" onClick={() => setIsEditing(true)}>
            Change target
          </button>
        )}
      </div>

      {!target || isReached ? (
        <div className="plan-empty">
          {isReached && (
            <p className="plan-finished" role="status">
              <Check size={17} strokeWidth={3} aria-hidden="true" />
              <span>{describeRange(dataset, target)} memorised, well done!</span>
            </p>
          )}
          {!target && <p className="muted">Choose exactly which verses you want to memorise.</p>}
        </div>
      ) : (
        <>
          <ProgressBar
            percent={((total - remaining.length) / total) * 100}
            colorHex="var(--log-new)"
            ariaLabel="Verses of your target memorised"
          />
          <p className="hifz-meta muted">
            {total - remaining.length} of {total} {total === 1 ? "verse" : "verses"} · Set{" "}
            {daysAgo === 0 ? "today" : formatDay(target.setOn)}
            {target.checkOn && !isCheckDue && ` · Check on ${formatDay(target.checkOn)}`}
          </p>
          {isCheckDue && (
            <div className="hifz-check" role="group" aria-label="Check your hifz target">
              <div>
                <strong>Have you memorised {describeRange(dataset, target)}?</strong>
                <span className="muted">
                  You set this target{" "}
                  {daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo} days ago`}.
                </span>
              </div>
              <div className="log-choices">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => logVerses(remaining, "new")}
                >
                  Yes
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    openLog({
                      kind: "new",
                      scope: "verses",
                      surahNumber: target.surahNumber,
                      fromVerse: Number(remaining[0].split(":")[1]),
                      toVerse: target.toVerse,
                    })
                  }
                >
                  Some of it
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onSave(askAgainLater(target, todayKey))}
                >
                  Not yet
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {shown.length > 0 && (
        <ul className="plan-list">
          {shown.map((item) => {
            const left = item.verseKeys.filter(isLeft).length;
            const isLogged = item.verseKeys.every((key) => isLoggedToday(key, "new"));
            const verses = `${item.verseKeys.length} ${item.verseKeys.length === 1 ? "verse" : "verses"}`;
            return renderItem(
              item,
              left < item.verseKeys.length && !isLogged ? `${left} of ${verses} left` : verses
            );
          })}
        </ul>
      )}
      {pagesAfter > 0 && !isReached && (
        <p className="progress-note muted">
          {pagesAfter} more {pagesAfter === 1 ? "page" : "pages"} in this target.
        </p>
      )}

      {(!target || isReached) && (
        <button type="button" className="btn hifz-set" onClick={() => setIsEditing(true)}>
          <Target size={17} aria-hidden="true" />
          <span>{isReached ? "Set my next target" : "Set a target"}</span>
        </button>
      )}

      {isEditing && (
        <HifzTargetSheet
          dataset={dataset}
          progressByVerse={progressByVerse}
          target={target}
          todayKey={todayKey}
          onSave={(next) => {
            onSave(next);
            setIsEditing(false);
          }}
          onClose={() => setIsEditing(false)}
        />
      )}
    </div>
  );
};
