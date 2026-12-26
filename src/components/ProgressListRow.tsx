import React from "react";
import { Check } from "lucide-react";
import type { MasteryAggregate } from "../types/memorization";

interface ProgressListRowProps {
  number: number;
  title: string;
  meta: string;
  arabicLabel?: string;
  agg: MasteryAggregate;
  onClick: () => void;
}

/** One surah or juz' in a list. The ring shows progress; the percentage only appears once started. */
export const ProgressListRow: React.FC<ProgressListRowProps> = ({
  number,
  title,
  meta,
  arabicLabel,
  agg,
  onClick,
}) => {
  const hasProgress = agg.memorizedCount > 0;

  return (
    <button type="button" className="surah-row-card" onClick={onClick}>
      <span
        className={`surah-ring-badge ${hasProgress ? "" : "is-muted"}`}
        style={
          {
            "--ring-pct": hasProgress ? Math.max(8, agg.completionPercent) : 0,
            "--ring-color": hasProgress
              ? agg.colorHex
              : "var(--aq-ring-track, var(--border-strong))",
          } as React.CSSProperties
        }
      >
        <span className="surah-ring-number">{number}</span>
        {agg.completionPercent === 100 && (
          <span className="surah-ring-check" aria-hidden="true">
            <Check size={10} strokeWidth={3} />
          </span>
        )}
      </span>

      <span className="surah-row-text">
        <span className="surah-row-title">{title}</span>
        <span className="surah-row-meta">{meta}</span>
      </span>

      <span className="surah-row-right">
        {arabicLabel && (
          <span className="surah-row-arabic" lang="ar" dir="rtl">
            {arabicLabel}
          </span>
        )}
        {hasProgress && (
          <span className="surah-row-pct" style={{ color: `color-mix(in srgb, ${agg.colorHex} 50%, var(--text-primary))` }}>
            {agg.completionPercent > 0 ? `${agg.completionPercent}%` : "<1%"}
          </span>
        )}
      </span>
    </button>
  );
};
