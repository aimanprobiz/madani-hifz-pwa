import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Target } from "lucide-react";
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
import { PlanCard } from "./PlanCard";
import { PlanPageList } from "./PlanPageList";

interface HifzTargetCardProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  target: HifzTarget | null;
  todayKey: string;
  /** The target's verses, one item per Mushaf page. */
  items: PlanItem[];
  onSave: (target: HifzTarget | null) => void;
}

/** A long target only lists the pages around where the person has reached. */
const PAGES_SHOWN = 3;

const formatDay = (dateKey: string) =>
  parseDateKey(dateKey).toLocaleDateString(undefined, { day: "numeric", month: "short" });

const getVerse = (verseKey: string) => Number(verseKey.split(":")[1]);

export const HifzTargetCard: React.FC<HifzTargetCardProps> = ({
  dataset,
  progressByVerse,
  target,
  todayKey,
  items,
  onSave,
}) => {
  const navigate = useNavigate();
  const { logVerses, newVerses, openLog } = usePracticeLog();
  const [isEditing, setIsEditing] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);

  const sheet = isEditing && (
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
  );
  const card = { kind: "new", icon: Target, label: "New hifz" } as const;

  if (!target) {
    return (
      <>
        <PlanCard
          {...card}
          title="What will you memorise next?"
          action={{ label: "Set a target", onClick: () => setIsEditing(true) }}
        />
        {sheet}
      </>
    );
  }

  const remaining = getRemainingVerses(target, progressByVerse, newVerses);
  const total = getRangeVerses(target).length;
  const done = total - remaining.length;
  const isReached = remaining.length === 0;
  const isCheckDue = !isReached && !!target.checkOn && todayKey >= target.checkOn;
  const daysAgo = daysBetween(target.setOn, todayKey);
  const setDay = daysAgo === 0 ? "today" : formatDay(target.setOn);

  const isLeft = (verseKey: string) => remaining.includes(verseKey);
  const current = items.findIndex((item) => item.verseKeys.some(isLeft));
  const firstShown = Math.max(
    0,
    Math.min(current === -1 ? items.length : current - 1, items.length - PAGES_SHOWN)
  );
  const shown = items.slice(firstShown, firstShown + PAGES_SHOWN);
  const pagesAfter = items.length - firstShown - shown.length;

  return (
    <>
      <PlanCard
        {...card}
        title={`${describeRange(dataset, target)}${isReached ? " memorised" : ""}`}
        detail={
          isReached
            ? "Well done!"
            : `Set ${setDay}${
                target.checkOn && !isCheckDue ? ` · Check on ${formatDay(target.checkOn)}` : ""
              }`
        }
        onEdit={isReached ? undefined : () => setIsEditing(true)}
        editLabel="Change hifz target"
        progress={{ percent: (done / total) * 100, label: "Verses of your target memorised" }}
        status={`${done} of ${total} ${total === 1 ? "verse" : "verses"}`}
        aside={
          items.length > 0 && (
            <button
              type="button"
              className="plan-toggle"
              aria-expanded={isListOpen}
              onClick={() => setIsListOpen((open) => !open)}
            >
              {isListOpen ? "Hide pages" : "See pages"}
            </button>
          )
        }
        action={
          isReached
            ? { label: "Set my next target", onClick: () => setIsEditing(true) }
            : isCheckDue
              ? undefined
              : {
                  label: `${done === 0 ? "Start" : "Continue"} from verse ${getVerse(remaining[0])}`,
                  onClick: () => navigate(`/page/${dataset.verseToPage[remaining[0]]}?plan=1`),
                }
        }
      >
        {isListOpen && (
          <PlanPageList
            items={shown}
            todayKey={todayKey}
            describe={({ verseKeys }) => {
              const left = verseKeys.filter(isLeft).length;
              const verses = `${verseKeys.length} ${verseKeys.length === 1 ? "verse" : "verses"}`;
              return left < verseKeys.length ? `${left} of ${verses} left` : verses;
            }}
            note={
              pagesAfter > 0 && !isReached
                ? `${pagesAfter} more ${pagesAfter === 1 ? "page" : "pages"} in this target.`
                : undefined
            }
          />
        )}
        {isCheckDue && (
          <div className="hifz-check" role="group" aria-label="Check your hifz target">
            <strong>Have you memorised it?</strong>
            <div className="log-choices">
              <button
                type="button"
                className="btn plan-action"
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
                    fromVerse: getVerse(remaining[0]),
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
      </PlanCard>
      {sheet}
    </>
  );
};
