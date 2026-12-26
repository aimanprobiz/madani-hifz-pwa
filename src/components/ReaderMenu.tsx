import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, Check, ChevronDown, ChevronRight, Minus, MousePointerClick, Plus, X } from "lucide-react";
import type { MasteryAggregate, MasteryLevel } from "../types/memorization";
import type { QuranSection } from "../domain/quranSection";
import { BulkGradeButtons } from "./BulkGradeButtons";
import { SectionSummary } from "./SectionSummary";

interface ReaderMenuProps {
  pageNumber: number;
  /** The surah or Juz' shown at the top. */
  section: QuranSection;
  sectionAggregate: MasteryAggregate;
  summary: string;
  quickLogMode: boolean;
  verseCount: number;
  gradedCount: number;
  onClose: () => void;
  onOpenOverview: () => void;
  onJumpPage: (targetPage: number) => void;
  onToggleQuickLog: () => void;
  /** What the last log was, such as "Reading". One tap logs the page as the same. */
  logKindLabel: string;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  isPageLogged: boolean;
  onLogPage: () => void;
  onOpenLogOptions: () => void;
  onApplyBulkStatus: (status: MasteryLevel) => void;
}

export const ReaderMenu: React.FC<ReaderMenuProps> = ({
  pageNumber,
  section,
  sectionAggregate,
  summary,
  quickLogMode,
  verseCount,
  gradedCount,
  onClose,
  onOpenOverview,
  onJumpPage,
  onToggleQuickLog,
  logKindLabel,
  isBookmarked,
  onToggleBookmark,
  isPageLogged,
  onLogPage,
  onOpenLogOptions,
  onApplyBulkStatus,
}) => {
  // While dragging, the slider shows a draft page; the reader moves on release
  const [draftPage, setDraftPage] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const shownPage = draftPage ?? pageNumber;

  const jumpTo = (target: number) => {
    setDraftPage(null);
    setMessage("");
    if (target !== pageNumber) onJumpPage(target);
  };
  const commitDraft = () => {
    if (draftPage !== null) jumpTo(draftPage);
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
        <div className="reader-menu-top">
          <button
            type="button"
            className={`btn ${isBookmarked ? "is-on" : ""}`}
            aria-pressed={isBookmarked}
            aria-label={`Reading bookmark on page ${pageNumber}`}
            onClick={onToggleBookmark}
          >
            <Bookmark size={17} fill={isBookmarked ? "currentColor" : "none"} aria-hidden="true" />
            <span>{isBookmarked ? "Bookmarked" : "Bookmark"}</span>
          </button>
          <span className="detail-hero-top-label">{section.label}</span>
          <button type="button" className="btn" onClick={onClose} aria-label="Close menu" autoFocus>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          className="reader-menu-overview"
          onClick={onOpenOverview}
          aria-label={`${section.title}, ${sectionAggregate.completionPercent}% memorized. See all verses`}
        >
          <SectionSummary
            titleAs="span"
            title={section.title}
            subtitle={section.subtitle}
            arabicLabel={section.arabicLabel}
            agg={sectionAggregate}
          />
          <span className="reader-menu-overview-more">
            See all verses <ChevronRight size={16} aria-hidden="true" />
          </span>
        </button>

        <section>
          <div className="reader-menu-grade-head">
            <h2 className="reader-menu-label">Grade the whole page</h2>
            <span className="muted" role="status">
              {message || summary}
            </span>
          </div>
          <BulkGradeButtons
            key={pageNumber}
            verseCount={verseCount}
            gradedCount={gradedCount}
            onApply={(status, label) => {
              onApplyBulkStatus(status);
              setMessage(
                status === "unmemorized" ? "Grades cleared" : `Whole page graded ${label}`
              );
            }}
          />
        </section>

        <section>
          <div className="reader-log-split">
            <button
              type="button"
              className="btn btn-primary"
              disabled={isPageLogged}
              onClick={onLogPage}
            >
              <Check size={18} strokeWidth={2.6} aria-hidden="true" />
              <span>
                {isPageLogged ? "Logged" : "Log page"} as {logKindLabel}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onOpenLogOptions}
              aria-label="More log options"
              aria-haspopup="dialog"
            >
              <ChevronDown size={20} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            className="reader-menu-clear"
            onClick={() => {
              onToggleQuickLog();
              onClose();
            }}
          >
            <MousePointerClick size={15} aria-hidden="true" />
            <span>{quickLogMode ? "Stop picking verses" : "Pick verses one by one"}</span>
          </button>
        </section>

        <section>
          <h2 className="reader-menu-heading">Page {shownPage}</h2>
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
      </div>
    </div>,
    document.body
  );
};
