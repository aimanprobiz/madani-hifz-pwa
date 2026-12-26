export interface PlanSettings {
  /** New Mushaf lines to memorise each day. 0 turns new hifz off. */
  newLines: number;
  /** Pages to revise each day. 0 turns revision off. */
  revisionPages: number;
  /** Pages to read each day. 0 means reading without a target. */
  readingPages: number;
  /** Where new hifz happens. Null carries on from the latest new hifz. */
  surahNumber: number | null;
  /** Which surah comes after a finished one. */
  direction: "forward" | "backward";
}

/** "new" is hifz from the last week; "ungraded" is older hifz that never got a grade. */
export type RevisionReason = "new" | "weak" | "ungraded" | "shaky" | "solid";

export interface RevisionItem {
  pageNumber: number;
  /** Only the verses on the page that are already memorised. */
  verseKeys: string[];
  reason: RevisionReason;
  lastPractised: string | null;
}

/** Fixed for the day, so it doesn't shift while verses are being logged and graded. */
export interface DailyPlan {
  dateKey: string;
  newVerses: string[];
  revision: RevisionItem[];
  /** All pages that were due, including those that didn't fit in the daily amount. */
  dueCount: number;
}
