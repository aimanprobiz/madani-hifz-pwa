import React from "react";
import { Eye } from "lucide-react";
import type { PageVerseSlot, SurahPageBanner } from "../types/quran";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import { usePracticeLog } from "../hooks/usePracticeLog";

interface VerseBoxGridProps {
  banners: SurahPageBanner[];
  verses: PageVerseSlot[];
  progressByVerse: Record<string, VerseProgressRecord>;
  onSelectVerse: (verseKey: string) => void;
  onToggleQuickLog?: (verseKey: string) => void;
}

/** "new" is hifz that was logged but not graded yet. */
type BoxStatus = MasteryLevel | "new";

const STATUS_LABELS: Record<BoxStatus, string> = {
  unmemorized: "not graded",
  new: "new, not graded yet",
  weak: "weak",
  shaky: "shaky",
  solid: "solid",
};

function getBaseBoxStyle(status: BoxStatus): React.CSSProperties {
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
    case "new":
      return {
        backgroundColor: "color-mix(in srgb, var(--mastery-new) 12%, var(--bg-surface))",
        borderColor: "var(--mastery-new)",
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
  onToggleQuickLog,
}) => {
  const { newVerses, loggedToday, loggedTodayAnyKind } = usePracticeLog();
  const quickLogEnabled = Boolean(onToggleQuickLog);
  // While picking verses, only the chosen kind counts, because a tap adds or removes that kind
  const markedAsLogged = quickLogEnabled ? loggedToday : loggedTodayAnyKind;

  // Verse numbers restart with each surah, so name the surahs when a page has several
  const groups: PageVerseSlot[][] = [];
  for (const slot of verses) {
    const current = groups[groups.length - 1];
    if (current?.[0].surahNumber === slot.surahNumber) current.push(slot);
    else groups.push([slot]);
  }

  const renderBox = (slot: PageVerseSlot) => {
    const grade = progressByVerse[slot.verseKey]?.status ?? "unmemorized";
    const status: BoxStatus =
      grade === "unmemorized" && newVerses.has(slot.verseKey) ? "new" : grade;
    const isLoggedToday = markedAsLogged.has(slot.verseKey);
    const base = getBaseBoxStyle(status);

    const style: React.CSSProperties = quickLogEnabled || isLoggedToday
      ? {
          ...base,
          width: "100%",
          borderWidth: "1.5px",
          borderStyle: isLoggedToday ? "solid" : "dotted",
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
            isLoggedToday ? "is-logged" : quickLogEnabled ? "is-unlogged" : ""
          }`}
          data-mastery-status={status}
          style={style}
          onClick={() =>
            onToggleQuickLog
              ? onToggleQuickLog(slot.verseKey)
              : onSelectVerse(slot.verseKey)
          }
          aria-label={
            quickLogEnabled || isLoggedToday
              ? `Verse ${slot.verseKey}, ${
                  isLoggedToday ? "logged today" : "not logged today"
                }, ${STATUS_LABELS[status]}`
              : `Verse ${slot.verseKey}, ${STATUS_LABELS[status]}`
          }
        >
          {slot.verseNumber}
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
            <Eye size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    );
  };

  return (
    <section aria-label="Page verse boxes">
      {groups.map((group) => {
        const banner = banners.find((b) => b.surahNumber === group[0].surahNumber);
        return (
          <React.Fragment key={group[0].verseKey}>
            {groups.length > 1 && banner && (
              <h3 className="verse-box-heading">
                <span>{banner.nameTransliterated}</span>
                <span lang="ar" dir="rtl">
                  {banner.nameArabic}
                </span>
              </h3>
            )}
            <div className="verse-box-grid">{group.map(renderBox)}</div>
          </React.Fragment>
        );
      })}
    </section>
  );
};
