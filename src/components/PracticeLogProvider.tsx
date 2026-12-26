import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import type { LogKind } from "../types/dailyLog";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import type { MadaniDataset } from "../types/quran";
import {
  addToLog,
  countPages,
  getUngradedNewVerses,
  getVersesOfKind,
  LOG_KINDS,
  removeFromLog,
  type DailyLogs,
} from "../domain/practiceLog";
import { PracticeLogContext, type LogPreset, type PracticeLog } from "../hooks/usePracticeLog";
import { advanceBookmark } from "../domain/readingBookmark";
import { useTodayKey } from "../hooks/useTodayKey";
import { LogSheet } from "./LogSheet";

interface PracticeLogProviderProps {
  dataset: MadaniDataset;
  dailyLogsByDate: DailyLogs;
  progressByVerse: Record<string, VerseProgressRecord>;
  onGradeVerses: (verseKeys: string[], status: MasteryLevel) => void;
  /** Puts back earlier grades; undefined means the verse had none. */
  onRestoreGrades: (records: Record<string, VerseProgressRecord | undefined>) => void;
  onUpdateLogs: (
    update: (logs: DailyLogs, progress: Record<string, VerseProgressRecord>) => DailyLogs
  ) => void;
  readingPage: number | null;
  onSetReadingPage: (pageNumber: number | null) => void;
  children: React.ReactNode;
}

interface UndoableChange {
  message: string;
  undo: () => void;
}

const KIND_STORAGE_KEY = "madani-hifz-log-kind";
const UNDO_VISIBLE_MS = 7000;

function readKind(): LogKind {
  try {
    const saved = localStorage.getItem(KIND_STORAGE_KEY);
    return LOG_KINDS.find((k) => k.id === saved)?.id ?? "reading";
  } catch {
    return "reading";
  }
}

