import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus, X } from "lucide-react";
import type { PlanSettings } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import { MAX_NEW_LINES, MAX_READING_PAGES, MAX_REVISION_PAGES } from "../domain/dailyPlan";

interface PlanSettingsSheetProps {
  dataset: MadaniDataset;
  settings: PlanSettings;
  onSave: (settings: PlanSettings) => void;
  onClose: () => void;
}

const DIRECTIONS: { id: PlanSettings["direction"]; label: string }[] = [
  { id: "forward", label: "Next (1 → 114)" },
  { id: "backward", label: "Previous (114 → 1)" },
];

const READING_SHORTCUTS = [
  { pages: 10, label: "½ Juz'" },
  { pages: 20, label: "1 Juz'" },
  { pages: 40, label: "2 Juz'" },
  { pages: 60, label: "3 Juz'" },
];

export const PlanSettingsSheet: React.FC<PlanSettingsSheetProps> = ({
  dataset,
  settings,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState(settings);
  const change = (next: Partial<PlanSettings>) => setDraft((prev) => ({ ...prev, ...next }));

  const stepper = (
    label: string,
    hint: string,
    value: number,
    max: number,
    onChange: (next: number) => void
  ) => (
    <section className="plan-stepper" role="group" aria-label={label}>
      <div>
        <h2 className="reader-menu-label">{label}</h2>
        <div className="muted">{hint}</div>
      </div>
      <button
        type="button"
        className="btn"
        aria-label={`Fewer: ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={17} aria-hidden="true" />
      </button>
      <output aria-live="polite">{value}</output>
      <button
        type="button"
        className="btn"
        aria-label={`More: ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={17} aria-hidden="true" />
      </button>
    </section>
  );

  return createPortal(
    <div
      className="sheet-backdrop reader-menu-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Daily amounts"
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      // Keeps swipes on the sheet from reaching the tabs behind it
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="sheet-panel reader-menu-panel" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <div className="reader-menu-heading">Daily amounts</div>
            <div className="reader-menu-summary muted">Set any of them to 0 to turn it off.</div>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close" autoFocus>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {stepper("New lines a day", "15 lines is a full page", draft.newLines, MAX_NEW_LINES, (n) =>
          change({ newLines: n })
        )}
        {stepper(
          "Revision pages a day",
          "20 pages is about a Juz'",
          draft.revisionPages,
          MAX_REVISION_PAGES,
          (n) => change({ revisionPages: n })
        )}
        <div className="plan-reading-target">
          {stepper(
            "Reading pages a day",
            "Or choose by Juz' (about 20 pages)",
            draft.readingPages,
            MAX_READING_PAGES,
            (n) => change({ readingPages: n })
          )}
          <div className="log-choices" role="group" aria-label="Reading by Juz'">
            {READING_SHORTCUTS.map(({ pages, label }) => (
              <button
                key={pages}
                type="button"
                className={`btn ${draft.readingPages === pages ? "is-on" : ""}`}
                aria-pressed={draft.readingPages === pages}
                onClick={() => change({ readingPages: pages })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <section>
          <h2 className="reader-menu-label">New hifz from</h2>
          <select
            className="log-select"
            aria-label="New hifz from"
            value={draft.surahNumber ?? ""}
            onChange={(e) => change({ surahNumber: Number(e.target.value) || null })}
          >
            <option value="">Carry on where I am</option>
            {dataset.surahs.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.nameTransliterated}
              </option>
            ))}
          </select>
        </section>

        <section>
          <h2 className="reader-menu-label">After finishing a surah, go to the</h2>
          <div className="log-choices">
            {DIRECTIONS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`btn ${draft.direction === id ? "is-on" : ""}`}
                aria-pressed={draft.direction === id}
                onClick={() => change({ direction: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <div className="log-actions">
          <button type="button" className="btn btn-primary" onClick={() => onSave(draft)}>
            Save
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
