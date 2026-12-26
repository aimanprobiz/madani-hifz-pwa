import React from "react";
import type { MasteryAggregate } from "../types/memorization";

interface SectionSummaryProps {
  title: string;
  subtitle: string;
  arabicLabel: string;
  agg: MasteryAggregate;
  /** Use "span" inside a button, where headings aren't allowed. */
  titleAs?: "h1" | "span";
}

/** Progress ring, name and grade counts of a surah or Juz'. */
export const SectionSummary: React.FC<SectionSummaryProps> = ({
  title,
  subtitle,
  arabicLabel,
  agg,
  titleAs: Title = "h1",
}) => {
  const hasProgress = agg.memorizedCount > 0;
  const ringPct = hasProgress ? Math.max(4, agg.completionPercent) : 0;
  const ringColor = hasProgress ? agg.colorHex : "var(--aq-ring-track, var(--border-strong))";
  const grades = [
    { id: "weak", label: "Weak", count: agg.weakCount },
    { id: "shaky", label: "Shaky", count: agg.shakyCount },
    { id: "solid", label: "Solid", count: agg.solidCount },
    { id: "ungraded", label: "New", count: agg.newCount },
  ];

  return (
    <>
      <span className="detail-hero-identity">
        <span
          className="detail-hero-ring"
          style={
            {
              "--hero-ring-pct": ringPct,
              "--hero-ring-color": ringColor,
            } as React.CSSProperties
          }
          aria-label={`${agg.completionPercent}% memorized`}
        >
          <span
            className="detail-hero-ring-value"
            style={{
              color: hasProgress
                ? `color-mix(in srgb, ${ringColor} 50%, var(--text-primary))`
                : "var(--text-secondary)",
            }}
          >
            {agg.completionPercent}%
          </span>
        </span>

        <span className="detail-hero-title-group">
          <Title className="detail-hero-title">{title}</Title>
          <span className="detail-hero-subtitle">{subtitle}</span>
        </span>

        <span className="detail-hero-arabic" lang="ar" dir="rtl">
          {arabicLabel}
        </span>
      </span>

      <span
        className="detail-hero-seg-track"
        role="img"
        aria-label={`${agg.weakCount} weak, ${agg.shakyCount} shaky, ${agg.solidCount} solid, ${agg.newCount} new out of ${agg.totalVerses} verses`}
      >
        {grades.map(
          ({ id, count }) =>
            count > 0 && (
              <span
                key={id}
                className={`detail-hero-seg is-${id}`}
                style={{ width: `${(count / Math.max(1, agg.totalVerses)) * 100}%` }}
              />
            )
        )}
      </span>

      <span className="detail-hero-legend">
        {grades.map(
          ({ id, label, count }) =>
            (id !== "ungraded" || count > 0) && (
              <span key={id} className="detail-hero-legend-item">
                <span className={`detail-hero-dot is-${id}`} />
                <strong>{count}</strong>
                <span className="detail-hero-legend-label">{label}</span>
              </span>
            )
        )}
      </span>
    </>
  );
};
