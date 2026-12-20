import type { DailyLogEntry } from "../types/dailyLog";
import { parseDateKey, toLocalDateKey } from "./dailyLogRollup";

export interface StreakMetrics {
  todayKey: string;
  todayLoggedCount: number;
  dailyGoal: number;
  goalPercent: number;
  currentStreakDays: number;
  bestStreakDays: number;
  activeDaysCount: number;
}

export function computeStreakMetrics(
  dailyLogsByDate: Record<string, DailyLogEntry>,
  dailyGoal = 10,
  anchorDate: Date = new Date()
): StreakMetrics {
  const safeGoal = Math.max(1, dailyGoal);
  const todayKey = toLocalDateKey(anchorDate);
  const todayLoggedCount = dailyLogsByDate[todayKey]?.loggedVerseKeys.length ?? 0;
  const goalPercent = Math.min(100, Math.round((todayLoggedCount / safeGoal) * 100));

  const activeKeys = Object.entries(dailyLogsByDate)
    .filter(([, entry]) => (entry?.loggedVerseKeys?.length ?? 0) > 0)
    .map(([key]) => key)
    .sort();

  const activeSet = new Set(activeKeys);

  let bestStreakDays = 0;
  let running = 0;
  let prevTime: number | null = null;

  for (const key of activeKeys) {
    const t = parseDateKey(key).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86_400_000) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreakDays) bestStreakDays = running;
    prevTime = t;
  }

  // Current streak counts backward from today (or yesterday if today is not logged yet)
  const cursor = parseDateKey(todayKey);
  if (!activeSet.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let currentStreakDays = 0;
  while (activeSet.has(toLocalDateKey(cursor))) {
    currentStreakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    todayKey,
    todayLoggedCount,
    dailyGoal: safeGoal,
    goalPercent,
    currentStreakDays,
    bestStreakDays,
    activeDaysCount: activeKeys.length,
  };
}