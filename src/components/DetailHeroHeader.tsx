import React, { useState } from "react";
import { ArrowLeft, BookOpen, CalendarCheck, Check, MoreVertical } from "lucide-react";
import type { MasteryAggregate, MasteryLevel } from "../types/memorization";
import { GradeSheet } from "./GradeSheet";
import { SectionSummary } from "./SectionSummary";
import { LogKindPicker } from "./LogKindPicker";

interface DetailHeroHeaderProps {
  topLabel: string;
  title: string;
  subtitle: string;
  arabicLabel: string;
  agg: MasteryAggregate;
  quickLogMode: boolean;
  onBack: () => void;
  onOpenLog: () => void;
  onStopPicking: () => void;
  onOpenPageView: () => void;
  onApplyBulkStatus: (status: MasteryLevel) => void;
}

export const DetailHeroHeader: React.FC<DetailHeroHeaderProps> = ({
  topLabel,
  title,
  subtitle,
  arabicLabel,
  agg,
  quickLogMode,
  onBack,
  onOpenLog,
  onStopPicking,
  onOpenPageView,
  onApplyBulkStatus,
}) => {
  const [gradeOpen, setGradeOpen] = useState(false);

  return (
    <section className="detail-hero-card" aria-label={`${title} overview`}>
      <div className="detail-hero-topbar">
        <button
          type="button"
          className="detail-hero-icon-btn"
          onClick={onBack}
          aria-label="Back to the Mushaf"
        >
          <ArrowLeft size={20} strokeWidth={2.2} />
        </button>

        <span className="detail-hero-top-label">{topLabel}</span>

        <button
          type="button"
          className="detail-hero-icon-btn"
          onClick={() => setGradeOpen(true)}
          aria-label={`Grade all of ${topLabel}`}
          aria-haspopup="dialog"
        >
          <MoreVertical size={20} strokeWidth={2.2} />
        </button>
      </div>

      <SectionSummary title={title} subtitle={subtitle} arabicLabel={arabicLabel} agg={agg} />

      <div className="detail-hero-actions">
        <button
          type="button"
          className={`detail-hero-pill-btn ${quickLogMode ? "is-active" : ""}`}
          onClick={quickLogMode ? onStopPicking : onOpenLog}
        >
          {quickLogMode ? (
            <Check size={17} strokeWidth={2.4} />
          ) : (
            <CalendarCheck size={17} strokeWidth={2} />
          )}
          <span>{quickLogMode ? "Done" : "Log"}</span>
        </button>

        <button
          type="button"
          className="detail-hero-pill-btn"
          onClick={onOpenPageView}
        >
          <BookOpen size={17} strokeWidth={2} />
          <span>Open Mushaf</span>
        </button>
      </div>

      {quickLogMode && (
        <>
          <LogKindPicker />
          <p className="detail-hero-hint" role="status">
            Tap a verse to log it for today. Tap its eye to open it.
          </p>
        </>
      )}

      {gradeOpen && (
        <GradeSheet
          title={`Grade all of ${topLabel}`}
          verseCount={agg.totalVerses}
          gradedCount={agg.gradedCount}
          confirmGrade
          onApply={onApplyBulkStatus}
          onClose={() => setGradeOpen(false)}
        />
      )}
    </section>
  );
};
