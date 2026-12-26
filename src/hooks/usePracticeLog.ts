import { createContext, useContext } from "react";
import type { LogKind } from "../types/dailyLog";
import type { LogScope } from "../domain/practiceLog";

export interface LogPreset {
  scope?: LogScope;
  surahNumber?: number;
  pageNumber?: number;
  juzNumber?: number;
  dateKey?: string;
  /** Offers tapping verses on the current screen instead of choosing a range. */
  onPickVerses?: () => void;
}

export interface PracticeLog {
  /** The kind used for one-tap logging; remembers the last choice. */
  kind: LogKind;
  kindLabel: string;
  setKind: (kind: LogKind) => void;
  /** Verses logged today with the current kind. */
  loggedToday: Set<string>;
  isLoggedToday: (verseKey: string, kind: LogKind) => boolean;
  toggleVerse: (verseKey: string) => void;
  logVerses: (verseKeys: string[], kind: LogKind) => void;
  /** Without a kind, removes the verses from that day entirely. */
  removeVerses: (verseKeys: string[], dateKey: string, kind?: LogKind) => void;
  openLog: (preset?: LogPreset) => void;
}

export const PracticeLogContext = createContext<PracticeLog | null>(null);

export function usePracticeLog(): PracticeLog {
  const value = useContext(PracticeLogContext);
  if (!value) throw new Error("usePracticeLog needs PracticeLogProvider");
  return value;
}
