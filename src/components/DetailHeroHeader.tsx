import React, { useState } from "react";
import { ArrowLeft, BookOpen, CalendarCheck, Check, MoreVertical } from "lucide-react";
import type { MasteryAggregate, MasteryLevel } from "../types/memorization";
import { GradeSheet } from "./GradeSheet";
import { LogKindPicker } from "./LogKindPicker";

interface DetailHeroHeaderProps {
  topLabel: string;
  title: string;
  subtitle: string;
  arabicLabel: string;
  agg: MasteryAggregate;
  quickLogMode: boolean;
  pageViewAriaLabel: string;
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
  pageViewAriaLabel,
  onBack,
  onOpenLog,
  onStopPicking,
  onOpenPageView,
  onApplyBulkStatus,
}) => {
  const [gradeOpen, setGradeOpen] = useState(false);

  const total = Math.max(1, agg.totalVerses);
  const weakPct = (agg.weakCount / total) * 100;
  const shakyPct = (agg.shakyCount / total) * 100;
  const solidPct = (agg.solidCount / total) * 100;
  const hasProgress = agg.memorizedCount > 0;
  const ringPct = hasProgress ? Math.max(4, agg.completionPercent) : 0;
  const ringColor = hasProgress ? agg.colorHex : "var(--aq-ring-track, var(--border-strong))";

  return (
    <section className="detail-hero-card" aria-label={`${title} overview`}>
      <div className="detail-hero-topbar">
        <button
          type="button"
          className="detail-hero-icon-btn"
          onClick={onBack}
          aria-label="Go back"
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

      <div className="detail-hero-identity">
        <div
          className="detail-hero-ring"
          style={
            {
              "--hero-ring-pct": ringPct,
              "--hero-ring-color": ringColor,
            } as React.CSSProperties
          }
          aria-label={`${agg.completionPercent}% memorized`}
        >
          <span className="detail-hero-ring-value" style={{ color: ringColor }}>
            {agg.completionPercent}%
          </span>
        </div>

        <div className="detail-hero-title-group">
          <h1 className="detail-hero-title">{title}</h1>
          <div className="detail-hero-subtitle">{subtitle}</div>
        </div>

        <span className="detail-hero-arabic" lang="ar" dir="rtl">
          {arabicLabel}
        </span>
      </div>

      <div
        className="detail-hero-seg-track"
        role="img"
        aria-label={`${agg.weakCount} weak, ${agg.shakyCount} shaky, ${agg.solidCount} solid out of ${agg.totalVerses} verses`}
      >
        {weakPct > 0 && (
          <div className="detail-hero-seg is-weak" style={{ width: `${weakPct}%` }} />
        )}
        {shakyPct > 0 && (
          <div className="detail-hero-seg is-shaky" style={{ width: `${shakyPct}%` }} />
        )}
        {solidPct > 0 && (
          <div className="detail-hero-seg is-solid" style={{ width: `${solidPct}%` }} />
        )}
      </div>

      <div className="detail-hero-legend">
        <span className="detail-hero-legend-item">
          <span className="detail-hero-dot is-weak" />
          <strong>{agg.weakCount}</strong>
          <span className="detail-hero-legend-label">Weak</span>
        </span>
        <span className="detail-hero-legend-item">
          <span className="detail-hero-dot is-shaky" />
          <strong>{agg.shakyCount}</strong>
          <span className="detail-hero-legend-label">Shaky</span>
        </span>
        <span className="detail-hero-legend-item">
          <span className="detail-hero-dot is-solid" />
          <strong>{agg.solidCount}</strong>
          <span className="detail-hero-legend-label">Solid</span>
        </span>
      </div>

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
          aria-label={pageViewAriaLabel}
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
          gradedCount={agg.memorizedCount}
          confirmGrade
          onApply={onApplyBulkStatus}
          onClose={() => setGradeOpen(false)}
        />
      )}
    </section>
  );
};
