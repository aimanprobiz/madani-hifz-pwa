import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import type { DailyLogEntry, LogKind } from "../types/dailyLog";
import type { VerseProgressRecord } from "../types/memorization";
import type { MadaniDataset } from "../types/quran";
import {
  addToLog,
  getVersesOfKind,
  LOG_KINDS,
  removeFromLog,
  type DailyLogs,
} from "../domain/practiceLog";
import { PracticeLogContext, type LogPreset, type PracticeLog } from "../hooks/usePracticeLog";
import { useTodayKey } from "../hooks/useTodayKey";
import { LogSheet } from "./LogSheet";

interface PracticeLogProviderProps {
  dataset: MadaniDataset;
  dailyLogsByDate: DailyLogs;
  onUpdateLogs: (
    update: (logs: DailyLogs, progress: Record<string, VerseProgressRecord>) => DailyLogs
  ) => void;
  children: React.ReactNode;
}

interface UndoableChange {
  message: string;
  dateKey: string;
  before: DailyLogEntry | undefined;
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
  onUpdateLogs,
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
    (message: string, dateKey: string, update: Parameters<typeof onUpdateLogs>[0]) => {
      setChange({ message, dateKey, before: dailyLogsByDate[dateKey] });
      onUpdateLogs(update);
    },
    [dailyLogsByDate, onUpdateLogs]
  );

  const undo = () => {
    if (!change) return;
    const { dateKey, before } = change;
    onUpdateLogs((logs) => {
      const next = { ...logs };
      // A note saved since then isn't part of what's being undone
      const note = logs[dateKey]?.note ?? "";
      if (before) next[dateKey] = { ...before, note };
      else if (note) next[dateKey] = { ...logs[dateKey], loggedVerseKeys: [], statusSnapshot: {}, kinds: {} };
      else delete next[dateKey];
      return next;
    });
    setChange(null);
  };

  const value = useMemo<PracticeLog>(() => {
    const todayEntry = dailyLogsByDate[todayKey];
    const loggedToday = getVersesOfKind(todayEntry, kind);
    const count = (n: number) => `${n} ${n === 1 ? "verse" : "verses"}`;
    return {
      kind,
      kindLabel: LOG_KINDS.find((k) => k.id === kind)!.short,
      setKind,
      loggedToday,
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
      logVerses: (verseKeys, ofKind) =>
        changeLog(`${count(verseKeys.length)} logged`, todayKey, (logs, progress) =>
          addToLog(logs, todayKey, verseKeys, ofKind, progress)
        ),
      removeVerses: (verseKeys, dateKey, ofKind) =>
        changeLog(`${count(verseKeys.length)} removed`, dateKey, (logs) =>
          removeFromLog(logs, dateKey, verseKeys, ofKind)
        ),
      openLog: (next = {}) => {
        setChange(null);
        setSheet({ preset: next, screenKey });
      },
    };
  }, [changeLog, dailyLogsByDate, kind, onUpdateLogs, screenKey, setKind, todayKey]);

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
            changeLog(`${label} logged`, dateKey, (logs, progress) =>
              addToLog(logs, dateKey, verseKeys, kind, progress)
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
