import React, { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import type { MadaniDataset } from "./types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  MasteryLevel,
} from "./types/memorization";
import type { DailyPlan, PlanSettings } from "./types/plan";
import { toLocalDateKey } from "./domain/dailyLogRollup";
import { buildDailyPlan } from "./domain/dailyPlan";
import { updateLoggedGrades, type DailyLogs } from "./domain/practiceLog";
import { PracticeLogProvider } from "./components/PracticeLogProvider";
import { createSeedMadaniDataset } from "./data/seedSample";
import { loadMadani1440Dataset } from "./data/madani1440Loader";
import {
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
  type PersistedAppState,
} from "./services/storageDb";
import { TopNavHeader } from "./components/TopNavHeader";
import { TabPagerTrack, type TabPagerItem } from "./components/TabPagerTrack";
import { SurahsPage } from "./pages/SurahsPage";
import { SurahViewPage } from "./pages/SurahViewPage";
import { JuzPage } from "./pages/JuzPage";
import { ProgressPage } from "./pages/ProgressPage";
import { DashboardPage } from "./pages/DashboardPage";
import { MushafPageView } from "./pages/MushafPageView";
import { ReviewPage } from "./pages/ReviewPage";
import { SettingsPage } from "./pages/SettingsPage";
import { useRecordReaderOrigin } from "./hooks/useReaderOrigin";

