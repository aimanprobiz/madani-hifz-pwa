import React, { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { MAX_READING_PAGES, MAX_REVISION_PAGES } from "../domain/dailyPlan";
import { AmountField } from "./AmountField";

export type DailyAmount = "revision" | "reading";

interface AmountSheetProps {
  amount: DailyAmount;
  value: number;
  onSave: (value: number) => void;
  onClose: () => void;
}

const AMOUNTS = {
  revision: {
    title: "How much do you want to revise?",
    label: "Revision",
    max: MAX_REVISION_PAGES,
    shortcuts: [
      { value: 0, label: "Off" },
      { value: 2, label: "2" },
      { value: 5, label: "5" },
      { value: 10, label: "10" },
      { value: 20, label: "20" },
    ],
  },
  reading: {
    title: "How much do you want to read?",
    label: "Reading",
    max: MAX_READING_PAGES,
    shortcuts: [
      { value: 0, label: "Off" },
      { value: 10, label: "½ Juz'" },
      { value: 20, label: "1 Juz'" },
      { value: 40, label: "2 Juz'" },
    ],
  },
};

export const AmountSheet: React.FC<AmountSheetProps> = ({ amount, value, onSave, onClose }) => {
  const [draft, setDraft] = useState(value);
  const { title, label, max, shortcuts } = AMOUNTS[amount];

  return createPortal(
    <div
      className="sheet-backdrop reader-menu-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      // Keeps swipes on the sheet from reaching the tabs behind it
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="sheet-panel reader-menu-panel" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <div className="reader-menu-heading">{title}</div>
            <div className="reader-menu-summary muted">Tap the number to type your own.</div>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close" autoFocus>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <AmountField
          label={label}
          unit="pages a day"
          value={draft}
          max={max}
          shortcuts={shortcuts}
          onChange={setDraft}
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
