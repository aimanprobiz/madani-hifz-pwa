import type { VerseProgressRecord } from "../types/memorization";
import type { DailyLogEntry, PriorMemorizationHit } from "../types/dailyLog";

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const parts = dateKey.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return new Date();
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function shiftDateKey(dateKey: string, deltaMonths: number): string {
  const d = parseDateKey(dateKey);
  d.setMonth(d.getMonth() + deltaMonths);
  return toLocalDateKey(d);
}

export function buildPriorMemorizationMap(
  activeDateKey: string,
  dailyLogsByDate: Record<string, DailyLogEntry>,
  progressByVerse: Record<string, VerseProgressRecord>
): Record<string, PriorMemorizationHit> {
  const dates = Object.keys(dailyLogsByDate).sort();
  const map: Record<string, PriorMemorizationHit> = {};

  for (const dateKey of dates) {
    if (dateKey === activeDateKey) continue;
    const entry = dailyLogsByDate[dateKey];
    for (const verseKey of entry.loggedVerseKeys) {
      const snap = entry.statusSnapshot[verseKey] ?? progressByVerse[verseKey]?.status ?? "shaky";
      map[verseKey] = { dateKey, status: snap };
    }
  }
  return map;
}

export interface CalendarDayCell {
  dateKey: string;
  dayOfMonth: number;
  inMonth: boolean;
  loggedCount: number;
  hasNote: boolean;
}

export function buildMonthCalendarCells(
  anchorDateKey: string,
  dailyLogsByDate: Record<string, DailyLogEntry>
): { monthLabel: string; cells: CalendarDayCell[] } {
  const anchor = parseDateKey(anchorDateKey);
  const year = anchor.getFullYear();
  const month = anchor.getMonth();

  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = firstOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells: CalendarDayCell[] = [];

  for (let i = startWeekday - 1; i >= 0; i -= 1) {
    const day = daysInPrevMonth - i;
    const prevDate = new Date(year, month - 1, day);
    const key = toLocalDateKey(prevDate);
    const entry = dailyLogsByDate[key];
    cells.push({
      dateKey: key,
      dayOfMonth: day,
      inMonth: false,
      loggedCount: entry?.loggedVerseKeys.length ?? 0,
      hasNote: Boolean(entry?.note?.trim()),
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = toLocalDateKey(new Date(year, month, day));
    const entry = dailyLogsByDate[key];
    cells.push({
      dateKey: key,
      dayOfMonth: day,
      inMonth: true,
      loggedCount: entry?.loggedVerseKeys.length ?? 0,
      hasNote: Boolean(entry?.note?.trim()),
    });
  }

  while (cells.length % 7 !== 0) {
    const nextDay = cells.length - (startWeekday + daysInMonth) + 1;
    const nextDate = new Date(year, month + 1, nextDay);
    const key = toLocalDateKey(nextDate);
    const entry = dailyLogsByDate[key];
    cells.push({
      dateKey: key,
      dayOfMonth: nextDay,
      inMonth: false,
      loggedCount: entry?.loggedVerseKeys.length ?? 0,
      hasNote: Boolean(entry?.note?.trim()),
    });
  }

  const monthLabel = firstOfMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  return { monthLabel, cells };
}
