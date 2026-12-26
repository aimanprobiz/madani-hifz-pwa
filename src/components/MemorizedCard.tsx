import React, { useMemo } from "react";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import { computePageMastery, formatOneDecimal } from "../domain/pageMastery";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { countCompleted } from "../domain/progressStats";

interface MemorizedCardProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
}

export const MemorizedCard: React.FC<MemorizedCardProps> = ({ dataset, progressByVerse }) => {
  const { newVerses } = usePracticeLog();
  const mastery = useMemo(
    () => computePageMastery(dataset.pages, progressByVerse, newVerses),
    [dataset.pages, progressByVerse, newVerses]
  );
  const completed = useMemo(
    () => countCompleted(dataset, progressByVerse, newVerses),
    [dataset, progressByVerse, newVerses]
  );
  const levels = [
    { label: "Solid", pages: mastery.solidPages, color: "var(--mastery-solid)" },
    { label: "Shaky", pages: mastery.shakyPages, color: "var(--mastery-shaky)" },
    { label: "Weak", pages: mastery.weakPages, color: "var(--mastery-weak)" },
    ...(mastery.newPages > 0
      ? [{ label: "New", pages: mastery.newPages, color: "var(--mastery-new)" }]
      : []),
  ];

  return (
    <section className="card">
      <h2 className="progress-heading">Memorised</h2>
      <div className="row-between" style={{ alignItems: "baseline" }}>
        <div>
          <span className="today-big-number">{formatOneDecimal(mastery.memorizedPages)}</span>{" "}
          <span className="muted progress-unit">of {mastery.totalPages} pages</span>
        </div>
        <strong>{formatOneDecimal(mastery.percent)}%</strong>
      </div>

      <div
        className="mastery-bar"
        role="progressbar"
        aria-label="Quran memorised, by pages"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(mastery.percent * 10) / 10}
      >
        {levels.map(({ label, pages, color }) =>
          pages > 0 ? (
            <span
              key={label}
              style={{ width: `${(pages / mastery.totalPages) * 100}%`, background: color }}
            />
          ) : null
        )}
      </div>

      <div className="mastery-legend">
        {levels.map(({ label, pages, color }) => (
          <span key={label}>
            <span className="mastery-legend-dot" style={{ background: color }} />
            <strong>{formatOneDecimal(pages)}</strong> <span className="muted">{label}</span>
          </span>
        ))}
      </div>

      {mastery.newPages > 0 && (
        <p className="progress-note muted">New is hifz you logged but haven&apos;t graded yet.</p>
      )}

      <div className="progress-tiles">
        <div>
          <strong>{completed.surahs}</strong> <span className="muted">of 114</span>
          <div className="muted">Full surahs</div>
        </div>
        <div>
          <strong>{completed.juz}</strong> <span className="muted">of 30</span>
          <div className="muted">Full Juz&apos;</div>
        </div>
      </div>
    </section>
  );
};
