import React from "react";
import type { PageVerseSlot, SurahPageBanner } from "../types/quran";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";

interface VerseBoxGridProps {
  banners: SurahPageBanner[];
  verses: PageVerseSlot[];
  progressByVerse: Record<string, VerseProgressRecord>;
  onSelectVerse: (verseKey: string) => void;
}

function getBoxStyle(status: MasteryLevel): React.CSSProperties {
  if (status === "weak") {
    return {
      backgroundColor: "color-mix(in srgb, var(--mastery-weak) 16%, var(--bg-surface))",
      borderColor: "var(--mastery-weak)",
      color: "var(--text-primary)",
    };
  }
  if (status === "shaky") {
    return {
      backgroundColor: "color-mix(in srgb, var(--mastery-shaky) 18%, var(--bg-surface))",
      borderColor: "var(--mastery-shaky)",
      color: "var(--text-primary)",
    };
  }
  if (status === "solid") {
    return {
      backgroundColor: "color-mix(in srgb, var(--mastery-solid) 16%, var(--bg-surface))",
      borderColor: "var(--mastery-solid)",
      color: "var(--text-primary)",
    };
  }
  return {
    backgroundColor: "var(--mastery-unmem-bg)",
    borderColor: "var(--mastery-unmem-border)",
    color: "var(--mastery-unmem-text)",
  };
}

export const VerseBoxGrid: React.FC<VerseBoxGridProps> = ({
  banners,
  verses,
  progressByVerse,
  onSelectVerse,
}) => {
  return (
    <section aria-label="Page verse boxes">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
        {banners.map((b) => (
          <span key={`${b.surahNumber}-${b.startsOnPage}`} className="pill">
            <span>{b.nameTransliterated}</span>
            <span style={{ fontWeight: 700 }}>{b.nameArabic}</span>
          </span>
        ))}
      </div>

      <div className="verse-box-grid">
        {verses.map((slot) => {
          const rec = progressByVerse[slot.verseKey];
          const status: MasteryLevel = rec?.status ?? "unmemorized";
          return (
            <button
              key={slot.verseKey}
              type="button"
              className="verse-box ed-verse-box" data-mastery-status={status}
              style={getBoxStyle(status)}
              onClick={() => onSelectVerse(slot.verseKey)}
              aria-label={`Verse ${slot.verseKey}, status ${status}`}
            >
              <span style={{ fontSize: "15px", fontWeight: 700, lineHeight: 1.1 }}>
                {slot.verseNumber}
              </span>
              <span style={{ fontSize: "10px", opacity: 0.85 }}>{slot.verseKey}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
