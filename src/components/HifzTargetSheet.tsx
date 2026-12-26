import React, { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { HifzTarget } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import {
  addDays,
  DEFAULT_CHECK_DAYS,
  getRemainingVerses,
  MAX_CHECK_DAYS,
  setHifzTarget,
  suggestNextRange,
} from "../domain/hifzTarget";
import { countLines } from "../domain/dailyPlan";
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
    target !== null && getRemainingVerses(target, progressByVerse, newVerses).length === 0;
  const [initial] = useState(() =>
    target && !isReached ? target : suggestNextRange(dataset, target, progressByVerse, newVerses)
  );
  const [surahNumber, setSurahNumber] = useState(initial.surahNumber);
  // Kept as text so a number box can be empty while someone is typing
  const [from, setFrom] = useState(String(initial.fromVerse));
  const [to, setTo] = useState(String(initial.toVerse));
  const [checkAfterDays, setCheckAfterDays] = useState(target?.checkAfterDays ?? DEFAULT_CHECK_DAYS);

  const { verseCount } = dataset.surahs[surahNumber - 1];
  const range = { surahNumber, fromVerse: Number(from), toVerse: Number(to) };
  const isValid =
    range.fromVerse >= 1 && range.toVerse >= range.fromVerse && range.toVerse <= verseCount;
  const total = isValid ? range.toVerse - range.fromVerse + 1 : 0;
  const remaining = isValid ? getRemainingVerses(range, progressByVerse, newVerses) : [];

  const start = range.fromVerse >= 1 && range.fromVerse <= verseCount ? range.fromVerse : 1;
  const startPage = dataset.pages[dataset.verseToPage[`${surahNumber}:${start}`] - 1];
  const endOfPage = Math.max(
    ...startPage.verses.filter((v) => v.surahNumber === surahNumber).map((v) => v.verseNumber)
  );
  const choices = [
    { label: "5 verses", from: start, to: Math.min(verseCount, start + 4) },
    { label: "To page end", from: start, to: endOfPage },
    { label: "Whole surah", from: 1, to: verseCount },
  ];

  const describeRemaining = () => {
    if (!isValid) return `Choose verses between 1 and ${verseCount}.`;
    if (remaining.length === 0) return "You've already memorised these verses.";
    const lines = countLines(dataset, remaining);
    const known = total - remaining.length;
    return `${remaining.length} ${remaining.length === 1 ? "verse" : "verses"} to memorise, about ${lines} ${
      lines === 1 ? "line" : "lines"
    }${known > 0 ? `. You know the other ${known}.` : ""}`;
  };

  const next =
    isValid && remaining.length > 0
      ? setHifzTarget(range, checkAfterDays, todayKey, isReached ? null : target)
      : null;
  const checkDay = parseDateKey(
    next?.checkOn ?? addDays(todayKey, checkAfterDays)
  ).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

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
          <select
            className="log-select hifz-surah"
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
          <div className="log-range">
            {(
              [
                ["From verse", from, setFrom],
                ["To verse", to, setTo],
              ] as const
            ).map(([label, value, onChange]) => (
              <label key={label}>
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
            ))}
          </div>
          <div className="log-choices hifz-choices" role="group" aria-label="Common lengths">
            {choices.map((choice) => {
              const isOn = range.fromVerse === choice.from && range.toVerse === choice.to;
              return (
                <button
                  key={choice.label}
                  type="button"
                  className={`btn ${isOn ? "is-on" : ""}`}
                  aria-pressed={isOn}
                  onClick={() => {
                    setFrom(String(choice.from));
                    setTo(String(choice.to));
                  }}
                >
                  {choice.label}
                </button>
              );
            })}
          </div>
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