export const PracticeLogProvider: React.FC<PracticeLogProviderProps> = ({
  dataset,
  dailyLogsByDate,
  progressByVerse,
  onGradeVerses,
  onRestoreGrades,
  onUpdateLogs,
  readingPage,
  onSetReadingPage,
  children,
}) => {
  const todayKey = useTodayKey();
  const [kind, setKindState] = useState<LogKind>(readKind);
  // Tied to the screen it was opened on, so the phone's Back button closes it
  const { key: screenKey } = useLocation();
  const [sheet, setSheet] = useState<{ preset: LogPreset; screenKey: string } | null>(null);
  const preset = sheet?.screenKey === screenKey ? sheet.preset : null;
  const [change, setChange] = useState<UndoableChange | null>(null);

  useEffect(() => {
    if (!change) return;
    const timer = window.setTimeout(() => setChange(null), UNDO_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [change]);

  const setKind = useCallback((next: LogKind) => {
    setKindState(next);
    try {
      localStorage.setItem(KIND_STORAGE_KEY, next);
    } catch {
      // Only affects which kind is preselected next time
    }
  }, []);

  const changeLog = useCallback(
    (
      message: string,
      dateKey: string,
      update: Parameters<typeof onUpdateLogs>[0],
      nextReadingPage = readingPage
    ) => {
      const before = dailyLogsByDate[dateKey];
      const undo = () => {
        if (nextReadingPage !== readingPage) onSetReadingPage(readingPage);
        onUpdateLogs((logs) => {
          const next = { ...logs };
          // A note saved since then isn't part of what's being undone
          const note = logs[dateKey]?.note ?? "";
          if (before) next[dateKey] = { ...before, note };
          else if (note)
            next[dateKey] = { ...logs[dateKey], loggedVerseKeys: [], statusSnapshot: {}, kinds: {} };
          else delete next[dateKey];
          return next;
        });
      };
      setChange({ message, undo });
      onUpdateLogs(update);
      if (nextReadingPage !== readingPage) onSetReadingPage(nextReadingPage);
    },
    [dailyLogsByDate, onSetReadingPage, onUpdateLogs, readingPage]
  );

  /** Reading something else, such as Al-Kahf on Friday, leaves the bookmark where it is. */
  const bookmarkAfter = useCallback(
    (verseKeys: string[], ofKind: LogKind) =>
      readingPage && ofKind === "reading"
        ? advanceBookmark(dataset, readingPage, verseKeys)
        : readingPage,
    [dataset, readingPage]
  );

  const undo = () => {
    change?.undo();
    setChange(null);
  };

  const newVerses = useMemo(
    () => getUngradedNewVerses(dailyLogsByDate, progressByVerse),
    [dailyLogsByDate, progressByVerse]
  );

  const value = useMemo<PracticeLog>(() => {
    const todayEntry = dailyLogsByDate[todayKey];
    const loggedToday = getVersesOfKind(todayEntry, kind);
    const count = (n: number) => `${n} ${n === 1 ? "verse" : "verses"}`;
    return {
      kind,
      kindLabel: LOG_KINDS.find((k) => k.id === kind)!.short,
      setKind,
      loggedToday,
      loggedTodayAnyKind: new Set(todayEntry?.loggedVerseKeys),
      isLoggedToday: (verseKey, ofKind) =>
        todayEntry?.kinds?.[verseKey]?.includes(ofKind) ?? false,
      toggleVerse: (verseKey) => {
        // An older undo would also wipe this tap, so withdraw it
        setChange(null);
        onUpdateLogs((logs, progress) =>
          loggedToday.has(verseKey)
            ? removeFromLog(logs, todayKey, [verseKey], kind)
            : addToLog(logs, todayKey, [verseKey], kind, progress)
        );
      },
      logVerses: (verseKeys, ofKind, message = `${count(verseKeys.length)} logged`) =>
        changeLog(
          message,
          todayKey,
          (logs, progress) => addToLog(logs, todayKey, verseKeys, ofKind, progress),
          bookmarkAfter(verseKeys, ofKind)
        ),
      removeVerses: (verseKeys, dateKey, ofKind) =>
        changeLog(`${count(verseKeys.length)} removed`, dateKey, (logs) =>
          removeFromLog(logs, dateKey, verseKeys, ofKind)
        ),
      newVerses,
      gradeVerses: (verseKeys, grade) => {
        const before = Object.fromEntries(verseKeys.map((key) => [key, progressByVerse[key]]));
        setChange({
          message: `${count(verseKeys.length)} graded ${grade[0].toUpperCase()}${grade.slice(1)}`,
          undo: () => onRestoreGrades(before),
        });
        onGradeVerses(verseKeys, grade);
      },
      pagesReadToday: countPages(dataset, getVersesOfKind(todayEntry, "reading")),
      readingPage,
      setReadingPage: (pageNumber) => {
        setChange({
          message: pageNumber ? `Reading bookmark on page ${pageNumber}` : "Reading bookmark removed",
          undo: () => onSetReadingPage(readingPage),
        });
        onSetReadingPage(pageNumber);
      },
      readPage: (pageNumber) => {
        const verseKeys = dataset.pages[pageNumber - 1].verses.map((v) => v.verseKey);
        changeLog(
          `Page ${pageNumber} read`,
          todayKey,
          (logs, progress) => addToLog(logs, todayKey, verseKeys, "reading", progress),
          advanceBookmark(dataset, pageNumber, verseKeys)
        );
      },
      openLog: (next = {}) => {
        setChange(null);
        if (next.kind) setKindState(next.kind);
        setSheet({ preset: next, screenKey });
      },
    };
  }, [
    bookmarkAfter,
    changeLog,
    dailyLogsByDate,
    dataset,
    kind,
    newVerses,
    onGradeVerses,
    onRestoreGrades,
    onSetReadingPage,
    onUpdateLogs,
    progressByVerse,
    readingPage,
    screenKey,
    setKind,
    todayKey,
  ]);

  return (
    <PracticeLogContext.Provider value={value}>
      {children}
      {preset && (
        <LogSheet
          dataset={dataset}
          dailyLogsByDate={dailyLogsByDate}
          todayKey={todayKey}
          preset={preset}
          onClose={() => setSheet(null)}
          onLog={(verseKeys, dateKey, label) => {
            changeLog(
              `${label} logged`,
              dateKey,
              (logs, progress) => addToLog(logs, dateKey, verseKeys, kind, progress),
              bookmarkAfter(verseKeys, kind)
            );
            setSheet(null);
          }}
          onRemove={(verseKeys, dateKey, label) => {
            changeLog(`${label} removed`, dateKey, (logs) =>
              removeFromLog(logs, dateKey, verseKeys, kind)
            );
            setSheet(null);
          }}
        />
      )}
      {change && (
        <div className="log-toast" role="status">
          <span>{change.message}</span>
          <button type="button" onClick={undo}>
            Undo
          </button>
        </div>
      )}
    </PracticeLogContext.Provider>
  );
};
