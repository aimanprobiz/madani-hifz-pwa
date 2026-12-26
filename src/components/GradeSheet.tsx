import React from "react";
import { createPortal } from "react-dom";
import { CheckCheck, X } from "lucide-react";
import type { MasteryLevel } from "../types/memorization";
import { BulkGradeButtons } from "./BulkGradeButtons";

interface GradeSheetProps {
  title: string;
  verseCount: number;
  gradedCount: number;
  confirmGrade?: boolean;
  /** Adds a button that opens the log sheet instead of grading. */
  onLog?: () => void;
  onApply: (status: MasteryLevel) => void;
  onClose: () => void;
}

/** Bottom sheet for grading a page, a surah or a juz' in one go. */
export const GradeSheet: React.FC<GradeSheetProps> = ({
  title,
  verseCount,
  gradedCount,
  confirmGrade,
  onLog,
  onApply,
  onClose,
}) =>
  createPortal(
    <div
      className="sheet-backdrop reader-menu-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      // Keeps swipes on the sheet from reaching the page behind it
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="sheet-panel reader-menu-panel" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <div className="reader-menu-heading">{title}</div>
            <div className="reader-menu-summary muted">
              {gradedCount} of {verseCount} verses graded
            </div>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close" autoFocus>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {onLog && (
          <section>
            <h2 className="reader-menu-label">Log what you recited</h2>
            <button
              type="button"
              className="btn"
              style={{ width: "100%" }}
              onClick={() => {
                onClose();
                onLog();
              }}
            >
              <CheckCheck size={17} aria-hidden="true" />
              <span>Log {title.toLowerCase()}</span>
            </button>
          </section>
        )}
        <section>
          <h2 className="reader-menu-label">How well do you know it by heart?</h2>
          <BulkGradeButtons
            verseCount={verseCount}
            gradedCount={gradedCount}
            confirmGrade={confirmGrade}
            onApply={(status) => {
              onApply(status);
              onClose();
            }}
          />
        </section>
      </div>
    </div>,
    document.body
  );
