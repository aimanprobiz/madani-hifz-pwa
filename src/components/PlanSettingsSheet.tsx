import React, { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { PlanSettings } from "../types/plan";
import { MAX_READING_PAGES, MAX_REVISION_PAGES } from "../domain/dailyPlan";
import { AmountField } from "./AmountField";

interface PlanSettingsSheetProps {
  settings: PlanSettings;
  onSave: (settings: PlanSettings) => void;
  onClose: () => void;
}

const REVISION_SHORTCUTS = [
  { value: 0, label: "Off" },
  { value: 2, label: "2" },
  { value: 5, label: "5" },
  { value: 10, label: "10" },
  { value: 20, label: "20" },
];

const READING_SHORTCUTS = [
  { value: 0, label: "Off" },
  { value: 10, label: "½ Juz'" },
  { value: 20, label: "1 Juz'" },
  { value: 40, label: "2 Juz'" },
];

export const PlanSettingsSheet: React.FC<PlanSettingsSheetProps> = ({
  settings,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState(settings);
  const change = (next: Partial<PlanSettings>) => setDraft((prev) => ({ ...prev, ...next }));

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
            <div className="reader-menu-summary muted">Tap a number to type your own.</div>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close" autoFocus>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <AmountField
          label="Revision"
          unit="pages a day"
          value={draft.revisionPages}
          max={MAX_REVISION_PAGES}
          shortcuts={REVISION_SHORTCUTS}
          onChange={(revisionPages) => change({ revisionPages })}
        />
        <AmountField
          label="Reading"
          unit="pages a day"
          value={draft.readingPages}
          max={MAX_READING_PAGES}
          shortcuts={READING_SHORTCUTS}
          onChange={(readingPages) => change({ readingPages })}
        />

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
