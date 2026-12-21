import React from "react";
import { Eye } from "lucide-react";
import type { PageVerseSlot, SurahPageBanner } from "../types/quran";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";

interface VerseBoxGridProps {
  banners: SurahPageBanner[];
  verses: PageVerseSlot[];
  progressByVerse: Record<string, VerseProgressRecord>;
  onSelectVerse: (verseKey: string) => void;
  loggedTodaySet?: Set<string>;
  onToggleQuickLog?: (verseKey: string) => void;
}

function getBaseBoxStyle(status: MasteryLevel): React.CSSProperties {
  switch (status) {
    case "weak":
      return {
        backgroundColor: "color-mix(in srgb, var(--mastery-weak) 16%, var(--bg-surface))",
        borderColor: "var(--mastery-weak)",
        color: "var(--text-primary)",
      };
    case "shaky":
      return {
        backgroundColor: "color-mix(in srgb, var(--mastery-shaky) 18%, var(--bg-surface))",
        borderColor: "var(--mastery-shaky)",
        color: "var(--text-primary)",
      };
    case "solid":
      return {
        backgroundColor: "color-mix(in srgb, var(--mastery-solid) 16%, var(--bg-surface))",
        borderColor: "var(--mastery-solid)",
        color: "var(--text-primary)",
      };
    default:
      return {
        backgroundColor: "var(--mastery-unmem-bg)",
        borderColor: "var(--mastery-unmem-border)",
        color: "var(--mastery-unmem-text)",
      };
  }
}

export const VerseBoxGrid: React.FC<VerseBoxGridProps> = ({
  banners,
  verses,
  progressByVerse,
  onSelectVerse,
  loggedTodaySet,
  onToggleQuickLog,
}) => {
  const quickLogEnabled = Boolean(onToggleQuickLog);

  return (
    <section aria-label="Page verse boxes">
      {banners.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
          {banners.map((b) => (
            <span key={`${b.surahNumber}-${b.startsOnPage}`} className="pill">
              <span>{b.nameTransliterated}</span>
              <span style={{ fontWeight: 700 }}>{b.nameArabic}</span>
            </span>
          ))}
        </div>
      )}

      <div className="verse-box-grid">
        {verses.map((slot) => {
          const rec = progressByVerse[slot.verseKey];
          const status: MasteryLevel = rec?.status ?? "unmemorized";
          const isLoggedToday = loggedTodaySet?.has(slot.verseKey) ?? false;
          const base = getBaseBoxStyle(status);

          const style: React.CSSProperties = quickLogEnabled
            ? {
                ...base,
                width: "100%",
                borderWidth: "1.5px",
                borderStyle: isLoggedToday ? "dotted" : "solid",
                backgroundColor:
                  isLoggedToday && status === "unmemorized"
                    ? "color-mix(in srgb, var(--mastery-logged-unmem, #2563eb) 18%, var(--bg-surface))"
                    : base.backgroundColor,
                borderColor:
                  isLoggedToday && status === "unmemorized"
                    ? "var(--mastery-logged-unmem, #2563eb)"
                    : base.borderColor,
              }
            : {
                ...base,
                width: "100%",
              };

          return (
            <div key={slot.verseKey} style={{ position: "relative", width: "100%" }}>
              <button
                type="button"
                className={`verse-box ed-verse-box ${
                  quickLogEnabled ? (isLoggedToday ? "is-logged" : "is-unlogged") : ""
                }`}
                data-mastery-status={status}
                style={style}
                onClick={() =>
                  onToggleQuickLog
                    ? onToggleQuickLog(slot.verseKey)
                    : onSelectVerse(slot.verseKey)
                }
                aria-label={
                  quickLogEnabled
                    ? `Verse ${slot.verseKey}, ${
                        isLoggedToday ? "logged today" : "not logged today"
                      }, status ${status}`
                    : `Verse ${slot.verseKey}, status ${status}`
                }
              >
                <span style={{ fontSize: "15px", fontWeight: 700, lineHeight: 1.1 }}>
                  {slot.verseNumber}
                </span>
                <span style={{ fontSize: "10px", opacity: 0.9 }}>{slot.verseKey}</span>
              </button>

              {quickLogEnabled && (
                <button
                  type="button"
                  className="log-eye-chip"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectVerse(slot.verseKey);
                  }}
                  aria-label={`Peek and grade verse ${slot.verseKey}`}
                  title={`Peek ${slot.verseKey}`}
                >
                  <Eye size={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
