import type { MasteryLevel } from "./memorization";

export type LoggerInteractionMode = "quick-log" | "inspect";
export type DailyLogScopeType = "juz" | "surah" | "page";

export interface DailyLogEntry {
  dateKey: string; // YYYY-MM-DD
  loggedVerseKeys: string[];
  statusSnapshot: Record<string, MasteryLevel>;
  note: string;
  updatedAt: string;
}

export interface PriorMemorizationHit {
  dateKey: string;
  status: MasteryLevel;
}
