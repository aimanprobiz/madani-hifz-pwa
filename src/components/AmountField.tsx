import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";

interface AmountFieldProps {
  label: string;
  /** Said after the number, such as "pages a day". */
  unit: string;
  value: number;
  max: number;
  shortcuts: { value: number; label: string }[];
  note?: string;
  onChange: (value: number) => void;
}

/** A number that can be typed, nudged with − and +, or picked from common choices. */
export const AmountField: React.FC<AmountFieldProps> = ({
  label,
  unit,
  value,
  max,
  shortcuts,
  note,
  onChange,
}) => {
  // Lets the box be empty while someone is typing
  const [draft, setDraft] = useState<string | null>(null);
  const change = (next: number) => {
    setDraft(null);
    onChange(Math.min(max, Math.max(0, next)));
  };

  return (
    <section className="amount-field" role="group" aria-label={label}>
      <div className="amount-row">
        <div>
          <h2>{label}</h2>
          <span className="muted">{unit}</span>
        </div>
        <button
          type="button"
          className="btn"
          aria-label={`Less: ${label}`}
          disabled={value <= 0}
          onClick={() => change(value - 1)}
        >
          <Minus size={17} aria-hidden="true" />
        </button>
        <input
          type="text"
          inputMode="numeric"
          enterKeyHint="done"
          autoComplete="off"
          aria-label={`${label}, ${unit}`}
          value={draft ?? value}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
            const next = Math.min(max, Number(digits));
            setDraft(digits === "" ? "" : String(next));
            onChange(next);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <button
          type="button"
          className="btn"
          aria-label={`More: ${label}`}
          disabled={value >= max}
          onClick={() => change(value + 1)}
        >
          <Plus size={17} aria-hidden="true" />
        </button>
      </div>
      <div className="log-choices" role="group" aria-label={`Common choices: ${label}`}>
        {shortcuts.map((shortcut) => (
          <button
            key={shortcut.value}
            type="button"
            className={`btn ${value === shortcut.value ? "is-on" : ""}`}
            aria-pressed={value === shortcut.value}
            onClick={() => change(shortcut.value)}
          >
            {shortcut.label}
          </button>
        ))}
      </div>
      {note && <p className="amount-note muted">{note}</p>}
    </section>
  );
};
