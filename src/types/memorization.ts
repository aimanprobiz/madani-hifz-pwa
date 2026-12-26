export type AppThemeMode = "light" | "dark";
export type AyatVisibilityMode = "hidden" | "revealed";
/** What all Quran text is drawn with. */
export type MushafScript = "uthmani" | "imlaei" | "print-1441";
export type MasteryLevel = "unmemorized" | "weak" | "shaky" | "solid";
export type GradedMasteryLevel = Exclude<MasteryLevel, "unmemorized">;

export interface VerseProgressRecord {
  verseKey: string;
  status: MasteryLevel;
  isMemorized: boolean;
  lastReviewedAt: string | null; // ISO timestamp
  reviewCount: number;
  note: string;
}

export interface MasteryAggregate {
  totalVerses: number;
  /** Graded verses plus new hifz that has no grade yet. */
  memorizedCount: number;
  gradedCount: number;
  newCount: number;
  unmemorizedCount: number;
  weakCount: number;
  shakyCount: number;
  solidCount: number;
  completionPercent: number; // memorized / totalVerses * 100
  strengthScore: number; // 0..1 weighted mastery score
  colorHex: string;
  softBgHex: string;
  borderHex: string;
  label: string;
}
