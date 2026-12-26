import { parseMushafScript } from "./mushafLineLayout";
import type { DailyLogEntry, LogKind } from "../types/dailyLog";
import { LOG_KINDS } from "./practiceLog";
import { parsePlanSettings } from "./dailyPlan";
import { parseReadingPage } from "./readingBookmark";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import { createDefaultPersistedState, type PersistedAppState } from "../services/storageDb";

const VERSE_KEY = /^\d{1,3}:\d{1,3}$/;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES: MasteryLevel[] = ["unmemorized", "weak", "shaky", "solid"];

export interface BackupSummary {
  gradedVerses: number;
  loggedDays: number;
}

export type BackupResult =
  | { ok: true; state: PersistedAppState }
  | { ok: false; message: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStatus(value: unknown): value is MasteryLevel {
  return STATUSES.includes(value as MasteryLevel);
}

function parseKinds(value: unknown): Record<string, LogKind[]> | undefined {
  if (!isObject(value)) return undefined;
  const kinds: Record<string, LogKind[]> = {};
  for (const [verseKey, list] of Object.entries(value)) {
    if (!VERSE_KEY.test(verseKey) || !Array.isArray(list)) continue;
    const known = LOG_KINDS.map((k) => k.id).filter((id) => list.includes(id));
    if (known.length > 0) kinds[verseKey] = known;
  }
  return kinds;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function summarizeState(state: PersistedAppState): BackupSummary {
  return {
    gradedVerses: Object.values(state.progressByVerse).filter((r) => r.status !== "unmemorized")
      .length,
    loggedDays: Object.values(state.dailyLogsByDate).filter((d) => d.loggedVerseKeys.length > 0)
      .length,
  };
}

export function describeProgress(state: PersistedAppState): string {
  const { gradedVerses, loggedDays } = summarizeState(state);
  return `${gradedVerses} ${gradedVerses === 1 ? "verse" : "verses"} graded and ${loggedDays} ${
    loggedDays === 1 ? "day" : "days"
  } logged`;
}

/** Reads a backup file, keeping only entries the app understands so a damaged file can't break it. */
export function parseBackup(raw: string): BackupResult {
  let data: unknown;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, message: "This isn't a backup from this app." };
  }
  if (!isObject(data) || !isObject(data.progressByVerse)) {
    return { ok: false, message: "This isn't a backup from this app." };
  }

  const progressByVerse: Record<string, VerseProgressRecord> = {};
  for (const [verseKey, record] of Object.entries(data.progressByVerse)) {
    if (!VERSE_KEY.test(verseKey) || !isObject(record) || !isStatus(record.status)) continue;
    progressByVerse[verseKey] = {
      ...(record as unknown as VerseProgressRecord),
      verseKey,
      status: record.status,
      isMemorized: record.status !== "unmemorized",
      reviewCount: typeof record.reviewCount === "number" ? record.reviewCount : 0,
      note: text(record.note),
    };
  }

  const dailyLogsByDate: Record<string, DailyLogEntry> = {};
  for (const [dateKey, entry] of Object.entries(
    isObject(data.dailyLogsByDate) ? data.dailyLogsByDate : {}
  )) {
    if (!DATE_KEY.test(dateKey) || !isObject(entry) || !Array.isArray(entry.loggedVerseKeys)) {
      continue;
    }
    const snapshot = isObject(entry.statusSnapshot) ? entry.statusSnapshot : {};
    dailyLogsByDate[dateKey] = {
      ...(entry as unknown as DailyLogEntry),
      dateKey,
      loggedVerseKeys: entry.loggedVerseKeys.filter(
        (key): key is string => typeof key === "string" && VERSE_KEY.test(key)
      ),
      statusSnapshot: Object.fromEntries(
        Object.entries(snapshot).filter(([, status]) => isStatus(status))
      ) as DailyLogEntry["statusSnapshot"],
      kinds: parseKinds(entry.kinds),
      activities: Array.isArray(entry.activities)
        ? (entry.activities as DailyLogEntry["activities"])
        : undefined,
      note: text(entry.note),
      updatedAt: text(entry.updatedAt, new Date().toISOString()),
    };
  }

  return {
    ok: true,
    state: {
      ...createDefaultPersistedState(),
      progressByVerse,
      dailyLogsByDate,
      theme: data.theme === "dark" ? "dark" : "light",
      defaultAyatVisibility: data.defaultAyatVisibility === "revealed" ? "revealed" : "hidden",
      arabicScriptMode: parseMushafScript(data.arabicScriptMode),
      remoteSyncEndpoint: text(data.remoteSyncEndpoint),
      planSettings: parsePlanSettings(data.planSettings),
      readingPage: parseReadingPage(data.readingPage),
    },
  };
}
