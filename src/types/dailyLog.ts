import type { MasteryLevel } from "./memorization";

export type LoggerInteractionMode = "quick-log" | "inspect";
export type DailyLogScopeType = "juz" | "surah" | "page";
export type DailyLogActivityKind = "new-hifz" | "murajaah" | "tilawah-prep";

/** What someone did with a verse. One verse can have several on the same day. */
export type LogKind = "reading" | "new" | "revision";

export interface DailyLogActivityEntry {
  id: string;
  surahNumber: number;
  startVerse: number;
  endVerse: number;
  verseKeys: string[];
  kind: DailyLogActivityKind;
  createdAt: string;
}

export interface DailyLogEntry {
  dateKey: string; // YYYY-MM-DD
  loggedVerseKeys: string[];
  statusSnapshot: Record<string, MasteryLevel>;
  /** Logs made before kinds existed have no entry here and count as "recited". */
  kinds?: Record<string, LogKind[]>;
  activities?: DailyLogActivityEntry[];
  note: string;
  updatedAt: string;
}

export interface PriorMemorizationHit {
  dateKey: string;
  status: MasteryLevel;
}