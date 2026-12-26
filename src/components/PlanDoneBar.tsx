import React, { useState } from "react";
import { Check } from "lucide-react";
import type { GradedMasteryLevel } from "../types/memorization";
import type { PlanItem } from "../domain/dailyPlan";
import { usePracticeLog } from "../hooks/usePracticeLog";

interface PlanDoneBarProps {
  /** The plan's parts on this page. */
  items: PlanItem[];
  onFinish: () => void;
}

const GRADES: { id: GradedMasteryLevel; label: string }[] = [
  { id: "weak", label: "Weak" },
  { id: "shaky", label: "Shaky" },
  { id: "solid", label: "Solid" },
];

/** Finishes a planned part without leaving the Mushaf: log it, then grade it or skip. */
export const PlanDoneBar: React.FC<PlanDoneBarProps> = ({ items, onFinish }) => {
  const { isLoggedToday, logVerses, gradeVerses } = usePracticeLog();
  const [currentId, setCurrentId] = useState<string | null>(null);

  const isDone = (item: PlanItem) => item.verseKeys.every((key) => isLoggedToday(key, item.kind));
  const item = items.find((i) => i.id === currentId) ?? items.find((i) => !isDone(i)) ?? items[0];
  const kindLabel = item.kind === "new" ? "New hifz" : "Revision";

  const handleNext = () => {
    const next = items.find((i) => i.id !== item.id && !isDone(i));
    if (next) setCurrentId(next.id);
    else onFinish();
  };

  return (
    <div className="reader-plan-bar" data-no-page-swipe="true">
      {isDone(item) ? (
        <>
          <div className="reader-plan-title" role="status">
            How well did you know {item.title}?
          </div>
          <div className="reader-plan-grades">
            {GRADES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className="btn"
                onClick={() => {
                  gradeVerses(item.verseKeys, id);
                  handleNext();
                }}
              >
                <span className={`reader-dot is-${id}`} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
            <button type="button" className="btn" onClick={handleNext}>
              Skip
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="reader-plan-title">
            {kindLabel}: {item.title}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setCurrentId(item.id);
              logVerses(item.verseKeys, item.kind);
            }}
          >
            <Check size={18} strokeWidth={2.6} aria-hidden="true" />
            <span>Done</span>
          </button>
        </>
      )}
    </div>
  );
};
