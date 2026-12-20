import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  GradedMasteryLevel,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { PageVerseSlot } from "../types/quran";
import { fetchArabicVerse, getCachedArabicVerse } from "../services/quranArabicApi";

interface VerseStatusSheetProps {
  verseSlot: PageVerseSlot | null;
  record: VerseProgressRecord | undefined;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode?: ArabicScriptMode;
  prevVerseKey: string | null;
  nextVerseKey: string | null;
  onNavigateVerse: (targetVerseKey: string) => void;
  onSaveStatus: (verseKey: string, status: MasteryLevel, note: string) => void;
}

const LEVELS: { id: GradedMasteryLevel; label: string; hint: string; colorVar: string }[] = [
  { id: "weak", label: "Weak", hint: "Struggled or missed recall", colorVar: "var(--mastery-weak)" },
  { id: "shaky", label: "Shaky", hint: "Needed a pause or hint", colorVar: "var(--mastery-shaky)" },
  { id: "solid", label: "Solid", hint: "Fluent, confident retention", colorVar: "var(--mastery-solid)" },
];

export const VerseStatusSheet: React.FC<VerseStatusSheetProps> = ({
  verseSlot,
  record,
  defaultAyatVisibility,
  arabicScriptMode = "uthmani",
  prevVerseKey,
  nextVerseKey,
  onNavigateVerse,
  onSaveStatus,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeKey = searchParams.get("verse");

  const [note, setNote] = useState(record?.note ?? "");
  const [isRevealed, setIsRevealed] = useState<boolean>(defaultAyatVisibility === "revealed");
  const [activeScript, setActiveScript] = useState<ArabicScriptMode>(arabicScriptMode);
  const [arabicText, setArabicText] = useState<string | null>(null);
  const [arabicLoading, setArabicLoading] = useState<boolean>(false);
  const [arabicError, setArabicError] = useState<string | null>(null);

  useEffect(() => {
    setNote(record?.note ?? "");
  }, [activeKey, record?.note]);

  useEffect(() => {
    setActiveScript(arabicScriptMode);
  }, [arabicScriptMode]);

  useEffect(() => {
    setIsRevealed(defaultAyatVisibility === "revealed");
    setArabicError(null);
    setArabicLoading(false);
    setArabicText(
      activeKey ? getCachedArabicVerse(activeKey, arabicScriptMode) : null
    );
  }, [activeKey, defaultAyatVisibility, arabicScriptMode]);

  useEffect(() => {
    if (!verseSlot || !activeKey) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [verseSlot, activeKey]);

  const loadVerseArabic = useCallback(
    async (
      targetKey: string,
      script: ArabicScriptMode,
      signal?: AbortSignal,
      forceRefresh = false
    ) => {
      const cached = !forceRefresh ? getCachedArabicVerse(targetKey, script) : null;
      if (cached) {
        setArabicText(cached);
        setArabicError(null);
        setArabicLoading(false);
        return;
      }

      setArabicLoading(true);
      setArabicError(null);

      try {
        const text = await fetchArabicVerse(targetKey, {
          script,
          signal,
          forceRefresh,
        });
        if (!signal?.aborted) {
          setArabicText(text);
          setArabicError(null);
        }
      } catch (err) {
        if (signal?.aborted) return;
        setArabicText(null);
        setArabicError(
          err instanceof Error ? err.message : "Unable to load Arabic verse from quran.com."
        );
      } finally {
        if (!signal?.aborted) {
          setArabicLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!activeKey || !isRevealed) return;
    const controller = new AbortController();
    void loadVerseArabic(activeKey, activeScript, controller.signal, false);
    return () => controller.abort();
  }, [activeKey, isRevealed, activeScript, loadVerseArabic]);

  if (!verseSlot || !activeKey) return null;

  const currentStatus: MasteryLevel = record?.status ?? "unmemorized";
  const effectiveDefaultLevel: GradedMasteryLevel =
    currentStatus === "weak" || currentStatus === "shaky" || currentStatus === "solid"
      ? currentStatus
      : "weak";

  const closeSheet = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("verse");
        return next;
      },
      { replace: true }
    );
  };

  const handleStepVerse = (targetKey: string | null) => {
    if (!targetKey) return;
    onNavigateVerse(targetKey);
  };

  const handleSelectLevel = (level: MasteryLevel) => {
    onSaveStatus(verseSlot.verseKey, level, note);
    closeSheet();
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Verse ${verseSlot.verseKey} memorization status`}
      onClick={closeSheet}
    >
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            width: "36px",
            height: "4px",
            borderRadius: "999px",
            background: "var(--border-strong)",
            margin: "0 auto 12px",
          }}
        />

        <div className="row-between" style={{ marginBottom: "10px" }}>
          <button
            type="button"
            className="btn"
            style={{ minHeight: "38px", padding: "6px 10px" }}
            disabled={!prevVerseKey}
            onClick={() => handleStepVerse(prevVerseKey)}
            aria-label={prevVerseKey ? `Previous verse ${prevVerseKey}` : "No previous verse"}
          >
            <ChevronLeft size={18} />
          </button>

          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: "17px", fontWeight: 700 }}>
              Verse {verseSlot.verseKey}
            </div>
            <div style={{ fontSize: "12px" }} className="muted">
              Page {verseSlot.pageNumber} · Juz&apos; {verseSlot.juzNumber} · Status:{" "}
              <strong>{currentStatus === "unmemorized" ? "NON-MEMORISED (UNGRADED)" : currentStatus.toUpperCase()}</strong>
            </div>
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <button
              type="button"
              className="btn"
              style={{ minHeight: "38px", padding: "6px 10px" }}
              disabled={!nextVerseKey}
              onClick={() => handleStepVerse(nextVerseKey)}
              aria-label={nextVerseKey ? `Next verse ${nextVerseKey}` : "No next verse"}
            >
              <ChevronRight size={18} />
            </button>

            <button
              type="button"
              className="btn"
              style={{ minHeight: "38px", padding: "6px 10px" }}
              onClick={closeSheet}
              aria-label="Close verse sheet"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="arabic-verse-box" aria-live="polite">
          {!isRevealed ? (
            <div className="row-between" style={{ gap: "10px" }}>
              <span style={{ fontSize: "12px" }} className="muted">
                Ayat hidden for recall check
              </span>
              <button
                type="button"
                className="btn btn-primary"
                style={{ minHeight: "36px", padding: "6px 12px", fontSize: "12px" }}
                onClick={() => setIsRevealed(true)}
              >
                <Eye size={14} />
                <span>Reveal Ayat</span>
              </button>
            </div>
          ) : arabicLoading ? (
            <div style={{ fontSize: "13px", textAlign: "center" }} className="muted">
              Loading Arabic text ({activeScript}) from quran.com...
            </div>
          ) : arabicText ? (
            <div>
              <p
                className={`arabic-verse-text ${activeScript === "imlaei" ? "is-imlaei" : ""}`}
                lang="ar"
                dir="rtl"
              >
                {arabicText}
              </p>
              <div
                className="row-between"
                style={{ marginTop: "8px", gap: "8px", flexWrap: "wrap" }}
              >
                <button
                  type="button"
                  className="btn"
                  style={{ minHeight: "32px", padding: "4px 10px", fontSize: "11px" }}
                  onClick={() =>
                    setActiveScript((prev) => (prev === "uthmani" ? "imlaei" : "uthmani"))
                  }
                >
                  <span>{activeScript === "uthmani" ? "Try Simple (Imlaei)" : "Switch to Uthmani"}</span>
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{ minHeight: "32px", padding: "4px 10px", fontSize: "11px" }}
                  onClick={() => setIsRevealed(false)}
                >
                  <EyeOff size={13} />
                  <span>Hide Ayat</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="row-between" style={{ gap: "10px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "12px" }} className="muted">
                {arabicError ?? "Could not load Arabic verse."}
              </span>
              <div style={{ display: "inline-flex", gap: "6px" }}>
                {activeScript === "uthmani" && (
                  <button
                    type="button"
                    className="btn"
                    style={{ minHeight: "34px", padding: "4px 10px", fontSize: "12px" }}
                    onClick={() => setActiveScript("imlaei")}
                  >
                    <span>Imlaei Fallback</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  style={{ minHeight: "34px", padding: "4px 10px", fontSize: "12px" }}
                  onClick={() => void loadVerseArabic(activeKey, activeScript, undefined, true)}
                >
                  <RefreshCw size={13} />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", marginBottom: "12px" }}>
          {LEVELS.map((lvl) => {
            const selected = effectiveDefaultLevel === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                className="btn"
                style={{
                  flexDirection: "column",
                  alignItems: "flex-start",
                  textAlign: "left",
                  borderColor: selected ? lvl.colorVar : "var(--border-subtle)",
                  background: selected
                    ? `color-mix(in srgb, ${lvl.colorVar} 14%, var(--bg-surface))`
                    : "var(--bg-surface-alt)",
                }}
                onClick={() => handleSelectLevel(lvl.id)}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: lvl.colorVar }}>
                  <CheckCircle2 size={15} />
                  <span>{lvl.label}</span>
                </span>
                <span style={{ fontSize: "11px", fontWeight: 400 }} className="muted">
                  {lvl.hint}
                </span>
              </button>
            );
          })}
        </div>

        <label style={{ display: "block", marginBottom: "12px" }}>
          <span style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "6px" }}>
            Recall Note (Optional)
          </span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g., check transition into next verse..."
            style={{
              width: "100%",
              minHeight: "40px",
              borderRadius: "10px",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface-alt)",
              color: "var(--text-primary)",
              padding: "8px 12px",
              fontSize: "13px",
            }}
          />
        </label>

        <div className="row-between">
          <button
            type="button"
            className="btn"
            style={{ fontSize: "12px" }}
            onClick={() => handleSelectLevel("unmemorized")}
          >
            <RotateCcw size={14} />
            <span>Mark Unmemorized</span>
          </button>

          <div style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "4px" }} className="muted">
            <Sparkles size={13} />
            <span>Reviews: {record?.reviewCount ?? 0}</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

