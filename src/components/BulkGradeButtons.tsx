import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { GradedMasteryLevel, MasteryLevel } from "../types/memorization";

interface BulkGradeButtonsProps {
  verseCount: number;
  gradedCount: number;
  /** Ask first when one tap would grade a lot of verses. Clearing always asks. */
  confirmGrade?: boolean;
  onApply: (status: MasteryLevel, label: string) => void;
}

const GRADES: { id: GradedMasteryLevel; label: string }[] = [
  { id: "weak", label: "Weak" },
  { id: "shaky", label: "Shaky" },
  { id: "solid", label: "Solid" },
];

export const BulkGradeButtons: React.FC<BulkGradeButtonsProps> = ({
  verseCount,
  gradedCount,
  confirmGrade = false,
  onApply,
}) => {
  const [pending, setPending] = useState<{ status: MasteryLevel; label: string } | null>(null);
  const isClearing = pending?.status === "unmemorized";

  const apply = (status: MasteryLevel, label: string) => {
    setPending(null);
    onApply(status, label);
  };

  return (
    <>
      <div className="reader-menu-grid">
        {GRADES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="btn"
            onClick={() => (confirmGrade ? setPending({ status: id, label }) : apply(id, label))}
          >
            <span className={`reader-dot is-${id}`} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      {pending ? (
        <div className="reader-menu-confirm">
          <span>
            {isClearing
              ? `Clear ${gradedCount} ${gradedCount === 1 ? "grade" : "grades"}?`
              : `Grade ${verseCount} verses ${pending.label}?`}
          </span>
          <button type="button" className="btn" onClick={() => setPending(null)}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${isClearing ? "is-danger" : "btn-primary"}`}
            onClick={() => apply(pending.status, pending.label)}
          >
            {isClearing ? "Clear" : "Yes"}
          </button>
        </div>
      ) : (
        gradedCount > 0 && (
          <button
            type="button"
            className="reader-menu-clear"
            onClick={() => setPending({ status: "unmemorized", label: "Clear" })}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Clear grades</span>
          </button>
        )
      )}
    </>
  );
};
