/** The verses someone has chosen to memorise next. */
export interface HifzTarget {
  surahNumber: number;
  fromVerse: number;
  toVerse: number;
  /** Set when the target is whole Mushaf pages, which can hold more than one surah. */
  pageNumber: number | null;
  /** The last of those pages: the same as pageNumber for a single page. */
  lastPage: number | null;
  /** Day it was set. */
  setOn: string;
  /** Days until Today asks whether it's memorised, and again after "Not yet". 0 never asks. */
  checkAfterDays: number;
  checkOn: string | null;
}

export interface PlanSettings {
  hifzTarget: HifzTarget | null;
  /** Pages to revise each day. 0 turns revision off. */
  revisionPages: number;
  /** Pages to read each day. 0 means reading without a target. */
  readingPages: number;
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
  /** Verses of the hifz target that weren't memorised before today. */
  newVerses: string[];
  revision: RevisionItem[];
  /** All pages that were due, including those that didn't fit in the daily amount. */
  dueCount: number;
}
