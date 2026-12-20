import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Calendar, ChevronLeft, ChevronRight, Layers } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  GradedMasteryLevel,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { DailyLogEntry, DailyLogScopeType } from "../types/dailyLog";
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
  onApplyBulkDailyLog: (dateKey: string, verseKeys: string[], mode: "log" | "clear") => void;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
}

export const DailyLogPage: React.FC<DailyLogPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onToggleQuickLog,
  onApplyBulkDailyLog,
  onSaveVerseStatus,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [todayKey] = useState<string>(() => toLocalDateKey());
  const activeDateKey = searchParams.get("date") || todayKey;
  const showPageSections = searchParams.get("pages") !== "0";

  const [scopeType, setScopeType] = useState<DailyLogScopeType>("juz");
  const [scopeId, setScopeId] = useState<number>(30);
  const defaultTapStrength: GradedMasteryLevel = "weak";
  const [toast, setToast] = useState<string | null>(null);

  const maxScopeId = scopeType === "page" ? 604 : scopeType === "surah" ? 114 : 30;
  const canStepPrev = scopeId > 1;
  const canStepNext = scopeId < maxScopeId;

  const handleStepScope = (delta: -1 | 1) => {
    setScopeId((prev) => Math.min(maxScopeId, Math.max(1, prev + delta)));
  };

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

  const handleQuickLogTap = (verseKey: string) => {
    const prior = priorMap[verseKey];
    onToggleQuickLog(activeDateKey, verseKey, "weak");
    if (!loggedSet.has(verseKey) && prior) {
      setToast(`Logged ${verseKey} to ${activeDateKey} (previously logged ${prior.dateKey}).`);
    } else {
      setToast(null);
    }
  };

  const handleInspectVerse = (verseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", verseKey);
    setSearchParams(next);
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true });
  };

  const handleSaveFromSheet = (verseKey: string, status: MasteryLevel, note: string) => {
    if (!loggedSet.has(verseKey)) {
      onApplyBulkDailyLog(activeDateKey, [verseKey], "log");
    }
    onSaveVerseStatus(verseKey, status, note, activeDateKey);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div className="row-between" style={{ flexWrap: "wrap", gap: "8px" }}>
        <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Daily Hifz Log</h1>
        <div className="log-date-row" data-no-tab-swipe="true">
          <input
            type="date"
            aria-label="Log date"
            value={activeDateKey}
            onChange={(e) => {
              if (e.target.value) setDateParam(e.target.value);
            }}
            style={{
              minHeight: "36px",
              borderRadius: "10px",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              padding: "4px 8px",
              fontSize: "12px",
            }}
          />
          {activeDateKey !== todayKey && (
            <button
              type="button"
              className="btn"
              style={{ minHeight: "36px", padding: "4px 10px", fontSize: "12px" }}
              onClick={() => setDateParam(todayKey)}
            >
              Today
            </button>
          )}
          <button
            type="button"
            className="btn"
            style={{ minHeight: "36px", padding: "4px 10px", fontSize: "12px" }}
            onClick={() => navigate(`/dashboard?date=${encodeURIComponent(activeDateKey)}`)}
          >
            <Calendar size={14} />
            <span>Calendar</span>
          </button>
          {scopeType !== "page" && (
            <button
              type="button"
              className={`btn ${showPageSections ? "btn-primary" : ""}`}
              style={{ minHeight: "36px", padding: "4px 10px", fontSize: "12px", whiteSpace: "nowrap" }}
              aria-pressed={showPageSections}
              onClick={togglePageSections}
            >
              <Layers size={14} />
              <span>Pages: {showPageSections ? "On" : "Off"}</span>
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="card" style={{ borderColor: "var(--accent-primary)", padding: "10px 14px" }}>
          <div style={{ fontSize: "12px", fontWeight: 600 }}>{toast}</div>
        </div>
      )}

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "86px minmax(0, 1fr) auto", gap: "6px", alignItems: "center", width: "100%", minWidth: 0 }}>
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
              width: "100%",
              minWidth: 0,
              maxWidth: "100%",
              overflow: "hidden",
              textOverflow: "ellipsis",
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

          <div className="log-stepper-group" data-no-tab-swipe="true">
            <button
              type="button"
              className="log-stepper-btn"
              disabled={!canStepPrev}
              onClick={() => handleStepScope(-1)}
              aria-label="Previous scope"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="log-stepper-btn"
              disabled={!canStepNext}
              onClick={() => handleStepScope(1)}
              aria-label="Next scope"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <DailyLogGrid
        verses={scopeVerses}
        surahs={dataset.surahs}
        scopeType={scopeType}
        scopeId={scopeId}
        showPageSections={showPageSections}
        loggedSet={loggedSet}
        progressByVerse={progressByVerse}
        defaultTapStrength={defaultTapStrength}
        onToggleQuickLog={handleQuickLogTap}
        onInspectVerse={handleInspectVerse}
        onBulkSetLogged={(keys, status: MasteryLevel) =>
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
        onSaveStatus={handleSaveFromSheet}
      />
    </div>
  );
};
