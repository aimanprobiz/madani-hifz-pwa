import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  CalendarCheck,
  CheckCheck,
  Grid,
  Home,
  Layers,
  List,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import type { GradedMasteryLevel, MasteryLevel } from "../types/memorization";

interface ReaderMenuProps {
  pageNumber: number;
  summary: string;
  viewMode: "boxes" | "page";
  quickLogMode: boolean;
  allLoggedToday: boolean;
  gradedCount: number;
  onClose: () => void;
  onGoTo: (path: string) => void;
  onJumpPage: (targetPage: number) => void;
  onToggleQuickLog: () => void;
  onToggleLogAll: () => void;
  onApplyBulkStatus: (status: MasteryLevel) => void;
  onChangeViewMode: (mode: "boxes" | "page") => void;
}

const PLACES = [
  { path: "/surahs", label: "Surahs", icon: List },
  { path: "/juz", label: "Juz'", icon: Layers },
  { path: "/dashboard", label: "Today", icon: Home },
];

const GRADES: { id: GradedMasteryLevel; label: string }[] = [
  { id: "weak", label: "Weak" },
  { id: "shaky", label: "Shaky" },
  { id: "solid", label: "Solid" },
];

const VIEWS = [
  { id: "page", label: "Mushaf page", icon: BookOpen },
  { id: "boxes", label: "Verse boxes", icon: Grid },
] as const;

export const ReaderMenu: React.FC<ReaderMenuProps> = ({
  pageNumber,
  summary,
  viewMode,
  quickLogMode,
  allLoggedToday,
  gradedCount,
  onClose,
  onGoTo,
  onJumpPage,
  onToggleQuickLog,
  onToggleLogAll,
  onApplyBulkStatus,
  onChangeViewMode,
}) => {
  // While dragging, the slider shows a draft page; the reader moves on release
  const [draftPage, setDraftPage] = useState<number | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [message, setMessage] = useState("");
  const shownPage = draftPage ?? pageNumber;

  const jumpTo = (target: number) => {
    setDraftPage(null);
    setMessage("");
    setConfirmingClear(false);
    if (target !== pageNumber) onJumpPage(target);
  };
  const commitDraft = () => {
    if (draftPage !== null) jumpTo(draftPage);
  };

  const applyGrade = (status: MasteryLevel, done: string) => {
    onApplyBulkStatus(status);
    setConfirmingClear(false);
    setMessage(done);
  };

  return createPortal(
    <div
      className="sheet-backdrop reader-menu-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Page menu"
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="sheet-panel reader-menu-panel" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <div className="reader-menu-heading">Page {shownPage}</div>
            <div className="reader-menu-summary muted" role="status">
              {message || summary}
            </div>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close menu" autoFocus>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <section>
          <h2 className="reader-menu-label">Go to</h2>
          <div className="reader-menu-grid">
            {PLACES.map(({ path, label, icon: Icon }) => (
              <button key={path} type="button" className="btn" onClick={() => onGoTo(path)}>
                <Icon size={17} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div className="reader-menu-jump">
            <button
              type="button"
              className="btn"
              aria-label="Previous page"
              disabled={pageNumber <= 1}
              onClick={() => jumpTo(pageNumber - 1)}
            >
              <Minus size={17} aria-hidden="true" />
            </button>
            <input
              type="range"
              min={1}
              max={604}
              value={shownPage}
              aria-label="Jump to Mushaf page"
              onChange={(e) => setDraftPage(Number(e.target.value))}
              onPointerUp={commitDraft}
              onTouchEnd={commitDraft}
              onKeyUp={commitDraft}
            />
            <button
              type="button"
              className="btn"
              aria-label="Next page"
              disabled={pageNumber >= 604}
              onClick={() => jumpTo(pageNumber + 1)}
            >
              <Plus size={17} aria-hidden="true" />
            </button>
          </div>
        </section>

        <section>
          <h2 className="reader-menu-label">Log today&apos;s practice</h2>
          <div className="reader-menu-grid is-two">
            <button
              type="button"
              className={`btn ${allLoggedToday ? "is-on" : ""}`}
              aria-pressed={allLoggedToday}
              onClick={() => {
                onToggleLogAll();
                setMessage(allLoggedToday ? "Page removed from today" : "Whole page logged today");
              }}
            >
              <CheckCheck size={17} aria-hidden="true" />
              <span>{allLoggedToday ? "Page logged" : "Log whole page"}</span>
            </button>
            <button
              type="button"
              className={`btn ${quickLogMode ? "is-on" : ""}`}
              aria-pressed={quickLogMode}
              onClick={() => {
                onToggleQuickLog();
                onClose();
              }}
            >
              <CalendarCheck size={17} aria-hidden="true" />
              <span>{quickLogMode ? "Stop picking" : "Pick verses"}</span>
            </button>
          </div>
        </section>

        <section>
          <h2 className="reader-menu-label">Grade the whole page</h2>
          <div className="reader-menu-grid">
            {GRADES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className="btn"
                onClick={() => applyGrade(id, `Whole page graded ${label}`)}
              >
                <span className={`reader-dot is-${id}`} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          {gradedCount > 0 &&
            (confirmingClear ? (
              <div className="reader-menu-confirm">
                <span>
                  Clear {gradedCount} {gradedCount === 1 ? "grade" : "grades"}?
                </span>
                <button type="button" className="btn" onClick={() => setConfirmingClear(false)}>
                  Keep
                </button>
                <button
                  type="button"
                  className="btn is-danger"
                  onClick={() => applyGrade("unmemorized", "Grades cleared")}
                >
                  Clear
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="reader-menu-clear"
                onClick={() => setConfirmingClear(true)}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Clear this page&apos;s grades</span>
              </button>
            ))}
        </section>

        <section>
          <h2 className="reader-menu-label">View</h2>
          <div className="reader-menu-grid is-two">
            {VIEWS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`btn ${viewMode === id ? "is-on" : ""}`}
                aria-pressed={viewMode === id}
                onClick={() => {
                  onChangeViewMode(id);
                  onClose();
                }}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>,
    document.body
  );
};
