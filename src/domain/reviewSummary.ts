import type { VerseProgressRecord } from "../types/memorization";

export interface ReviewSummary {
  totalDue: number;
  weakCount: number;
  shakyCount: number;
  nextDueVerseKey: string | null;
}

export function computeReviewSummary(
  progressByVerse: Record<string, VerseProgressRecord>
): ReviewSummary {
  const entries = Object.values(progressByVerse).filter(
    (rec) => rec.status === "weak" || rec.status === "shaky"
  );

  let weakCount = 0;
  let shakyCount = 0;
  for (const rec of entries) {
    if (rec.status === "weak") weakCount += 1;
    if (rec.status === "shaky") shakyCount += 1;
  }

  entries.sort((a, b) => {
    if (a.status !== b.status) return a.status === "weak" ? -1 : 1;
    const aTime = a.lastReviewedAt ? Date.parse(a.lastReviewedAt) : 0;
    const bTime = b.lastReviewedAt ? Date.parse(b.lastReviewedAt) : 0;
    return aTime - bTime;
  });

  return {
    totalDue: entries.length,
    weakCount,
    shakyCount,
    nextDueVerseKey: entries[0]?.verseKey ?? null,
  };
}