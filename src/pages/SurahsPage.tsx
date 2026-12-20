import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import { computeMasteryAggregate } from "../domain/masteryRollup";

interface SurahsPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
}

export const SurahsPage: React.FC<SurahsPageProps> = ({ dataset, progressByVerse }) => {
  const navigate = useNavigate();

  const surahItems = useMemo(() => {
    return dataset.surahs.map((surah) => {
      const keys = Array.from({ length: surah.verseCount }, (_, i) => `${surah.number}:${i + 1}`);
      const agg = computeMasteryAggregate(keys, progressByVerse);
      return { surah, agg };
    });
  }, [dataset.surahs, progressByVerse]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {surahItems.map(({ surah, agg }) => {
        const hasProgress = agg.memorizedCount > 0;
        const isComplete = agg.completionPercent === 100;
        const ringPct = hasProgress ? Math.max(8, agg.completionPercent) : 0;
        const ringColor = hasProgress ? agg.colorHex : "var(--aq-ring-track, var(--border-strong))";

        return (
          <button
            key={surah.number}
            type="button"
            className="surah-row-card"
            onClick={() => navigate(`/surah/${surah.number}`)}
          >
            <div className="surah-row-top">
              <div className="surah-row-left">
                <span
                  className={`surah-ring-badge ${hasProgress ? "" : "is-muted"}`}
                  style={
                    {
                      "--ring-pct": ringPct,
                      "--ring-color": ringColor,
                    } as React.CSSProperties
                  }
                >
                  <span className="surah-ring-number">{surah.number}</span>
                  {isComplete && (
                    <span className="surah-ring-check" aria-hidden="true">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </span>

                <div>
                  <div className="surah-row-title">{surah.nameTransliterated}</div>
                  <div className="surah-row-meta">
                    {surah.revelationType} · {surah.verseCount} verses · Page {surah.startPage} · Juz&apos;{" "}
                    {surah.juzNumbers.join(", ")}
                  </div>
                </div>
              </div>

              <div className="surah-row-right">
                <span className="surah-row-arabic" lang="ar" dir="rtl">
                  {surah.nameArabic}
                </span>
                <span
                  className="surah-row-pct"
                  style={{ color: hasProgress ? agg.colorHex : "var(--text-muted)" }}
                >
                  {agg.completionPercent}%
                </span>
              </div>
            </div>

            <div
              className="surah-row-track"
              role="progressbar"
              aria-label={`${surah.nameTransliterated} mastery progress`}
              aria-valuenow={agg.completionPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="surah-row-fill"
                style={{
                  width: `${agg.completionPercent}%`,
                  backgroundColor: hasProgress ? agg.colorHex : "transparent",
                }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
};