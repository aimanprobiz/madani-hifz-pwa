import type { DailyLogEntry } from "../types/dailyLog";
import type { VerseProgressRecord } from "../types/memorization";
import type { DailyPlan } from "../types/plan";
import { buildReviewQueue, isReviewedOn, type ReviewQueueItem } from "./reviewQueue";

export interface ReviewLists {
  /** Weak and shaky verses left for extra practice today. */
  pending: ReviewQueueItem[];
  /** Graded, revised or memorised today, so they come back tomorrow. */
  doneToday: ReviewQueueItem[];
  /** Left out because today's plan already covers them. */
  inPlanCount: number;
}

export function buildReviewLists(
  progressByVerse: Record<string, VerseProgressRecord>,
  todayEntry: DailyLogEntry | undefined,
  plan: DailyPlan | null,
  todayKey: string
): ReviewLists {
  const planned = new Set(
    plan?.dateKey === todayKey ? plan.revision.flatMap((item) => item.verseKeys) : []
  );
  const lists: ReviewLists = { pending: [], doneToday: [], inPlanCount: 0 };
  for (const item of buildReviewQueue(progressByVerse)) {
    const wasPractised = todayEntry?.kinds?.[item.verseKey]?.some((kind) => kind !== "reading");
    if (wasPractised || isReviewedOn(item.lastReviewedAt, todayKey)) lists.doneToday.push(item);
    else if (planned.has(item.verseKey)) lists.inPlanCount += 1;
    else lists.pending.push(item);
  }
  return lists;
}
