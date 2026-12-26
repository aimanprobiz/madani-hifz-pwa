import React, { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import type { MadaniDataset } from "./types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  GradedMasteryLevel,
  MasteryLevel,
} from "./types/memorization";
import type { DailyLogEntry } from "./types/dailyLog";
import { toLocalDateKey } from "./domain/dailyLogRollup";
import { createSeedMadaniDataset } from "./data/seedSample";
import { loadMadani1440Dataset } from "./data/madani1440Loader";
import {
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
  type PersistedAppState,
} from "./services/storageDb";
import { TopNavHeader } from "./components/TopNavHeader";
import { TabPagerTrack } from "./components/TabPagerTrack";
import { SurahsPage } from "./pages/SurahsPage";
import { SurahViewPage } from "./pages/SurahViewPage";
import { JuzPage } from "./pages/JuzPage";
import { DashboardPage } from "./pages/DashboardPage";
import { MushafPageView } from "./pages/MushafPageView";
import { ReviewPage } from "./pages/ReviewPage";
import { SettingsPage } from "./pages/SettingsPage";
import { useRecordReaderOrigin } from "./hooks/useReaderOrigin";

const ReaderOriginRecorder: React.FC = () => {
  useRecordReaderOrigin();
  return null;
};

function upsertDailyLogVerses(
  prevLogs: Record<string, DailyLogEntry>,
  dateKey: string,
  updates: Record<string, MasteryLevel | null>,
  nowIso: string
): Record<string, DailyLogEntry> {
  const existing = prevLogs[dateKey] ?? {
    dateKey,
    loggedVerseKeys: [],
    statusSnapshot: {},
    note: "",
    updatedAt: nowIso,
  };
  const nextSet = new Set(existing.loggedVerseKeys);
  const nextSnap = { ...existing.statusSnapshot };

  for (const [verseKey, status] of Object.entries(updates)) {
    if (status === null) {
      nextSet.delete(verseKey);
      delete nextSnap[verseKey];
    } else {
      nextSet.add(verseKey);
      nextSnap[verseKey] = status;
    }
  }

  const nextEntry: DailyLogEntry = {
    ...existing,
    loggedVerseKeys: Array.from(nextSet),
    statusSnapshot: nextSnap,
    updatedAt: nowIso,
  };

  return { ...prevLogs, [dateKey]: nextEntry };
}

