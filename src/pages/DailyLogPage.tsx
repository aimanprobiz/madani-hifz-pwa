import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Calendar, CheckSquare, Eye, Layers } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  GradedMasteryLevel,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { DailyLogEntry, DailyLogScopeType, LoggerInteractionMode } from "../types/dailyLog";
import { buildPriorMemorizationMap, toLocalDateKey } from "../domain/dailyLogRollup";
import { findVerseSlotAcrossDataset, getAdjacentVerseKey } from "../domain/verseNavigation";
import { DailyLogGrid } from "../components/DailyLogGrid";
import { VerseStatusSheet } from "../components/VerseStatusSheet";

interface DailyLogPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onToggleQuickLog: (dateKey: string, verseKey: string, strength: GradedMasteryLevel) => void;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkDailyLog: (dateKey: string, verseKeys: string[], mode: "log" | "clear") => void;
}

export const DailyLogPage: React.FC<DailyLogPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onToggleQuickLog,
  onSaveVerseStatus,
  onApplyBulkDailyLog,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [todayKey] = useState<string>(() => toLocalDateKey());
  const activeDateKey = searchParams.get("date") || todayKey;
  const showPageSections = searchParams.get("pages") !== "0";

  const [scopeType, setScopeType] = useState<DailyLogScopeType>("juz");
  const [scopeId, setScopeId] = useState<number>(30);
  const [mode, setMode] = useState<LoggerInteractionMode>("quick-log");
  const defaultTapStrength: GradedMasteryLevel = "weak";
  const [toast, setToast] = useState<string | null>(null);

  const scopeVerses = useMemo(() => {
    if (scopeType === "page") {
      const page = dataset.pages[Math.min(604, Math.max(1, scopeId)) - 1] ?? dataset.pages[0];
      return page.verses;
    }
    if (scopeType === "surah") {
      return dataset.pages.flatMap((p) => p.verses.filter((v) => v.surahNumber === scopeId));
    }
    const juz = dataset.juzList.find((j) => j.juzNumber === scopeId) ?? dataset.juzList[29];
    return dataset.pages
      .filter((p) => p.pageNumber >= juz.startPage && p.pageNumber <= juz.endPage)
      .flatMap((p) => p.verses);
  }, [dataset.juzList, dataset.pages, scopeId, scopeType]);

  const activeEntry = dailyLogsByDate[activeDateKey];
  const loggedSet = useMemo(
    () => new Set(activeEntry?.loggedVerseKeys ?? []),
    [activeEntry?.loggedVerseKeys]
  );

  const priorMap = useMemo(
    () => buildPriorMemorizationMap(activeDateKey, dailyLogsByDate, progressByVerse),
    [activeDateKey, dailyLogsByDate, progressByVerse]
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

  const setDateParam = (nextDate: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("date", nextDate);
    setSearchParams(next, { replace: true });
  };

  const togglePageSections = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (prev.get("pages") === "0") {
          next.delete("pages");
        } else {
          next.set("pages", "0");
        }
        return next;
      },
      { replace: true }
    );
  };

  const handleInspectVerse = (verseKey: string) => {
    const slot = findVerseSlotAcrossDataset(dataset, verseKey);
    if (!slot) {
      setToast(`Could not locate verse ${verseKey} in dataset.`);
      return;
    }
    setToast(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("date", activeDateKey);
      next.set("verse", verseKey);
      return next;
    });
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true });
  };

  const handleQuickLogTap = (verseKey: string) => {
    const prior = priorMap[verseKey];
    onToggleQuickLog(activeDateKey, verseKey, "weak");
    if (!loggedSet.has(verseKey) && prior) {
      setToast(`Logged ${verseKey} to ${activeDateKey} (previously logged ${prior.dateKey}).`);
    } else {
      setToast(null);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div className="row-between" style={{ flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Daily Hifz Log</h1>
          <div style={{ fontSize: "12px" }} className="muted">
            Page &amp; Surah sub-sections by default, tap box to log/unlock, eye to grade
          </div>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
            <span className="muted">Date</span>
            <input
              type="date"
              value={activeDateKey}
              onChange={(e) => {
                if (e.target.value) setDateParam(e.target.value);
              }}
              style={{
                minHeight: "38px",
                borderRadius: "10px",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                padding: "4px 8px",
              }}
            />
          </label>
          <button
            type="button"
            className="btn"
            style={{ minHeight: "38px", padding: "6px 10px", fontSize: "12px" }}
            onClick={() => navigate(`/dashboard?date=${encodeURIComponent(activeDateKey)}`)}
          >
            <Calendar size={14} />
            <span>Calendar</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="card" style={{ borderColor: "var(--accent-primary)", padding: "10px 14px" }}>
          <div style={{ fontSize: "12px", fontWeight: 600 }}>{toast}</div>
        </div>
      )}

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div className="row-between" style={{ flexWrap: "wrap" }}>
          <div className="mode-segmented" role="group" aria-label="Logger interaction mode">
            <button
              type="button"
              className={`btn ${mode === "quick-log" ? "btn-primary" : ""}`}
              style={{ minHeight: "36px", padding: "4px 10px", fontSize: "12px" }}
              onClick={() => setMode("quick-log")}
            >
              <CheckSquare size={14} />
              <span>Quick-Log</span>
            </button>
            <button
              type="button"
              className={`btn ${mode === "inspect" ? "btn-primary" : ""}`}
              style={{ minHeight: "36px", padding: "4px 10px", fontSize: "12px" }}
              onClick={() => setMode("inspect")}
            >
              <Eye size={14} />
              <span>Inspect / Grade</span>
            </button>
          </div>

          {scopeType !== "page" && (
            <button
              type="button"
              className={`btn ${showPageSections ? "btn-primary" : ""}`}
              style={{ minHeight: "36px", padding: "4px 10px", fontSize: "12px" }}
              aria-pressed={showPageSections}
              onClick={togglePageSections}
            >
              <Layers size={14} />
              <span>Pages: {showPageSections ? "On" : "Off"}</span>
            </button>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <select
            value={scopeType}
            onChange={(e) => {
              const nextType = e.target.value as DailyLogScopeType;
              setScopeType(nextType);
              setScopeId(nextType === "juz" ? 30 : 1);
            }}
            aria-label="Scope type"
            style={{
              minHeight: "38px",
              borderRadius: "10px",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface-alt)",
              color: "var(--text-primary)",
              padding: "0 8px",
              fontSize: "12px",
            }}
          >
            <option value="juz">Juz&apos;</option>
            <option value="surah">Surah</option>
            <option value="page">Page</option>
          </select>

          <select
            value={scopeId}
            onChange={(e) => setScopeId(Number(e.target.value))}
            aria-label="Scope selection"
            style={{
              minHeight: "38px",
              borderRadius: "10px",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface-alt)",
              color: "var(--text-primary)",
              padding: "0 8px",
              fontSize: "12px",
            }}
          >
            {scopeType === "juz" &&
              dataset.juzList.map((j) => (
                <option key={j.juzNumber} value={j.juzNumber}>
                  Juz&apos; {j.juzNumber}
                </option>
              ))}
            {scopeType === "surah" &&
              dataset.surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.nameTransliterated}
                </option>
              ))}
            {scopeType === "page" &&
              Array.from({ length: 604 }, (_, i) => i + 1).map((p) => (
                <option key={p} value={p}>
                  Page {p}
                </option>
              ))}
          </select>
        </div>
      </div>

      <DailyLogGrid
        verses={scopeVerses}
        surahs={dataset.surahs}
        scopeType={scopeType}
        showPageSections={showPageSections}
        loggedSet={loggedSet}
        progressByVerse={progressByVerse}
        priorMap={priorMap}
        mode={mode}
        defaultTapStrength={defaultTapStrength}
        onToggleQuickLog={handleQuickLogTap}
        onInspectVerse={handleInspectVerse}
        onBulkSetLogged={(keys, status) =>
          onApplyBulkDailyLog(activeDateKey, keys, status === "unmemorized" ? "clear" : "log")
        }
      />

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        arabicScriptMode={arabicScriptMode}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={(verseKey, status, note) => onSaveVerseStatus(verseKey, status, note, activeDateKey)}
      />
    </div>
  );
};