const ReaderOriginRecorder: React.FC = () => {
  useRecordReaderOrigin();
  return null;
};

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

      return {
        ...prev,
        progressByVerse: nextProgress,
        // Grading never logs a verse; it only refreshes the grade shown on that day's log
        dailyLogsByDate: updateLoggedGrades(prev.dailyLogsByDate, dateKey, [verseKey], status),
      };
    });
  };

  const handleUpdateLogs = (
    update: (logs: DailyLogs, progress: PersistedAppState["progressByVerse"]) => DailyLogs
  ) => {
    setAppState((prev) => ({
      ...prev,
      dailyLogsByDate: update(prev.dailyLogsByDate, prev.progressByVerse),
    }));
  };

  const handleApplyBulkStatus = (verseKeys: string[], status: MasteryLevel) => {
    if (verseKeys.length === 0) return;
    const nowIso = new Date().toISOString();

    setAppState((prev) => {
      const nextProgress = { ...prev.progressByVerse };

      for (const verseKey of verseKeys) {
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

      return {
        ...prev,
        progressByVerse: nextProgress,
        dailyLogsByDate: updateLoggedGrades(
          prev.dailyLogsByDate,
          toLocalDateKey(),
          verseKeys,
          status
        ),
      };
    });
  };


  const handleRestoreGrades = (
    records: Record<string, PersistedAppState["progressByVerse"][string] | undefined>
  ) => {
    setAppState((prev) => {
      const progressByVerse = { ...prev.progressByVerse };
      let dailyLogsByDate = prev.dailyLogsByDate;
      for (const [verseKey, record] of Object.entries(records)) {
        if (record) progressByVerse[verseKey] = record;
        else delete progressByVerse[verseKey];
        dailyLogsByDate = updateLoggedGrades(
          dailyLogsByDate,
          toLocalDateKey(),
          [verseKey],
          record?.status ?? "unmemorized"
        );
      }
      return { ...prev, progressByVerse, dailyLogsByDate };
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

  const handleSavePlanSettings = (planSettings: PlanSettings) => {
    setAppState((prev) => ({
      ...prev,
      planSettings,
      // Other changes leave today's revision as it is
      todayPlan:
        planSettings.revisionPages === prev.planSettings.revisionPages
          ? prev.todayPlan
          : buildDailyPlan(
              {
                dataset,
                progress: prev.progressByVerse,
                logs: prev.dailyLogsByDate,
                settings: planSettings,
                todayKey: toLocalDateKey(),
              },
              prev.todayPlan
            ),
    }));
  };

  /** Swaps in another record, keeping appearance and reading preferences. */
  const handleReplaceRecord = (record: PersistedAppState) => {
    const { progressByVerse, dailyLogsByDate, planSettings, todayPlan, readingPage } = record;
    setAppState((prev) => ({
      ...prev,
      progressByVerse,
      dailyLogsByDate,
      planSettings,
      todayPlan,
      readingPage,
    }));
  };

  const handleSaveTodayPlan = useCallback((todayPlan: DailyPlan) => {
    setAppState((prev) => ({ ...prev, todayPlan }));
  }, []);

  const primaryTabs: TabPagerItem[] = [
    {
      path: "/dashboard",
      render: () => (
        <DashboardPage
          dataset={dataset}
          progressByVerse={appState.progressByVerse}
          dailyLogsByDate={appState.dailyLogsByDate}
          planSettings={appState.planSettings}
          savedPlan={appState.todayPlan}
          onSavePlanSettings={handleSavePlanSettings}
          onSaveTodayPlan={handleSaveTodayPlan}
        />
      ),
    },
    {
      path: "/surahs",
      alsoAt: "/juz",
      render: (pathname) =>
        pathname.startsWith("/juz") ? (
          <JuzPage
            dataset={dataset}
            progressByVerse={appState.progressByVerse}
            defaultAyatVisibility={appState.defaultAyatVisibility}
            onSaveVerseStatus={handleSaveVerseStatus}
            onApplyBulkStatus={handleApplyBulkStatus}
            arabicScriptMode={appState.arabicScriptMode}
          />
        ) : (
          <SurahsPage dataset={dataset} progressByVerse={appState.progressByVerse} />
        ),
    },
    {
      path: "/progress",
      render: () => (
        <ProgressPage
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
      <PracticeLogProvider
        dataset={dataset}
        dailyLogsByDate={appState.dailyLogsByDate}
        progressByVerse={appState.progressByVerse}
        onGradeVerses={handleApplyBulkStatus}
        onRestoreGrades={handleRestoreGrades}
        onUpdateLogs={handleUpdateLogs}
        readingPage={appState.readingPage}
        onSetReadingPage={(readingPage) => setAppState((prev) => ({ ...prev, readingPage }))}
      >
      <div className="app-shell">
        <ReaderOriginRecorder />
        <TopNavHeader />
        <main className="app-main">
          {/* Screens drawn from an empty record could save over the real one, such as today's plan */}
          {hydrated && (
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/surahs" element={<TabPagerTrack tabs={primaryTabs} />} />
            <Route
              path="/surah/:surahNumber"
              element={
                <SurahViewPage
                  dataset={dataset}
                  progressByVerse={appState.progressByVerse}
                  defaultAyatVisibility={appState.defaultAyatVisibility}
                  onSaveVerseStatus={handleSaveVerseStatus}
                  onApplyBulkStatus={handleApplyBulkStatus}
                  arabicScriptMode={appState.arabicScriptMode}
                />
              }
            />
            <Route path="/juz" element={<TabPagerTrack tabs={primaryTabs} />} />
            <Route path="/log" element={<Navigate to="/progress" replace />} />
            <Route path="/progress" element={<TabPagerTrack tabs={primaryTabs} />} />
            <Route path="/dashboard" element={<TabPagerTrack tabs={primaryTabs} />} />
            <Route
              path="/review"
              element={
                <ReviewPage
                  dataset={dataset}
                  progressByVerse={appState.progressByVerse}
                  dailyLogsByDate={appState.dailyLogsByDate}
                  plan={appState.todayPlan}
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
                  readingTarget={appState.planSettings.readingPages}
                  progressByVerse={appState.progressByVerse}
                  plan={appState.todayPlan}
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
                  state={appState}
                  onToggleTheme={handleToggleTheme}
                  onChangeAyatVisibility={handleChangeAyatVisibility}
                  onChangeArabicScriptMode={handleChangeArabicScriptMode}
                  onRestore={setAppState}
                  onClearData={() => handleReplaceRecord(createDefaultPersistedState())}
                  onUndoClear={handleReplaceRecord}
                />
              }
            />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
          )}
        </main>
      </div>
      </PracticeLogProvider>
    </BrowserRouter>
  );
};
export default App;










