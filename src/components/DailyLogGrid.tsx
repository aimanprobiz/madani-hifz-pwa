import React, { useMemo } from "react";
import { Eye, Layers } from "lucide-react";
import type { PageVerseSlot, SurahInfo } from "../types/quran";
import type { GradedMasteryLevel, MasteryLevel, VerseProgressRecord } from "../types/memorization";
import type { DailyLogScopeType } from "../types/dailyLog";
import { groupVersesForDailyLog } from "../domain/dailyLogGrouping";

interface DailyLogGridProps {
  verses: PageVerseSlot[];
  surahs: SurahInfo[];
  scopeType: DailyLogScopeType;
  scopeId: number;
  showPageSections: boolean;
  loggedSet: Set<string>;
  progressByVerse: Record<string, VerseProgressRecord>;
  defaultTapStrength: GradedMasteryLevel;
  onToggleQuickLog: (verseKey: string) => void;
  onInspectVerse: (verseKey: string) => void;
  onBulkSetLogged: (verseKeys: string[], status: MasteryLevel) => void;
}

function getStyle(status: MasteryLevel, isLoggedToday: boolean): React.CSSProperties {
  if (!isLoggedToday) {
    const masteryTint =
      status === "weak"
        ? "var(--mastery-weak)"
        : status === "shaky"
        ? "var(--mastery-shaky)"
        : status === "solid"
        ? "var(--mastery-solid)"
        : null;

    return {
      backgroundColor: masteryTint
        ? `color-mix(in srgb, ${masteryTint} 10%, var(--bg-surface-alt))`
        : "var(--mastery-unmem-bg)",
      borderColor: masteryTint
        ? `color-mix(in srgb, ${masteryTint} 45%, var(--border-subtle))`
        : "var(--mastery-unmem-border)",
      borderStyle: "solid",
      borderWidth: "1.5px",
      opacity: masteryTint ? 0.86 : 0.75,
      color: "var(--text-primary)",
    };
  }

  if (status === "weak") {
    return {
      backgroundColor: "color-mix(in srgb, var(--mastery-weak) 22%, var(--bg-surface))",
      borderColor: "var(--mastery-weak)",
      borderWidth: "2.5px",
      opacity: 1,
      color: "var(--text-primary)",
    };
  }
  if (status === "shaky") {
    return {
      backgroundColor: "color-mix(in srgb, var(--mastery-shaky) 24%, var(--bg-surface))",
      borderColor: "var(--mastery-shaky)",
      borderWidth: "2.5px",
      opacity: 1,
      color: "var(--text-primary)",
    };
  }
  if (status === "solid") {
    return {
      backgroundColor: "color-mix(in srgb, var(--mastery-solid) 22%, var(--bg-surface))",
      borderColor: "var(--mastery-solid)",
      borderWidth: "2.5px",
      opacity: 1,
      color: "var(--text-primary)",
    };
  }
  return {
    backgroundColor: "color-mix(in srgb, var(--mastery-logged-unmem, #2563eb) 20%, var(--bg-surface))",
    borderColor: "var(--mastery-logged-unmem, #2563eb)",
    borderStyle: "solid",
    borderWidth: "2.5px",
    opacity: 1,
    color: "var(--text-primary)",
  };
}

