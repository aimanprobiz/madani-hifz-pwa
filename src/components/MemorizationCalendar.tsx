import React, { useEffect, useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, FileText, Plus } from "lucide-react";
import type { SurahInfo } from "../types/quran";
import type { DailyLogEntry } from "../types/dailyLog";
import type { VerseProgressRecord } from "../types/memorization";
import { buildMonthCalendarCells, parseDateKey, shiftDateKey } from "../domain/dailyLogRollup";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { LoggedVersesSummary } from "./LoggedVersesSummary";

interface MemorizationCalendarProps {
  selectedDateKey: string;
  todayKey: string;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  progressByVerse: Record<string, VerseProgressRecord>;
  surahs: SurahInfo[];
  verseToPage?: Record<string, number>;
  onSelectDate: (dateKey: string) => void;
  onSaveNote: (dateKey: string, note: string) => void;
  onInspectVerse: (verseKey: string) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const MemorizationCalendar: React.FC<MemorizationCalendarProps> = ({
  selectedDateKey,
  todayKey,
  dailyLogsByDate,
  progressByVerse,
  surahs,
  verseToPage,
  onSelectDate,
  onSaveNote,
  onInspectVerse,
}) => {
  const { openLog, removeVerses } = usePracticeLog();
  const { monthLabel, cells } = useMemo(
    () => buildMonthCalendarCells(selectedDateKey, dailyLogsByDate),
    [selectedDateKey, dailyLogsByDate]
  );

  const selectedEntry = dailyLogsByDate[selectedDateKey];
  const [noteDraft, setNoteDraft] = useState(selectedEntry?.note ?? "");

  useEffect(() => {
    setNoteDraft(selectedEntry?.note ?? "");
  }, [selectedDateKey, selectedEntry?.note]);

  const selectedDateLabel =
    selectedDateKey === todayKey
      ? "Today"
      : parseDateKey(selectedDateKey).toLocaleDateString(undefined, {
          weekday: "short",
          day: "numeric",
          month: "short",
        });

  const loggedKeys = selectedEntry?.loggedVerseKeys ?? [];

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div className="row-between">
        <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
          <CalendarIcon size={17} style={{ color: "var(--accent-primary)" }} />
          <div>
            <div style={{ fontSize: "15px", fontWeight: 700 }}>{monthLabel}</div>
            <div style={{ fontSize: "12px" }} className="muted">
              Tap a day to see its log and notes
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "6px" }}>
          {selectedDateKey !== todayKey && (
            <button
              type="button"
              className="btn"
              style={{ minHeight: "34px", padding: "4px 10px", fontSize: "12px" }}
              onClick={() => onSelectDate(todayKey)}
            >
              Today
            </button>
          )}
          <button
            type="button"
            className="btn"
            style={{ minHeight: "34px", padding: "4px 8px" }}
            onClick={() => onSelectDate(shiftDateKey(selectedDateKey, -1))}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="btn"
            style={{ minHeight: "34px", padding: "4px 8px" }}
            onClick={() => onSelectDate(shiftDateKey(selectedDateKey, 1))}
            aria-label="Next month"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="calendar-grid" aria-label="Weekday headers">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            style={{ textAlign: "center", fontSize: "12px", fontWeight: 700 }}
            className="muted"
          >
            {wd}
          </div>
        ))}
      </div>

      <div className="calendar-grid" role="grid" aria-label="Memorization log calendar">
        {cells.map((cell) => {
          const isSelected = cell.dateKey === selectedDateKey;
          const intensity =
            cell.loggedCount >= 10
              ? "var(--mastery-solid)"
              : cell.loggedCount >= 3
              ? "var(--mastery-shaky)"
              : cell.loggedCount > 0
              ? "var(--accent-primary)"
              : "transparent";

          return (
            <button
              key={cell.dateKey}
              type="button"
              className={`calendar-cell ${isSelected ? "selected" : ""}`}
              style={{
                opacity: cell.inMonth ? 1 : 0.42,
                background:
                  cell.loggedCount > 0
                    ? "color-mix(in srgb, var(--accent-primary) 10%, var(--bg-surface-alt))"
                    : "var(--bg-surface-alt)",
              }}
              onClick={() => onSelectDate(cell.dateKey)}
              aria-label={`${cell.dateKey}, ${cell.loggedCount} verses logged`}
            >
              <span style={{ fontWeight: isSelected ? 800 : 600 }}>{cell.dayOfMonth}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", minHeight: "10px" }}>
                {cell.loggedCount > 0 && (
                  <span
                    style={{
                      width: "7px",
                      height: "7px",
                      borderRadius: "999px",
                      background: intensity,
                    }}
                  />
                )}
                {cell.hasNote && <FileText size={10} className="muted" />}
              </span>
            </button>
          );
        })}
      </div>

      <div
        style={{
          paddingTop: "10px",
          borderTop: "1px solid var(--border-subtle)",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        <div className="row-between">
          <strong style={{ fontSize: "15px" }}>{selectedDateLabel}</strong>
          <span className="pill">{loggedKeys.length} {loggedKeys.length === 1 ? "verse" : "verses"}</span>
        </div>

        <LoggedVersesSummary
          dateKey={selectedDateKey}
          loggedVerseKeys={loggedKeys}
          statusSnapshot={selectedEntry?.statusSnapshot}
          kinds={selectedEntry?.kinds}
          onRemove={(verseKeys) => removeVerses(verseKeys, selectedDateKey)}
          progressByVerse={progressByVerse}
          surahs={surahs}
          verseToPage={verseToPage}
          onInspectVerse={onInspectVerse}
        />

        {selectedDateKey <= todayKey && (
          <button type="button" className="btn" onClick={() => openLog({ dateKey: selectedDateKey })}>
            <Plus size={16} aria-hidden="true" />
            <span>{selectedDateKey === todayKey ? "Log for today" : "Add to this day"}</span>
          </button>
        )}

        <label style={{ display: "block" }}>
          <span style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px" }}>
            Notes
          </span>
          <textarea
            rows={2}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="e.g., Finished Al-Mulk 1-15, revised Al-Waqi'ah opening..."
            style={{
              width: "100%",
              borderRadius: "10px",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface-alt)",
              color: "var(--text-primary)",
              padding: "8px 10px",
              fontSize: "12px",
            }}
          />
        </label>

        <div className="row-between">
          <span style={{ fontSize: "12px" }} className="muted">
            {selectedEntry?.updatedAt
              ? `Updated ${new Date(selectedEntry.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
              : "No log entry yet for this date"}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ minHeight: "36px", padding: "6px 12px", fontSize: "12px" }}
            onClick={() => onSaveNote(selectedDateKey, noteDraft)}
          >
            Save Note
          </button>
        </div>
      </div>
    </div>
  );
};
