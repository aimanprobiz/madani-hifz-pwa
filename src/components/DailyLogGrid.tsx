import React, { useMemo } from "react";
import { Eye, Layers, RotateCcw, Sparkles } from "lucide-react";
import type { PageVerseSlot, SurahInfo } from "../types/quran";
import type { GradedMasteryLevel, MasteryLevel, VerseProgressRecord } from "../types/memorization";
import type {
  DailyLogScopeType,
  LoggerInteractionMode,
  PriorMemorizationHit,
} from "../types/dailyLog";
import { groupVersesForDailyLog } from "../domain/dailyLogGrouping";

interface DailyLogGridProps {
  verses: PageVerseSlot[];
  surahs: SurahInfo[];
  scopeType: DailyLogScopeType;
  showPageSections: boolean;
  loggedSet: Set<string>;
  progressByVerse: Record<string, VerseProgressRecord>;
  priorMap: Record<string, PriorMemorizationHit>;
  mode: LoggerInteractionMode;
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
        ? `color-mix(in srgb, ${masteryTint} 6%, var(--bg-surface-alt))`
        : "var(--mastery-unmem-bg)",
      borderColor: masteryTint
        ? `color-mix(in srgb, ${masteryTint} 32%, var(--border-subtle))`
        : "var(--mastery-unmem-border)",
      borderStyle: "dashed",
      borderWidth: "1px",
      opacity: masteryTint ? 0.72 : 0.62,
      color: "var(--text-secondary)",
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
    backgroundColor: "color-mix(in srgb, #111827 16%, var(--bg-surface))",
    borderColor: "#111827",
    borderWidth: "2.5px",
    opacity: 1,
    color: "var(--text-primary)",
  };
}

export const DailyLogGrid: React.FC<DailyLogGridProps> = ({
  verses,
  surahs,
  scopeType,
  showPageSections,
  loggedSet,
  progressByVerse,
  priorMap,
  mode,
  defaultTapStrength,
  onToggleQuickLog,
  onInspectVerse,
  onBulkSetLogged,
}) => {
  const grouped = useMemo(
    () => groupVersesForDailyLog(verses, surahs, scopeType, showPageSections),
    [verses, surahs, scopeType, showPageSections]
  );

  const allKeys = useMemo(() => verses.map((v) => v.verseKey), [verses]);

  const renderVerseBoxes = (slots: PageVerseSlot[], keyPrefix: string) => (
    <div className="verse-box-grid">
      {slots.map((slot) => {
        const status: MasteryLevel = progressByVerse[slot.verseKey]?.status ?? "unmemorized";
        const isLoggedToday = loggedSet.has(slot.verseKey);
        const prior = priorMap[slot.verseKey];
        const masteryDotColor =
          status === "weak"
            ? "var(--mastery-weak)"
            : status === "shaky"
            ? "var(--mastery-shaky)"
            : status === "solid"
            ? "var(--mastery-solid)"
            : null;

        return (
          <div key={`${keyPrefix}:${slot.verseKey}`} style={{ position: "relative" }}>
            <button
              type="button"
              className={`verse-box ${isLoggedToday ? "is-logged" : "is-unlogged"}`}
              style={{ width: "100%", ...getStyle(status, isLoggedToday) }}
              onClick={() =>
                mode === "quick-log"
                  ? onToggleQuickLog(slot.verseKey)
                  : onInspectVerse(slot.verseKey)
              }
            >
              <span>{slot.verseNumber}</span>
              {!isLoggedToday && masteryDotColor && (
                <span
                  aria-hidden="true"
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "999px",
                    backgroundColor: masteryDotColor,
                    opacity: 0.75,
                  }}
                />
              )}
            </button>
            {mode === "quick-log" && (
              <button
                type="button"
                data-no-tab-swipe="true"
                onPointerDown={(e) => {
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onInspectVerse(slot.verseKey);
                }}
                aria-label={`Inspect or change strength for ${slot.verseKey}`}
                title={prior ? `Previously logged ${prior.dateKey}` : "Inspect / change strength"}
                style={{
                  position: "absolute",
                  top: "-8px",
                  right: "-8px",
                  width: "32px",
                  height: "32px",
                  borderRadius: "999px",
                  border: "1px solid var(--border-strong)",
                  background: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  padding: 0,
                  zIndex: 2,
                  touchAction: "manipulation",
                }}
              >
                <Eye size={13} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  const renderBulkActions = (keys: string[], compact = false) => (
    <div style={{ display: "inline-flex", gap: "6px" }}>
      <button
        type="button"
        className="btn"
        style={{
          minHeight: compact ? "26px" : "28px",
          padding: compact ? "2px 7px" : "2px 8px",
          fontSize: "11px",
        }}
        onClick={() => onBulkSetLogged(keys, defaultTapStrength)}
      >
        Log ({keys.length})
      </button>
      <button
        type="button"
        className="btn"
        style={{
          minHeight: compact ? "26px" : "28px",
          padding: compact ? "2px 7px" : "2px 8px",
          fontSize: "11px",
        }}
        onClick={() => onBulkSetLogged(keys, "unmemorized")}
      >
        Clear
      </button>
    </div>
  );

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div className="row-between" style={{ flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: "14px", fontWeight: 700 }}>
            {mode === "quick-log" ? "Tap Muted Boxes to Log / Unlog" : "Tap Box to Inspect & Grade"}
          </div>
          <div style={{ fontSize: "12px" }} className="muted">
            {grouped.kind === "surah-pages"
              ? `Logs today's practice (grading optional) · Grouped into ${grouped.pageSections.length} Mushaf page sections · Box logs/unlogs · Eye grades`
              : grouped.kind === "juz-surah-pages"
              ? "Logs today's practice (grading optional) · Grouped by Surah with nested Page sub-sections · Box logs/unlogs · Eye grades"
              : "Logs today's practice (grading optional) · Flat view (pages hidden) · Box logs/unlogs · Eye grades"}
          </div>
        </div>

        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn"
            style={{ minHeight: "34px", padding: "4px 10px", fontSize: "11px" }}
            onClick={() => onBulkSetLogged(allKeys, defaultTapStrength)}
          >
            <Sparkles size={13} />
            <span>Log All ({allKeys.length})</span>
          </button>
          <button
            type="button"
            className="btn"
            style={{ minHeight: "34px", padding: "4px 10px", fontSize: "11px" }}
            onClick={() => onBulkSetLogged(allKeys, "unmemorized")}
          >
            <RotateCcw size={13} />
            <span>Clear</span>
          </button>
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
                <div style={{ fontSize: "13px", fontWeight: 700 }}>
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
                            ({sec.verseKeys.length} verses)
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


