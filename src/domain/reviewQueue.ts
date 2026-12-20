import type { VerseProgressRecord } from "../types/memorization";

export type ReviewFilterMode = "all" | "weak" | "shaky";

export interface ReviewQueueItem {
  verseKey: string;
  status: "weak" | "shaky";
  lastReviewedAt: string | null;
  reviewCount: number;
  note: string;
  surahNumber: number;
  verseNumber: number;
}

function parseVerseKey(verseKey: string): { surahNumber: number; verseNumber: number } {
  const [s, v] = verseKey.split(":").map(Number);
  return {
    surahNumber: Number.isFinite(s) ? s : 0,
    verseNumber: Number.isFinite(v) ? v : 0,
  };
}

export function buildReviewQueue(
  progressByVerse: Record<string, VerseProgressRecord>,
  filter: ReviewFilterMode = "all"
): ReviewQueueItem[] {
  const items: ReviewQueueItem[] = [];

  for (const [verseKey, rec] of Object.entries(progressByVerse)) {
    if (rec.status !== "weak" && rec.status !== "shaky") continue;
    if (filter !== "all" && rec.status !== filter) continue;
    const parsed = parseVerseKey(verseKey);
    items.push({
      verseKey,
      status: rec.status,
      lastReviewedAt: rec.lastReviewedAt,
      reviewCount: rec.reviewCount,
      note: rec.note,
      surahNumber: parsed.surahNumber,
      verseNumber: parsed.verseNumber,
    });
  }

  return items.sort((a, b) => {
    if (a.status !== b.status) return a.status === "weak" ? -1 : 1;
    const aTime = a.lastReviewedAt ? Date.parse(a.lastReviewedAt) : 0;
    const bTime = b.lastReviewedAt ? Date.parse(b.lastReviewedAt) : 0;
    if (aTime !== bTime) return aTime - bTime;
    if (a.surahNumber !== b.surahNumber) return a.surahNumber - b.surahNumber;
    return a.verseNumber - b.verseNumber;
  });
}
