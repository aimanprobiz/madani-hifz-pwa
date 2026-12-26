import React from "react";
import { LOG_KINDS } from "../domain/practiceLog";
import { usePracticeLog } from "../hooks/usePracticeLog";

export const LogKindPicker: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { kind, setKind } = usePracticeLog();
  return (
    <div
      className={`log-choices ${compact ? "is-compact" : ""}`}
      role="group"
      aria-label="What did you do?"
    >
      {LOG_KINDS.map(({ id, label, short }) => (
        <button
          key={id}
          type="button"
          className={`btn ${kind === id ? "is-on" : ""}`}
          aria-pressed={kind === id}
          aria-label={label}
          onClick={() => setKind(id)}
        >
          {short}
        </button>
      ))}
    </div>
  );
};