export const DailyLogGrid: React.FC<DailyLogGridProps> = ({
  verses,
  surahs,
  scopeType,
  scopeId,
  showPageSections,
  loggedSet,
  progressByVerse,
  defaultTapStrength,
  onToggleQuickLog,
  onInspectVerse,
  onBulkSetLogged,
}) => {
  const grouped = useMemo(
    () => groupVersesForDailyLog(verses, surahs, scopeType, showPageSections),
    [verses, surahs, scopeType, showPageSections]
  );

  const scopeLabel =
    scopeType === "page"
      ? `Page ${scopeId}`
      : scopeType === "surah"
      ? `Surah ${scopeId}`
      : `Juz' ${scopeId}`;

  const renderVerseBoxes = (slots: PageVerseSlot[], keyPrefix: string) => (
    <div className="verse-box-grid">
      {slots.map((slot) => {
        const status: MasteryLevel = progressByVerse[slot.verseKey]?.status ?? "unmemorized";
        const isLoggedToday = loggedSet.has(slot.verseKey);
        const masteryDotColor =
          status === "weak"
            ? "var(--mastery-weak)"
            : status === "shaky"
            ? "var(--mastery-shaky)"
            : status === "solid"
            ? "var(--mastery-solid)"
            : null;

        return (
          <div
            key={`${keyPrefix}:${slot.verseKey}`}
            style={{ position: "relative", width: "100%" }}
          >
            <button
              type="button"
              className={`verse-box ${isLoggedToday ? "is-logged" : "is-unlogged"}`}
              style={{ width: "100%", ...getStyle(status, isLoggedToday) }}
              onClick={() => onToggleQuickLog(slot.verseKey)}
              aria-label={`Verse ${slot.verseKey}, ${isLoggedToday ? "logged" : "not logged"}, status ${status}`}
            >
              <span>{slot.verseNumber}</span>
              {!isLoggedToday && masteryDotColor && (
                <span
                  aria-hidden="true"
                  style={{
                    width: "7px",
                    height: "7px",
                    borderRadius: "999px",
                    backgroundColor: masteryDotColor,
                    opacity: 0.9,
                  }}
                />
              )}
            </button>

            <button
              type="button"
              className="log-eye-chip"
              onClick={(e) => {
                e.stopPropagation();
                onInspectVerse(slot.verseKey);
              }}
              aria-label={`Peek and edit strength for verse ${slot.verseKey}`}
              title={`Peek ${slot.verseKey}`}
            >
              <Eye size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );

  const renderBulkActions = (keys: string[], compact = false) => (
    <div style={{ display: "inline-flex", gap: "6px", alignItems: "center", flexShrink: 0 }}>
      <button
        type="button"
        className="btn"
        style={{
          minHeight: compact ? "28px" : "30px",
          padding: compact ? "2px 8px" : "3px 9px",
          fontSize: "11px",
          whiteSpace: "nowrap",
        }}
        onClick={() => onBulkSetLogged(keys, defaultTapStrength)}
      >
        Log ({keys.length})
      </button>
      <button
        type="button"
        className="btn log-clear-ghost"
        style={{
          minHeight: compact ? "28px" : "30px",
          padding: compact ? "2px 7px" : "3px 8px",
          fontSize: "11px",
          whiteSpace: "nowrap",
        }}
        onClick={() => onBulkSetLogged(keys, "unmemorized")}
      >
        Clear
      </button>
    </div>
  );

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div className="row-between" style={{ gap: "8px" }}>
        <div style={{ fontSize: "13px", fontWeight: 700 }}>{scopeLabel}</div>
        <div style={{ fontSize: "12px", whiteSpace: "nowrap" }} className="muted">
          {verses.length} verses
        </div>
      </div>

      {verses.length === 0 ? (
        <div
          style={{
            padding: "18px",
            borderRadius: "12px",
            background: "var(--bg-surface-alt)",
            textAlign: "center",
            fontSize: "13px",
          }}
          className="muted"
        >
          No verses in this scope.
        </div>
      ) : grouped.kind === "surah-pages" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {grouped.pageSections.map((sec) => (
            <section
              key={`page-${sec.pageNumber}`}
              aria-label={`Page ${sec.pageNumber} verse boxes`}
              style={{
                padding: "10px 12px",
                borderRadius: "12px",
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderLeft: "3px solid var(--accent-primary)",
              }}
            >
              <div className="row-between" style={{ marginBottom: "8px", gap: "8px" }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: 700 }}>
                  <Layers size={14} style={{ color: "var(--accent-primary)" }} />
                  <span>Page {sec.pageNumber}</span>
                  <span style={{ fontSize: "11px", fontWeight: 500 }} className="muted">
                    · Juz&apos; {sec.juzNumbers.join(", ")}
                  </span>
                </div>
                {renderBulkActions(sec.verseKeys)}
              </div>
              {renderVerseBoxes(sec.slots, `page-${sec.pageNumber}`)}
            </section>
          ))}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {grouped.surahGroups.map((group) => (
            <section
              key={`surah-${group.surahNumber}`}
              aria-label={`Surah ${group.surahNumber} verse boxes`}
              style={{
                paddingTop: "10px",
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              <div className="row-between" style={{ marginBottom: "8px", gap: "8px" }}>
                <div style={{ fontSize: "13px", fontWeight: 700, minWidth: 0 }}>
                  {group.surahNumber}. {group.info?.nameTransliterated ?? `Surah ${group.surahNumber}`}{" "}
                  {group.info?.nameArabic && (
                    <span style={{ fontWeight: 600, marginLeft: "4px" }}>{group.info.nameArabic}</span>
                  )}
                </div>
                {renderBulkActions(group.verseKeys)}
              </div>

              {grouped.kind === "juz-surah-pages" && group.pageSections.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {group.pageSections.map((sec) => (
                    <div
                      key={`surah-${group.surahNumber}-page-${sec.pageNumber}`}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "12px",
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-subtle)",
                        borderLeft: "3px solid var(--accent-primary)",
                      }}
                    >
                      <div className="row-between" style={{ marginBottom: "8px", gap: "8px" }}>
                        <div style={{ fontSize: "12px", fontWeight: 700 }}>
                          Page {sec.pageNumber}
                          <span style={{ fontSize: "11px", fontWeight: 500, marginLeft: "6px" }} className="muted">
                            ({sec.verseKeys.length}v)
                          </span>
                        </div>
                        {renderBulkActions(sec.verseKeys, true)}
                      </div>
                      {renderVerseBoxes(sec.slots, `s${group.surahNumber}-p${sec.pageNumber}`)}
                    </div>
                  ))}
                </div>
              ) : (
                renderVerseBoxes(group.slots, `surah-${group.surahNumber}`)
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
