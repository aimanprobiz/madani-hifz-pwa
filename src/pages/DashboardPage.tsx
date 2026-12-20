import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Layers, Lock, RefreshCw, Unlock } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import { computeReviewSummary } from "../domain/reviewSummary";
import { computeStreakMetrics } from "../domain/streakMetrics";
import { toLocalDateKey } from "../domain/dailyLogRollup";
import { findVerseSlotAcrossDataset, getAdjacentVerseKey } from "../domain/verseNavigation";
import { ProgressBar } from "../components/ProgressBar";
import { MemorizationCalendar } from "../components/MemorizationCalendar";
import { StreakGoalCard } from "../components/StreakGoalCard";
import { VerseStatusSheet } from "../components/VerseStatusSheet";

interface DashboardPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onSaveDailyNote: (dateKey: string, note: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onSaveDailyNote,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isLocked = searchParams.get("locked") === "1";

  const [todayKey] = useState<string>(() => toLocalDateKey());
  const selectedDateKey = searchParams.get("date") || todayKey;

  const wholeQuranAgg = useMemo(() => {
    const allKeys: string[] = [];
    for (const page of dataset.pages) {
      for (const slot of page.verses) allKeys.push(slot.verseKey);
    }
    return computeMasteryAggregate(allKeys, progressByVerse);
  }, [dataset.pages, progressByVerse]);

  const reviewSummary = useMemo(
    () => computeReviewSummary(progressByVerse),
    [progressByVerse]
  );

  const streakMetrics = useMemo(
    () => computeStreakMetrics(dailyLogsByDate, 10),
    [dailyLogsByDate]
  );

  const activeVerseKey = searchParams.get("verse");
  const selectedSlot = useMemo(
    () => findVerseSlotAcrossDataset(dataset, activeVerseKey),
    [dataset, activeVerseKey]
  );
  const prevVerseKey = useMemo(
    () => (activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, -1) : null),
    [dataset, activeVerseKey]
  );
  const nextVerseKey = useMemo(
    () => (activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, 1) : null),
    [dataset, activeVerseKey]
  );

  const toggleLock = () => {
    const next = new URLSearchParams(searchParams);
    if (isLocked) {
      next.delete("locked");
    } else {
      next.set("locked", "1");
    }
    setSearchParams(next, { replace: true });
  };

  const handleSelectDate = (dateKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("date", dateKey);
    setSearchParams(next, { replace: true });
  };

  const handleInspectVerse = (verseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("date", selectedDateKey);
    next.set("verse", verseKey);
    setSearchParams(next);
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div className="row-between">
        <div>
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Memorization Dashboard</h1>
          <div style={{ fontSize: "12px" }} className="muted">
            Whole Quran mastery, revision queue &amp; calendar log
          </div>
        </div>

        <button
          type="button"
          className={`btn ${isLocked ? "btn-primary" : ""}`}
          style={{ minHeight: "38px", padding: "6px 12px", fontSize: "12px" }}
          onClick={toggleLock}
          aria-pressed={isLocked}
          aria-label={isLocked ? "Unlock dashboard" : "Lock dashboard"}
        >
          {isLocked ? <Lock size={15} /> : <Unlock size={15} />}
          <span>{isLocked ? "Locked" : "Lock"}</span>
        </button>
      </div>

      <div className="card" style={{ borderTop: `4px solid ${wholeQuranAgg.colorHex}` }}>
        <div className="row-between" style={{ marginBottom: "8px" }}>
          <div>
            <div style={{ fontSize: "12px", fontWeight: 600 }} className="muted">
              Whole Quran Mastery ({dataset.edition})
            </div>
            <div style={{ fontSize: "22px", fontWeight: 800, color: wholeQuranAgg.colorHex }}>
              {wholeQuranAgg.completionPercent}%{" "}
              <span style={{ fontSize: "13px", fontWeight: 600 }} className="muted">
                ({wholeQuranAgg.memorizedCount} / {wholeQuranAgg.totalVerses} verses)
              </span>
            </div>
          </div>

        </div>

        <ProgressBar
          percent={wholeQuranAgg.completionPercent}
          colorHex={wholeQuranAgg.colorHex}
          height={10}
          ariaLabel="Whole Quran mastery progress"
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "8px",
            marginTop: "12px",
            fontSize: "12px",
          }}
        >
          <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
            <div className="muted">Weak</div>
            <strong style={{ color: "var(--mastery-weak)" }}>{wholeQuranAgg.weakCount}</strong>
          </div>
          <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
            <div className="muted">Shaky</div>
            <strong style={{ color: "var(--mastery-shaky)" }}>{wholeQuranAgg.shakyCount}</strong>
          </div>
          <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
            <div className="muted">Solid</div>
            <strong style={{ color: "var(--mastery-solid)" }}>{wholeQuranAgg.solidCount}</strong>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px" }}>
        <div className="card">
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px" }} className="muted">
            <CheckCircle2 size={14} style={{ color: "var(--mastery-solid)" }} />
            <span>Memorized Count</span>
          </div>
          <div style={{ fontSize: "18px", fontWeight: 700, marginTop: "4px" }}>
            {wholeQuranAgg.memorizedCount} verses
          </div>
        </div>

        <div className="card">
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px" }} className="muted">
            <Layers size={14} style={{ color: "var(--accent-primary)" }} />
            <span>Remaining Verses</span>
          </div>
          <div style={{ fontSize: "18px", fontWeight: 700, marginTop: "4px" }}>
            {wholeQuranAgg.unmemorizedCount} verses
          </div>
        </div>
      </div>

      <button
        type="button"
        className="card row-between"
        style={{ width: "100%", textAlign: "left", cursor: "pointer" }}
        onClick={() => navigate("/review")}
      >
        <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
          <RefreshCw size={16} style={{ color: "var(--accent-primary)" }} />
          <div>
            <div style={{ fontSize: "14px", fontWeight: 700 }}>Revision Queue</div>
            <div style={{ fontSize: "12px" }} className="muted">
              {reviewSummary.totalDue > 0
                ? `${reviewSummary.weakCount} weak · ${reviewSummary.shakyCount} shaky due`
                : "No weak or shaky verses queued"}
            </div>
          </div>
        </div>
        <span className="pill">{reviewSummary.totalDue} due</span>
      </button>

      <StreakGoalCard
        metrics={streakMetrics}
        showJumpToday={selectedDateKey !== todayKey}
        onJumpToday={() => handleSelectDate(todayKey)}
      />

      <MemorizationCalendar
        selectedDateKey={selectedDateKey}
        dailyLogsByDate={dailyLogsByDate}
        progressByVerse={progressByVerse}
        surahs={dataset.surahs}
        verseToPage={dataset.verseToPage}
        onSelectDate={handleSelectDate}
        onSaveNote={onSaveDailyNote}
        onInspectVerse={handleInspectVerse}
      />

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        arabicScriptMode={arabicScriptMode}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={(verseKey, status, note) =>
          onSaveVerseStatus(verseKey, status, note, selectedDateKey)
        }
      />
    </div>
  );
};
