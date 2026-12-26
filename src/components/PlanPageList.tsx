import React from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronRight } from "lucide-react";
import type { PlanItem } from "../domain/dailyPlan";
import { usePracticeLog } from "../hooks/usePracticeLog";

interface PlanPageListProps {
  items: PlanItem[];
  todayKey: string;
  describe: (item: PlanItem) => string;
  note?: string;
}

/** Every page of one part, to tick off or open. */
export const PlanPageList: React.FC<PlanPageListProps> = ({ items, todayKey, describe, note }) => {
  const navigate = useNavigate();
  const { isLoggedToday, logVerses, removeVerses } = usePracticeLog();

  return (
    <>
      <ul className="plan-list">
        {items.map((item) => {
          const { id, kind, pageNumber, title, verseKeys } = item;
          const isDone = verseKeys.every((key) => isLoggedToday(key, kind));
          return (
            <li key={id} className={isDone ? "is-done" : ""}>
              <button
                type="button"
                className="plan-check"
                aria-pressed={isDone}
                aria-label={`Done: ${title}`}
                onClick={() =>
                  isDone ? removeVerses(verseKeys, todayKey, kind) : logVerses(verseKeys, kind)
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
                    Page {pageNumber} · {isDone ? "Done today" : describe(item)}
                  </span>
                </span>
                <ChevronRight size={18} className="muted" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {note && <p className="plan-note muted">{note}</p>}
    </>
  );
};