export const App: React.FC = () => {
  const [dataset, setDataset] = useState<MadaniDataset>(() => createSeedMadaniDataset());
  const [appState, setAppState] = useState<PersistedAppState>(() => createDefaultPersistedState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadMadani1440Dataset(false), loadPersistedState()]).then(
      ([{ dataset: loadedDs }, loadedState]) => {
        if (!mounted) return;
        setDataset(loadedDs);
        setAppState(loadedState);
        setHydrated(true);
      }
    );

  return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", appState.theme);
    document.documentElement.setAttribute("data-ui-variant", "al-quran");
    if (appState.theme === "dark") {
      document.documentElement.removeAttribute("data-carbon-copy");
      document.documentElement.setAttribute("data-style-pack", "video-warm-dark");
    } else {
      document.documentElement.removeAttribute("data-carbon-copy");
      document.documentElement.removeAttribute("data-style-pack");
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        "content",
        appState.theme === "light" ? "#f8fafc" : "#090d16"
      );
    }
  }, [appState.theme]);

  useEffect(() => {
    if (!hydrated) return;
    void savePersistedState(appState);
  }, [appState, hydrated]);

  const handleSaveVerseStatus = (
    verseKey: string,
    status: MasteryLevel,
    note: string,
    dateKey: string = toLocalDateKey(new Date())
  ) => {
    const nowIso = new Date().toISOString();

    setAppState((prev) => {
      const existing = prev.progressByVerse[verseKey];
      const nextProgress = { ...prev.progressByVerse };
      if (status === "unmemorized" && !note.trim() && !existing?.note) {
        delete nextProgress[verseKey];
      } else {
        nextProgress[verseKey] = {
          verseKey,
          status,
          isMemorized: status !== "unmemorized",
          lastReviewedAt: nowIso,
          reviewCount: (existing?.reviewCount ?? 0) + 1,
          note,
        };
      }

      // Grading a verse counts as today's practice. On past dates, only verses
      // already in that day's log are updated, so history isn't backfilled.
      const entry = prev.dailyLogsByDate[dateKey];
      const isLoggedOnDate = entry?.loggedVerseKeys.includes(verseKey) ?? false;
      const isToday = dateKey === toLocalDateKey();
      const wasLoggedWithGrade =
        isLoggedOnDate && (entry?.statusSnapshot[verseKey] ?? "unmemorized") !== "unmemorized";

      let nextDailyLogs = prev.dailyLogsByDate;
      if (status === "unmemorized" && isToday && wasLoggedWithGrade) {
        // Clearing a grade also takes it back out of today's count
        nextDailyLogs = upsertDailyLogVerses(nextDailyLogs, dateKey, { [verseKey]: null }, nowIso);
      } else if (isLoggedOnDate || (isToday && status !== "unmemorized")) {
        nextDailyLogs = upsertDailyLogVerses(nextDailyLogs, dateKey, { [verseKey]: status }, nowIso);
      }

      return {
        ...prev,
        progressByVerse: nextProgress,
        dailyLogsByDate: nextDailyLogs,
      };
    });
  };

  const handleToggleQuickLog = (
    dateKey: string,
    verseKey: string,
    strength: GradedMasteryLevel = "weak"
  ) => {
    const nowIso = new Date().toISOString();

    setAppState((prev) => {
      const currentEntry = prev.dailyLogsByDate[dateKey];
      const isLoggedToday = currentEntry?.loggedVerseKeys.includes(verseKey) ?? false;
      const existing = prev.progressByVerse[verseKey];

      if (isLoggedToday) {
        return {
          ...prev,
          dailyLogsByDate: upsertDailyLogVerses(
            prev.dailyLogsByDate,
            dateKey,
            { [verseKey]: null },
            nowIso
          ),
        };
      }

      void strength;
      const snapshotStatus: MasteryLevel = existing?.status ?? "unmemorized";

      return {
        ...prev,
        dailyLogsByDate: upsertDailyLogVerses(
          prev.dailyLogsByDate,
          dateKey,
          { [verseKey]: snapshotStatus },
          nowIso
        ),
      };
    });
  };

  const handleBulkDailyLog = (
    dateKey: string,
    verseKeys: string[],
    mode: "log" | "clear"
  ) => {
    if (verseKeys.length === 0) return;
    const nowIso = new Date().toISOString();

    setAppState((prev) => {
      const updates: Record<string, MasteryLevel | null> = {};
      for (const verseKey of verseKeys) {
        if (mode === "clear") {
          updates[verseKey] = null;
        } else {
          const existing = prev.progressByVerse[verseKey];
          updates[verseKey] = existing?.status ?? "unmemorized";
        }
      }

      return {
        ...prev,
        dailyLogsByDate: upsertDailyLogVerses(
          prev.dailyLogsByDate,
          dateKey,
          updates,
          nowIso
        ),
      };
    });
  };

  const handleApplyBulkStatus = (
    verseKeys: string[],
    status: MasteryLevel,
    dateKey?: string
  ) => {
    if (verseKeys.length === 0) return;
    const nowIso = new Date().toISOString();

    setAppState((prev) => {
      const nextProgress = { ...prev.progressByVerse };
      const updates: Record<string, MasteryLevel> = {};

      for (const verseKey of verseKeys) {
        updates[verseKey] = status;
        const existing = nextProgress[verseKey];
        if (status === "unmemorized" && !existing?.note) {
          delete nextProgress[verseKey];
        } else {
          nextProgress[verseKey] = {
            verseKey,
            status,
            isMemorized: status !== "unmemorized",
            lastReviewedAt: nowIso,
            reviewCount: (existing?.reviewCount ?? 0) + 1,
            note: existing?.note ?? "",
          };
        }
      }

      let nextDailyLogs = prev.dailyLogsByDate;
      if (status === "unmemorized") {
        // As with a single verse, clearing grades takes them back out of today's count
        const todayKey = toLocalDateKey();
        const entry = nextDailyLogs[todayKey];
        const gradedToday = verseKeys.filter(
          (key) =>
            entry?.loggedVerseKeys.includes(key) &&
            (entry.statusSnapshot[key] ?? "unmemorized") !== "unmemorized"
        );
        if (gradedToday.length > 0) {
          nextDailyLogs = upsertDailyLogVerses(
            nextDailyLogs,
            todayKey,
            Object.fromEntries(gradedToday.map((key) => [key, null])),
            nowIso
          );
        }
      } else if (dateKey) {
        nextDailyLogs = upsertDailyLogVerses(nextDailyLogs, dateKey, updates, nowIso);
      }

      return {
        ...prev,
        progressByVerse: nextProgress,
        dailyLogsByDate: nextDailyLogs,
      };
    });
  };


  const handleSaveDailyNote = (dateKey: string, note: string) => {
    const nowIso = new Date().toISOString();
    setAppState((prev) => {
      const existing = prev.dailyLogsByDate[dateKey] ?? {
        dateKey,
        loggedVerseKeys: [],
        statusSnapshot: {},
        note: "",
        updatedAt: nowIso,
      };
      return {
        ...prev,
        dailyLogsByDate: {
          ...prev.dailyLogsByDate,
          [dateKey]: { ...existing, note, updatedAt: nowIso },
        },
      };
    });
  };

  const handleChangeAyatVisibility = (mode: AyatVisibilityMode) => {
    setAppState((prev) => ({ ...prev, defaultAyatVisibility: mode }));
  };

  const handleChangeArabicScriptMode = (mode: ArabicScriptMode) => {
    setAppState((prev) => ({ ...prev, arabicScriptMode: mode }));
  };

  const handleToggleTheme = () => {
    setAppState((prev) => ({
      ...prev,
      theme: prev.theme === "light" ? "dark" : "light",
    }));
  };

  const handleExportJson = () => JSON.stringify(appState, null, 2);

  const handleImportJson = (rawJson: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(rawJson) as PersistedAppState;
      if (!parsed || typeof parsed !== "object" || !parsed.progressByVerse) {
        return { ok: false, message: "Invalid backup JSON structure." };
      }
      setAppState({
        ...createDefaultPersistedState(),
        ...parsed,
        dailyLogsByDate: parsed.dailyLogsByDate ?? {},
        theme: parsed.theme === "dark" ? "dark" : "light",
      });
      return { ok: true, message: "Backup restored locally." };
    } catch {
      return { ok: false, message: "Could not parse JSON backup." };
    }
  };



  const primaryTabs = [
    {
      path: "/surahs",
      render: () => (
        <SurahsPage
          dataset={dataset}
          progressByVerse={appState.progressByVerse}
        />
      ),
    },
    {
      path: "/juz",
      render: () => (
        <JuzPage
          dataset={dataset}
          dailyLogsByDate={appState.dailyLogsByDate}
          onToggleQuickLog={handleToggleQuickLog}
          progressByVerse={appState.progressByVerse}
          defaultAyatVisibility={appState.defaultAyatVisibility}
          onSaveVerseStatus={handleSaveVerseStatus}
          onApplyBulkStatus={handleApplyBulkStatus}
          arabicScriptMode={appState.arabicScriptMode}
        />
      ),
    },
    {
      path: "/dashboard",
      render: () => (
        <DashboardPage
          dataset={dataset}
          progressByVerse={appState.progressByVerse}
          dailyLogsByDate={appState.dailyLogsByDate}
          defaultAyatVisibility={appState.defaultAyatVisibility}
          arabicScriptMode={appState.arabicScriptMode}
          onSaveVerseStatus={handleSaveVerseStatus}
          onSaveDailyNote={handleSaveDailyNote}
        />
      ),
    },

  ];

  return (
    <BrowserRouter>
      <div className="app-shell">
        <ReaderOriginRecorder />
        <TopNavHeader />
        <main className="app-main">
          <Routes>
            <Route path="/" element={<Navigate to="/surahs" replace />} />
            <Route path="/surahs" element={<TabPagerTrack tabs={primaryTabs} />} />
            <Route
              path="/surah/:surahNumber"
              element={
                <SurahViewPage
                  dataset={dataset}
                  dailyLogsByDate={appState.dailyLogsByDate}
                  onToggleQuickLog={handleToggleQuickLog}
                  progressByVerse={appState.progressByVerse}
                  defaultAyatVisibility={appState.defaultAyatVisibility}
                  onSaveVerseStatus={handleSaveVerseStatus}
                  onApplyBulkStatus={handleApplyBulkStatus}
                  arabicScriptMode={appState.arabicScriptMode}
                />
              }
            />
            <Route path="/juz" element={<TabPagerTrack tabs={primaryTabs} />} />
            <Route path="/log" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<TabPagerTrack tabs={primaryTabs} />} />
            <Route
              path="/review"
              element={
                <ReviewPage
                  dataset={dataset}
                  progressByVerse={appState.progressByVerse}
                  defaultAyatVisibility={appState.defaultAyatVisibility}
                  arabicScriptMode={appState.arabicScriptMode}
                  onSaveVerseStatus={handleSaveVerseStatus}
                />
              }
            />
            <Route
              path="/page/:pageNumber"
              element={
                <MushafPageView
                  dataset={dataset}
                  dailyLogsByDate={appState.dailyLogsByDate}
                  onToggleQuickLog={handleToggleQuickLog}
                  onApplyBulkDailyLog={handleBulkDailyLog}
                  progressByVerse={appState.progressByVerse}
                  defaultAyatVisibility={appState.defaultAyatVisibility}
                  arabicScriptMode={appState.arabicScriptMode}
                  onSaveVerseStatus={handleSaveVerseStatus}
                  onApplyBulkStatus={handleApplyBulkStatus}
                />
              }
            />
            <Route
              path="/settings"
              element={
                <SettingsPage
                  theme={appState.theme}
                  defaultAyatVisibility={appState.defaultAyatVisibility}
                  arabicScriptMode={appState.arabicScriptMode}
                  remoteSyncEndpoint={appState.remoteSyncEndpoint}
                  onToggleTheme={handleToggleTheme}
                  onChangeAyatVisibility={handleChangeAyatVisibility}
                  onChangeArabicScriptMode={handleChangeArabicScriptMode}
                  onUpdateRemoteEndpoint={(url) =>
                    setAppState((prev) => ({ ...prev, remoteSyncEndpoint: url }))
                  }
                  onExportJson={handleExportJson}
                  onImportJson={handleImportJson}
                />
              }
            />
            <Route path="*" element={<Navigate to="/surahs" replace />} />
          </Routes>
        </main>
        </div>
    </BrowserRouter>
  );
};
export default App;










