import React, { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { HifzTarget } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import {
  addDays,
  DEFAULT_CHECK_DAYS,
  describeRange,
  getPageRange,
  getRemainingVerses,
  getSurahRange,
  getTargetScope,
  MAX_CHECK_DAYS,
  getRangeVerses,
  setHifzTarget,
  suggestNextRange,
  type HifzRange,
  type TargetScope,
} from "../domain/hifzTarget";
import { countLines, groupPassages } from "../domain/dailyPlan";
import { parseDateKey } from "../domain/dailyLogRollup";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { AmountField } from "./AmountField";

interface HifzTargetSheetProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  target: HifzTarget | null;
  todayKey: string;
  onSave: (target: HifzTarget | null) => void;
  onClose: () => void;
}

const SCOPES: { id: TargetScope; label: string }[] = [
  { id: "verses", label: "Verses" },
  { id: "page", label: "Page" },
  { id: "surah", label: "Surah" },
];

const CHECK_SHORTCUTS = [
  { value: 0, label: "Off" },
  { value: 3, label: "3" },
  { value: 7, label: "7" },
  { value: 14, label: "14" },
];

export const HifzTargetSheet: React.FC<HifzTargetSheetProps> = ({
  dataset,
  progressByVerse,
  target,
  todayKey,
  onSave,
  onClose,
}) => {
  const { newVerses } = usePracticeLog();
  const isReached =
    target !== null && getRemainingVerses(dataset, target, progressByVerse, newVerses).length === 0;
  const [initial] = useState(() =>
    target && !isReached ? target : suggestNextRange(dataset, target, progressByVerse, newVerses)
  );
  const [scope, setScope] = useState(() => getTargetScope(dataset, initial));
  const [surahNumber, setSurahNumber] = useState(initial.surahNumber);
  // Kept as text so a number box can be empty while someone is typing
  const [from, setFrom] = useState(String(initial.fromVerse));
  const [to, setTo] = useState(String(initial.toVerse));
  const [page, setPage] = useState(() =>
    String(
      initial.pageNumber ?? dataset.verseToPage[`${initial.surahNumber}:${initial.fromVerse}`]
    )
  );
  const [checkAfterDays, setCheckAfterDays] = useState(target?.checkAfterDays ?? DEFAULT_CHECK_DAYS);

  const { verseCount } = dataset.surahs[surahNumber - 1];
  const range = ((): HifzRange | null => {
    if (scope === "surah") return getSurahRange(dataset, surahNumber);
    if (scope === "page") {
      const pageNumber = Number(page);
      return pageNumber >= 1 && pageNumber <= 604 ? getPageRange(dataset, pageNumber) : null;
    }
    const fromVerse = Number(from);
    const toVerse = Number(to);
    return fromVerse >= 1 && toVerse >= fromVerse && toVerse <= verseCount
      ? { surahNumber, fromVerse, toVerse, pageNumber: null }
      : null;
  })();
  const verses = range ? getRangeVerses(dataset, range) : [];
  const remaining = range ? getRemainingVerses(dataset, range, progressByVerse, newVerses) : [];

  const describeRemaining = () => {
    if (!range) return `Choose ${scope === "page" ? "a page" : "verses"} from 1 to ${scope === "page" ? 604 : verseCount}.`;
    if (remaining.length === 0) return "You've already memorised this.";
    const lines = countLines(dataset, remaining);
    const known = verses.length - remaining.length;
    return `${remaining.length} ${remaining.length === 1 ? "verse" : "verses"} to memorise, about ${lines} ${
      lines === 1 ? "line" : "lines"
    }${known > 0 ? `. You know the other ${known}.` : ""}`;
  };
  const pageContents = groupPassages(dataset, verses)
    .map(({ surahNumber: number, firstVerse, lastVerse }) =>
      describeRange(dataset, { surahNumber: number, fromVerse: firstVerse, toVerse: lastVerse })
    )
    .join(", ");

  const next =
    range && remaining.length > 0
      ? setHifzTarget(range, checkAfterDays, todayKey, isReached ? null : target)
      : null;
  const checkDay = parseDateKey(
    next?.checkOn ?? addDays(todayKey, checkAfterDays)
  ).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

  const numberBox = (label: string, value: string, onChange: (next: string) => void) => (
    <label>
      <span>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        enterKeyHint="done"
        autoComplete="off"
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 3))}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    </label>
  );

  return createPortal(
    <div
      className="sheet-backdrop reader-menu-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="New hifz target"
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      // Keeps swipes on the sheet from reaching the tabs behind it
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="sheet-panel reader-menu-panel" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div className="reader-menu-heading">What do you want to memorise?</div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close" autoFocus>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <section>
          <div className="log-choices" role="group" aria-label="Choose by">
            {SCOPES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`btn ${scope === id ? "is-on" : ""}`}
                aria-pressed={scope === id}
                onClick={() => setScope(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {scope !== "page" && (
            <select
              className="log-select"
              aria-label="Surah"
              value={surahNumber}
              onChange={(e) => {
                const number = Number(e.target.value);
                setSurahNumber(number);
                setFrom("1");
                setTo(String(Math.min(5, dataset.surahs[number - 1].verseCount)));
              }}
            >
              {dataset.surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.nameTransliterated}
                </option>
              ))}
            </select>
          )}
          {scope === "verses" && (
            <div className="log-range">
              {numberBox("From verse", from, setFrom)}
              {numberBox("To verse", to, setTo)}
            </div>
          )}
          {scope === "page" && (
            <div className="log-range hifz-page">
              {numberBox("Mushaf page", page, setPage)}
              <span className="hifz-page-contents">{pageContents}</span>
            </div>
          )}
          <p className="amount-note muted" role="status">
            {describeRemaining()}
          </p>
        </section>

        <AmountField
          label="Check on me after"
          unit="days"
          value={checkAfterDays}
          max={MAX_CHECK_DAYS}
          shortcuts={CHECK_SHORTCUTS}
          note={
            checkAfterDays > 0
              ? `On ${checkDay}, the Today screen will ask if you've memorised it.`
              : "You won't be asked."
          }
          onChange={setCheckAfterDays}
        />

        <div className="log-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!next}
            onClick={() => next && onSave(next)}
          >
            {target && !isReached ? "Save target" : "Set target"}
          </button>
          {target && !isReached && (
            <button type="button" className="log-remove" onClick={() => onSave(null)}>
              Remove target
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
