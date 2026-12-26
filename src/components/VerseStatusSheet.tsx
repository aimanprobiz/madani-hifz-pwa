import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCcw,
  CalendarCheck,
  X,
} from "lucide-react";
import type {
  AyatVisibilityMode,
  GradedMasteryLevel,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { PageVerseSlot } from "../types/quran";
import { usePageSwipe } from "../hooks/usePageSwipe";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { VerseText } from "./VerseText";

interface VerseStatusSheetProps {
  verseSlot: PageVerseSlot | null;
  record: VerseProgressRecord | undefined;
  defaultAyatVisibility: AyatVisibilityMode;
  prevVerseKey: string | null;
  nextVerseKey: string | null;
  /** Verse to open after grading. When empty, grading closes the sheet. */
  advanceToVerseKey?: string | null;
  surahName?: string;
  /** Guided revision: shows the position (e.g. "2 of 12") and the opening words as a recall cue. */
  revisionPosition?: string;
  onNavigateVerse: (targetVerseKey: string) => void;
  onSaveStatus: (verseKey: string, status: MasteryLevel, note: string) => void;
}

// Ignore taps right after moving on, so a double-tap can't grade the next verse
const GRADE_TAP_GUARD_MS = 450;

const LEVELS: { id: GradedMasteryLevel; label: string; hint: string; colorVar: string }[] = [
  { id: "weak", label: "Weak", hint: "Struggled or missed recall", colorVar: "var(--mastery-weak)" },
  { id: "shaky", label: "Shaky", hint: "Needed a pause or hint", colorVar: "var(--mastery-shaky)" },
  { id: "solid", label: "Solid", hint: "Fluent, confident retention", colorVar: "var(--mastery-solid)" },
];

export const VerseStatusSheet: React.FC<VerseStatusSheetProps> = ({
  verseSlot,
  record,
  defaultAyatVisibility,
  prevVerseKey,
  nextVerseKey,
  advanceToVerseKey = null,
  surahName,
  revisionPosition,
  onNavigateVerse,
  onSaveStatus,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { kindLabel, loggedToday, newVerses, toggleVerse } = usePracticeLog();
  const { state: locationState } = useLocation();
  const isClosingRef = useRef(false);
  const activeKey = searchParams.get("verse");

  useEffect(() => {
    isClosingRef.current = false;
  }, [activeKey]);

  const [note, setNote] = useState(record?.note ?? "");
  const [isRevealed, setIsRevealed] = useState<boolean>(defaultAyatVisibility === "revealed");
  const [lastGraded, setLastGraded] = useState<{
    verseKey: string;
    label: string;
    colorVar: string;
    advancedTo: string;
  } | null>(null);
  const lastAdvanceAtRef = useRef(0);

  useEffect(() => {
    setNote(record?.note ?? "");
  }, [activeKey, record?.note]);

  // Before the screen is drawn, so the next verse never shows for a moment while it should be hidden
  useLayoutEffect(() => {
    setIsRevealed(defaultAyatVisibility === "revealed");
  }, [activeKey, defaultAyatVisibility]);

  const verseBoxRef = useRef<HTMLDivElement>(null);
  /** The side the next verse slides in from: 1 is right, -1 is left. */
  const enterFromRef = useRef<1 | -1 | null>(null);
  useLayoutEffect(() => {
    const side = enterFromRef.current;
    enterFromRef.current = null;
    if (!side || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    verseBoxRef.current?.animate(
      [
        { transform: `translateX(${side * 50}%)`, opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }, [activeKey]);

  const goToVerse = (targetKey: string | null) => {
    if (!targetKey) return;
    enterFromRef.current = targetKey === prevVerseKey ? -1 : 1;
    onNavigateVerse(targetKey);
  };
  // The same directions as the arrows at the top: the next verse is on the right
  const swipeHandlers = usePageSwipe({
    onDrag: (offsetPx) => {
      const box = verseBoxRef.current;
      if (!box) return;
      // Resists when there is no verse on that side
      const hasVerse = offsetPx !== null && (offsetPx < 0 ? nextVerseKey : prevVerseKey);
      box.style.transition = offsetPx === null ? "" : "none";
      box.style.transform =
        offsetPx === null ? "" : `translateX(${offsetPx * (hasVerse ? 1 : 0.2)}px)`;
    },
    onSwipeLeft: () => goToVerse(nextVerseKey),
    onSwipeRight: () => goToVerse(prevVerseKey),
  });

  useEffect(() => {
    if (!verseSlot || !activeKey) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [verseSlot, activeKey]);

  if (!verseSlot || !activeKey) return null;

  const currentStatus: MasteryLevel = record?.status ?? "unmemorized";

  const closeSheet = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setLastGraded(null);
    if ((locationState as { verseSheet?: boolean } | null)?.verseSheet) {
      navigate(-1);
      return;
    }
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("verse");
        return next;
      },
      { replace: true }
    );
  };

  const handleGrade = (level: (typeof LEVELS)[number]) => {
    if (Date.now() - lastAdvanceAtRef.current < GRADE_TAP_GUARD_MS) return;
    onSaveStatus(verseSlot.verseKey, level.id, note);
    if (!advanceToVerseKey) {
      closeSheet();
      return;
    }
    lastAdvanceAtRef.current = Date.now();
    setLastGraded({
      verseKey: verseSlot.verseKey,
      label: level.label,
      colorVar: level.colorVar,
      advancedTo: advanceToVerseKey,
    });
    goToVerse(advanceToVerseKey);
  };

  const handleMarkUnmemorized = () => {
    if (Date.now() - lastAdvanceAtRef.current < GRADE_TAP_GUARD_MS) return;
    onSaveStatus(verseSlot.verseKey, "unmemorized", note);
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
      <div
        className="sheet-panel verse-sheet"
        onClick={(e) => e.stopPropagation()}
        {...swipeHandlers}
        onTouchStart={(e) => {
          // Keeps swipes on the sheet from reaching the page behind it
          e.stopPropagation();
          swipeHandlers.onTouchStart(e);
        }}
      >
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
            onClick={() => goToVerse(prevVerseKey)}
            aria-label={prevVerseKey ? `Previous verse ${prevVerseKey}` : "No previous verse"}
          >
            <ChevronLeft size={18} />
          </button>

          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: "17px", fontWeight: 700 }}>
              {surahName ? `${surahName} ${verseSlot.verseKey}` : `Verse ${verseSlot.verseKey}`}
            </div>
            <div style={{ fontSize: "12px" }} className="muted">
              {revisionPosition ? (
                <>{revisionPosition} · Page {verseSlot.pageNumber} · </>
              ) : (
                <>Page {verseSlot.pageNumber} · Juz&apos; {verseSlot.juzNumber} · Status: </>
              )}
              <strong>{currentStatus === "unmemorized" ? (newVerses.has(activeKey) ? "New, not graded yet" : "Not graded") : LEVELS.find((l) => l.id === currentStatus)?.label}</strong>
            </div>
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <button
              type="button"
              className="btn"
              style={{ minHeight: "38px", padding: "6px 10px" }}
              disabled={!nextVerseKey}
              onClick={() => goToVerse(nextVerseKey)}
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

        <div ref={verseBoxRef} className="arabic-verse-box" aria-live="polite">
          {(isRevealed || revisionPosition) && (
            <VerseText
              key={activeKey}
              verseKey={activeKey}
              pageNumber={verseSlot.pageNumber}
              openingWords={isRevealed ? undefined : 4}
            />
          )}
          <div className="row-between" style={{ gap: "10px" }}>
            <span style={{ fontSize: "12px" }} className="muted">
              {!isRevealed &&
                (revisionPosition ? "Recite the rest, then check" : "Ayat hidden for recall check")}
            </span>
            <button
              type="button"
              className={`btn ${isRevealed ? "" : "btn-primary"}`}
              style={{ minHeight: "36px", padding: "6px 12px", fontSize: "12px" }}
              onClick={() => setIsRevealed((revealed) => !revealed)}
            >
              {isRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>{isRevealed ? "Hide Ayat" : "Reveal Ayat"}</span>
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", marginBottom: "12px" }}>
          {LEVELS.map((lvl) => {
            const selected = currentStatus === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                className="btn sheet-grade-btn"
                aria-pressed={selected}
                style={{
                  borderColor: selected ? lvl.colorVar : "var(--border-subtle)",
                  background: selected
                    ? `color-mix(in srgb, ${lvl.colorVar} 14%, var(--bg-surface))`
                    : "var(--bg-surface-alt)",
                }}
                onClick={() => handleGrade(lvl)}
              >
                <span className="sheet-grade-label" style={{ color: lvl.colorVar }}>
                  {selected && <CheckCircle2 size={16} aria-hidden="true" />}
                  <span>{lvl.label}</span>
                </span>
                <span className="sheet-grade-hint muted">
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
            onClick={handleMarkUnmemorized}
          >
            <RotateCcw size={14} />
            <span>Clear grade</span>
          </button>

          {lastGraded?.advancedTo === activeKey ? (
            <button
              type="button"
              className="btn sheet-last-graded"
              onClick={() => goToVerse(lastGraded.verseKey)}
              aria-label={`Verse ${lastGraded.verseKey} saved as ${lastGraded.label}. Go back to change it`}
            >
              <CheckCircle2 size={14} style={{ color: lastGraded.colorVar }} aria-hidden="true" />
              <span>
                {lastGraded.verseKey} {lastGraded.label} · <u>Change</u>
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              style={{ fontSize: "12px" }}
              aria-pressed={loggedToday.has(activeKey)}
              onClick={() => toggleVerse(activeKey)}
            >
              <CalendarCheck
                size={14}
                style={{ color: loggedToday.has(activeKey) ? "var(--accent-primary)" : undefined }}
                aria-hidden="true"
              />
              <span>
                {loggedToday.has(activeKey) ? `Logged: ${kindLabel}` : `Log as ${kindLabel}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

