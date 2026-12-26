import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { MousePointerClick, X } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import {
  getVersesOfKind,
  resolveSelection,
  type DailyLogs,
  type LogScope,
} from "../domain/practiceLog";
import { parseDateKey, toLocalDateKey } from "../domain/dailyLogRollup";
import { usePracticeLog, type LogPreset } from "../hooks/usePracticeLog";
import { LogKindPicker } from "./LogKindPicker";

interface LogSheetProps {
  dataset: MadaniDataset;
  dailyLogsByDate: DailyLogs;
  todayKey: string;
  preset: LogPreset;
  onClose: () => void;
  onLog: (verseKeys: string[], dateKey: string, label: string) => void;
  onRemove: (verseKeys: string[], dateKey: string, label: string) => void;
}

const SCOPES: { id: LogScope; label: string }[] = [
  { id: "verses", label: "Verses" },
  { id: "page", label: "Pages" },
  { id: "surah", label: "Surah" },
  { id: "juz", label: "Juz'" },
];

export const LogSheet: React.FC<LogSheetProps> = ({
  dataset,
  dailyLogsByDate,
  todayKey,
  preset,
  onClose,
  onLog,
  onRemove,
}) => {
  const { kind } = usePracticeLog();
  const [scope, setScope] = useState<LogScope>(preset.scope ?? "surah");
  const [surahNumber, setSurahNumber] = useState(
    () =>
      preset.surahNumber ??
      dataset.pages[(preset.pageNumber ?? 1) - 1]?.verses[0]?.surahNumber ??
      1
  );
  const surah = dataset.surahs.find((s) => s.number === surahNumber) ?? dataset.surahs[0];
  // Kept as text so a number box can be empty while someone is typing
  const [verses, setVerses] = useState({
    from: String(preset.fromVerse ?? 1),
    to: String(preset.toVerse ?? surah.verseCount),
  });
  const [pages, setPages] = useState(() => {
    const page = String(preset.pageNumber ?? surah.startPage);
    return { from: page, to: page };
  });
  const [juzNumber, setJuzNumber] = useState(preset.juzNumber ?? surah.juzNumbers[0] ?? 1);
  const [dateKey, setDateKey] = useState(preset.dateKey ?? todayKey);

  const yesterday = parseDateKey(todayKey);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  const selection = useMemo(
    () =>
      resolveSelection(dataset, {
        scope,
        surahNumber,
        fromVerse: Number(verses.from),
        toVerse: Number(verses.to),
        fromPage: Number(pages.from),
        toPage: Number(pages.to),
        juzNumber,
      }),
    [dataset, scope, surahNumber, verses, pages, juzNumber]
  );
  const alreadyLogged = useMemo(() => {
    const logged = getVersesOfKind(dailyLogsByDate[dateKey], kind);
    return selection?.verseKeys.filter((key) => logged.has(key)) ?? [];
  }, [dailyLogsByDate, dateKey, kind, selection]);
  const total = selection?.verseKeys.length ?? 0;
  const isFullyLogged = total > 0 && alreadyLogged.length === total;

  const chooseSurah = (next: number) => {
    setSurahNumber(next);
    const count = dataset.surahs.find((s) => s.number === next)?.verseCount ?? 1;
    setVerses({ from: "1", to: String(count) });
  };

  const rangeInputs = (
    name: string,
    range: { from: string; to: string },
    max: number,
    onChange: (next: { from: string; to: string }) => void
  ) => (
    <div className="log-range">
      {(["from", "to"] as const).map((side) => (
        <label key={side}>
          <span>{side === "from" ? `From ${name}` : `To ${name}`}</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            value={range[side]}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange({ ...range, [side]: e.target.value })}
          />
        </label>
      ))}
    </div>
  );

  return createPortal(
    <div
      className="sheet-backdrop reader-menu-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Log what you recited"
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="sheet-panel reader-menu-panel" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <div className="reader-menu-heading">Log what you recited</div>
            <div className="reader-menu-summary muted">Memorised or not. Grades don&apos;t change.</div>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close log" autoFocus>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <section>
          <h2 className="reader-menu-label">What did you do?</h2>
          <LogKindPicker />
        </section>

        <section>
          <h2 className="reader-menu-label">What did you recite?</h2>
          <div className="log-choices" role="group" aria-label="What did you recite?">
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

          {(scope === "verses" || scope === "surah") && (
            <select
              className="log-select"
              aria-label="Surah"
              value={surahNumber}
              onChange={(e) => chooseSurah(Number(e.target.value))}
            >
              {dataset.surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.nameTransliterated}
                </option>
              ))}
            </select>
          )}
          {scope === "verses" && rangeInputs("verse", verses, surah.verseCount, setVerses)}
          {scope === "page" && rangeInputs("page", pages, 604, setPages)}
          {scope === "juz" && (
            <select
              className="log-select"
              aria-label="Juz'"
              value={juzNumber}
              onChange={(e) => setJuzNumber(Number(e.target.value))}
            >
              {dataset.juzList.map((j) => (
                <option key={j.juzNumber} value={j.juzNumber}>
                  Juz&apos; {j.juzNumber}
                </option>
              ))}
            </select>
          )}
          {preset.onPickVerses && (
            <button
              type="button"
              className="reader-menu-clear"
              onClick={() => {
                onClose();
                preset.onPickVerses?.();
              }}
            >
              <MousePointerClick size={15} aria-hidden="true" />
              <span>Or tap verses one by one</span>
            </button>
          )}
        </section>

        <section>
          <h2 className="reader-menu-label">When?</h2>
          <div className="log-choices">
            {[
              { key: todayKey, label: "Today" },
              { key: yesterdayKey, label: "Yesterday" },
            ].map(({ key, label }) => (
              <button
                key={key}
                type="button"
                className={`btn ${dateKey === key ? "is-on" : ""}`}
                aria-pressed={dateKey === key}
                onClick={() => setDateKey(key)}
              >
                {label}
              </button>
            ))}
            <input
              type="date"
              className="log-date"
              aria-label="Another day"
              max={todayKey}
              value={dateKey}
              onChange={(e) => {
                const next = e.target.value;
                if (next && next <= todayKey) setDateKey(next);
              }}
            />
          </div>
        </section>

        <div className="log-actions">
          {!selection && (
            <p role="alert">
              {scope === "page"
                ? "Choose pages from 1 to 604, lowest first."
                : `Choose verses from 1 to ${surah.verseCount}, lowest first.`}
            </p>
          )}
          {selection && alreadyLogged.length > 0 && (
            <p className="muted">
              {isFullyLogged ? "Already logged" : `${alreadyLogged.length} of ${total} already logged`}
              {" · "}
              <button
                type="button"
                className="log-remove"
                onClick={() => onRemove(alreadyLogged, dateKey, selection.label)}
              >
                Remove
              </button>
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={!selection || isFullyLogged}
            onClick={() => selection && onLog(selection.verseKeys, dateKey, selection.label)}
          >
            {selection
              ? `Log ${selection.label} (${total} ${total === 1 ? "verse" : "verses"})`
              : "Log"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
