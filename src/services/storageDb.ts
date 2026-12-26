import { parseMushafScript } from "../domain/mushafLineLayout";
import { parseReadingPage } from "../domain/readingBookmark";
import { openDB, type DBSchema } from "idb";
import type {
  AppThemeMode,
  MushafScript,
  AyatVisibilityMode,
  VerseProgressRecord,
} from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import type { DailyPlan, PlanSettings } from "../types/plan";
import { DEFAULT_PLAN_SETTINGS, parsePlanSettings } from "../domain/dailyPlan";

const DB_NAME = "madani-hifz-db";
const DB_VERSION = 2;
const STORE_NAME = "app_state";
const STATE_KEY = "primary";

export interface PersistedAppState {
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  theme: AppThemeMode;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: MushafScript;
  remoteSyncEndpoint: string;
  planSettings: PlanSettings;
  todayPlan: DailyPlan | null;
  /** Mushaf page to carry on reading from. */
  readingPage: number | null;
}

interface MadaniDbSchema extends DBSchema {
  app_state: {
    key: string;
    value: PersistedAppState;
  };
}

export function createDefaultPersistedState(): PersistedAppState {
  return {
    progressByVerse: {},
    dailyLogsByDate: {},
    theme: "light",
    defaultAyatVisibility: "hidden",
    arabicScriptMode: "uthmani",
    remoteSyncEndpoint: "",
    planSettings: DEFAULT_PLAN_SETTINGS,
    todayPlan: null,
    readingPage: null,
  };
}

const memoryFallback = {
  state: createDefaultPersistedState(),
};

async function getDb() {
  if (typeof indexedDB === "undefined") return null;
  try {
    return await openDB<MadaniDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  } catch {
    return null;
  }
}

export async function loadPersistedState(): Promise<PersistedAppState> {
  const db = await getDb();
  if (!db) {
    return memoryFallback.state;
  }
  try {
    const saved = await db.get(STORE_NAME, STATE_KEY);
    if (!saved) {
      const initial = createDefaultPersistedState();
      await db.put(STORE_NAME, initial, STATE_KEY);
      memoryFallback.state = initial;
      return initial;
    }
    const defaults = createDefaultPersistedState();
    const merged: PersistedAppState = {
      ...defaults,
      ...saved,
      progressByVerse: saved.progressByVerse ?? {},
      dailyLogsByDate: saved.dailyLogsByDate ?? {},
      theme: saved.theme === "dark" ? "dark" : "light",
      defaultAyatVisibility:
        saved.defaultAyatVisibility === "revealed" ? "revealed" : "hidden",
      arabicScriptMode: parseMushafScript(saved.arabicScriptMode),
      remoteSyncEndpoint: saved.remoteSyncEndpoint ?? "",
      planSettings: parsePlanSettings(saved.planSettings),
      todayPlan: saved.todayPlan ?? null,
      readingPage: parseReadingPage(saved.readingPage),
    };
    memoryFallback.state = merged;
    return merged;
  } catch {
    return memoryFallback.state;
  }
}

export async function savePersistedState(nextState: PersistedAppState): Promise<void> {
  memoryFallback.state = nextState;
  const db = await getDb();
  if (!db) return;
  try {
    await db.put(STORE_NAME, nextState, STATE_KEY);
  } catch {
    // Keep in-memory state if IndexedDB quota or private mode blocks writes
  }
}
