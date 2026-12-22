import React from "react";
import { CalendarCheck } from "lucide-react";

interface ReaderFloatingDockProps {
  pageNumber: number;
  quickLogMode: boolean;
  onToggleQuickLog: () => void;
}

export const ReaderFloatingDock: React.FC<ReaderFloatingDockProps> = ({
  pageNumber,
  quickLogMode,
  onToggleQuickLog,
}) => {
  return (
    <div className="reader-floating-dock" data-no-page-swipe="true">
      <button
        type="button"
        className={`reader-floating-pill ${quickLogMode ? "is-active" : ""}`}
        aria-pressed={quickLogMode}
        onClick={onToggleQuickLog}
      >
        <CalendarCheck size={15} strokeWidth={2.1} />
        <span>{quickLogMode ? "Quick Log On" : "Log Today"}</span>
      </button>
      <span className="reader-floating-page-num" aria-label={`Page ${pageNumber} of 604`}>
        · {pageNumber} ·
      </span>
    </div>
  );
};
