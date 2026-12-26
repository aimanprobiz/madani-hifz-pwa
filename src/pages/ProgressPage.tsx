import React, { useMemo } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import { useTodayKey } from "../hooks/useTodayKey";
import {
  findVerseSlotAcrossDataset,
  getAdjacentVerseKey,
  VERSE_SHEET_STATE,
} from "../domain/verseNavigation";
import { ActivityCard } from "../components/ActivityCard";
import { CollapsibleCard } from "../components/CollapsibleCard";
import { MemorizationCalendar } from "../components/MemorizationCalendar";
import { MemorizedCard } from "../components/MemorizedCard";
import { QuranMap } from "../components/QuranMap";
import { VerseStatusSheet } from "../components/VerseStatusSheet";

interface ProgressPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onSaveDailyNote: (dateKey: string, note: string) => void;
}

export const ProgressPage: React.FC<ProgressPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onSaveDailyNote,
}) => {
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayKey = useTodayKey();

  // This screen also renders beside the Quran tab, whose verse sheet must not open twice
  const isActive = pathname.startsWith("/progress");
  const selectedDateKey = (isActive && searchParams.get("date")) || todayKey;
  const activeVerseKey = isActive ? searchParams.get("verse") : null;

  const [selectedSlot, prevVerseKey, nextVerseKey] = useMemo(
    () =>
      [
        findVerseSlotAcrossDataset(dataset, activeVerseKey),
        activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, -1) : null,
        activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, 1) : null,
      ] as const,
    [dataset, activeVerseKey]
  );

  const withParams = (changes: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    return next;
  };

  return (
    <div className="progress-page">
      <h1>Progress</h1>

      <MemorizedCard dataset={dataset} progressByVerse={progressByVerse} />
      <ActivityCard dataset={dataset} dailyLogsByDate={dailyLogsByDate} todayKey={todayKey} />
      <CollapsibleCard title="Quran map" storageKey="madani-hifz-map-card" defaultOpen={false}>
        <QuranMap
          dataset={dataset}
          progressByVerse={progressByVerse}
          dailyLogsByDate={dailyLogsByDate}
          todayKey={todayKey}
        />
      </CollapsibleCard>
      <CollapsibleCard title="Calendar" storageKey="madani-hifz-calendar-card" defaultOpen>
        <MemorizationCalendar
          selectedDateKey={selectedDateKey}
          todayKey={todayKey}
          dailyLogsByDate={dailyLogsByDate}
          progressByVerse={progressByVerse}
          surahs={dataset.surahs}
          verseToPage={dataset.verseToPage}
          onSelectDate={(date) => setSearchParams(withParams({ date }), { replace: true })}
          onSaveNote={onSaveDailyNote}
          onInspectVerse={(verse) =>
            setSearchParams(withParams({ date: selectedDateKey, verse }), {
              state: VERSE_SHEET_STATE,
            })
          }
        />
      </CollapsibleCard>

      {isActive && (
        <VerseStatusSheet
          verseSlot={selectedSlot}
          record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
          defaultAyatVisibility={defaultAyatVisibility}
          arabicScriptMode={arabicScriptMode}
          prevVerseKey={prevVerseKey}
          nextVerseKey={nextVerseKey}
          onNavigateVerse={(verse) =>
            setSearchParams(withParams({ verse }), {
              replace: true,
              state: window.history.state?.usr,
            })
          }
          onSaveStatus={(verseKey, status, note) =>
            onSaveVerseStatus(verseKey, status, note, selectedDateKey)
          }
        />
      )}
    </div>
  );
};
