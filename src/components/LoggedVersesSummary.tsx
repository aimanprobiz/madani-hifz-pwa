import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Eye } from "lucide-react";
import type { SurahInfo } from "../types/quran";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import type { LogKind } from "../types/dailyLog";
import { countKinds } from "../domain/practiceLog";
import { buildLoggedVersesSummary, resolveLoggedVerseStatus } from "../domain/dailyLogRanges";

interface LoggedVersesSummaryProps {
  dateKey: string;
  loggedVerseKeys: string[];
  statusSnapshot: Record<string, MasteryLevel> | undefined;
  kinds: Record<string, LogKind[]> | undefined;
  progressByVerse: Record<string, VerseProgressRecord>;
  surahs: SurahInfo[];
  verseToPage?: Record<string, number>;
  onInspectVerse: (verseKey: string) => void;
  onRemove: (verseKeys: string[]) => void;
}

const VERSE_PREVIEW_CAP = 24;

function statusAccent(status: MasteryLevel): string {
  if (status === "weak") return "var(--mastery-weak)";
  if (status === "shaky") return "var(--mastery-shaky)";
  if (status === "solid") return "var(--mastery-solid)";
  return "var(--border-subtle)";
}

export const LoggedVersesSummary: React.FC<LoggedVersesSummaryProps> = ({
  dateKey,
  loggedVerseKeys,
  statusSnapshot,
  kinds,
  progressByVerse,
  surahs,
  verseToPage,
  onInspectVerse,
  onRemove,
}) => {
  const [expandedSurahs, setExpandedSurahs] = useState<Record<number, boolean>>({});
  const [expandedAllKeys, setExpandedAllKeys] = useState<Record<number, boolean>>({});

  const summary = useMemo(
    () =>
      buildLoggedVersesSummary(
        loggedVerseKeys,
        statusSnapshot,
        progressByVerse,
        surahs,
        verseToPage
      ),
    [loggedVerseKeys, statusSnapshot, progressByVerse, surahs, verseToPage]
  );

  const kindCounts = countKinds(loggedVerseKeys, kinds);

  if (loggedVerseKeys.length === 0) return null;

  const toggleSurah = (surahNumber: number) => {
    setExpandedSurahs((prev) => ({
      ...prev,
      [surahNumber]: !(prev[surahNumber] ?? false),
    }));
  };

  const toggleAllKeys = (surahNumber: number) => {
    setExpandedAllKeys((prev) => ({
      ...prev,
      [surahNumber]: !prev[surahNumber],
    }));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <div className="log-kind-counts">
        {kindCounts.map(({ label, count }) => (
          <span key={label}>
            <strong>{count}</strong> {label}
          </span>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "6px",
          fontSize: "12px",
        }}
        className="muted"
      >
        <span>
          {summary.surahGroups.length}{" "}
          {summary.surahGroups.length === 1 ? "Surah" : "Surahs"} logged
        </span>
        {summary.unmemorizedCount > 0 && (
          <span className="pill">
            {summary.unmemorizedCount} Not graded
          </span>
        )}
        {summary.weakCount > 0 && (
          <span className="pill" style={{ color: "var(--mastery-weak)" }}>
            {summary.weakCount} Weak
          </span>
        )}
        {summary.shakyCount > 0 && (
          <span className="pill" style={{ color: "var(--mastery-shaky)" }}>
            {summary.shakyCount} Shaky
          </span>
        )}
        {summary.solidCount > 0 && (
          <span className="pill" style={{ color: "var(--mastery-solid)" }}>
            {summary.solidCount} Solid
          </span>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        {summary.surahGroups.map((group) => {
          const isOpen = expandedSurahs[group.surahNumber] ?? false;
          const showFullKeys = expandedAllKeys[group.surahNumber] ?? false;
          const visibleKeys = showFullKeys
            ? group.verseKeys
            : group.verseKeys.slice(0, VERSE_PREVIEW_CAP);
          const hiddenCount = Math.max(0, group.verseKeys.length - visibleKeys.length);

          return (
            <div
              key={`${dateKey}-surah-${group.surahNumber}`}
              style={{
                borderRadius: "10px",
                border: "1px solid var(--border-subtle)",
                borderLeft: `3px solid ${statusAccent(group.worstStatus)}`,
                background: "var(--bg-surface-alt)",
                overflow: "hidden",
              }}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleSurah(group.surahNumber)}
                style={{
                  width: "100%",
                  border: 0,
                  background: "transparent",
                  color: "var(--text-primary)",
                  padding: "8px 10px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span style={{ fontSize: "12px", fontWeight: 700 }}>
                  {group.surahNumber}. {group.nameTransliterated}{" "}
                  {group.nameArabic && (
                    <span style={{ fontWeight: 600, marginLeft: "4px" }}>
                      {group.nameArabic}
                    </span>
                  )}
                </span>

                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <span
                    className="pill"
                    style={{ fontSize: "12px" }}
                    title="Share of Surah logged in this session (not mastery)"
                  >
                    {group.totalCount} {group.totalCount === 1 ? "verse" : "verses"} · {group.loggedPercent}%
                  </span>
                  {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </span>
              </button>

              {isOpen && (
                <div
                  style={{
                    padding: "0 10px 10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {group.ranges.map((r) => {
                      const label =
                        r.startVerse === r.endVerse
                          ? `${group.surahNumber}:${r.startVerse}`
                          : `${group.surahNumber}:${r.startVerse}–${r.endVerse}`;
                      const pageNote =
                        r.pageStart !== null && r.pageEnd !== null
                          ? r.pageStart === r.pageEnd
                            ? ` · p.${r.pageStart}`
                            : ` · p.${r.pageStart}–${r.pageEnd}`
                          : "";
                      return (
                        <button
                          key={label}
                          type="button"
                          className="pill"
                          style={{
                            cursor: "pointer",
                            border: `1px solid ${statusAccent(r.worstStatus)}`,
                            fontSize: "12px",
                          }}
                          onClick={() => onInspectVerse(r.verseKeys[0])}
                          title={`Inspect ${label} (${r.count} verses)`}
                        >
                          <Eye size={11} />
                          <span>
                            {label} ({r.count}v{pageNote})
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                    {visibleKeys.map((key) => {
                      const st =
                        resolveLoggedVerseStatus(key, statusSnapshot, progressByVerse);
                      return (
                        <button
                          key={key}
                          type="button"
                          className="pill"
                          style={{
                            cursor: "pointer",
                            border: "1px solid var(--border-subtle)",
                            fontSize: "12px",
                          }}
                          onClick={() => onInspectVerse(key)}
                        >
                          <span>{key}</span>
                          {st !== "unmemorized" && (
                            <span style={{ opacity: 0.75 }}>({st[0]})</span>
                          )}
                        </button>
                      );
                    })}
                    {hiddenCount > 0 && (
                      <button
                        type="button"
                        className="pill"
                        style={{
                          cursor: "pointer",
                          border: "1px solid var(--border-strong)",
                          fontSize: "12px",
                        }}
                        onClick={() => toggleAllKeys(group.surahNumber)}
                      >
                        +{hiddenCount} more
                      </button>
                    )}
                    {showFullKeys && group.verseKeys.length > VERSE_PREVIEW_CAP && (
                      <button
                        type="button"
                        className="pill"
                        style={{
                          cursor: "pointer",
                          border: "1px solid var(--border-strong)",
                          fontSize: "12px",
                        }}
                        onClick={() => toggleAllKeys(group.surahNumber)}
                      >
                        Collapse
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn"
                    style={{ minHeight: "38px", fontSize: "13px" }}
                    onClick={() => onRemove(group.verseKeys)}
                  >
                    Remove {group.nameTransliterated} from this day
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

