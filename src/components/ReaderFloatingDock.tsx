import React, { useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";

interface ReaderFloatingDockProps {
  open: boolean;
  pageNumber: number;
  quickLogMode: boolean;
  onToggleQuickLog: () => void;
  onJumpPage: (targetPage: number) => void;
}

export const ReaderFloatingDock: React.FC<ReaderFloatingDockProps> = ({
  open,
  pageNumber,
  quickLogMode,
  onToggleQuickLog,
  onJumpPage,
}) => {
  const [draftPage, setDraftPage] = useState(pageNumber);
  const [isScrubbing, setIsScrubbing] = useState(false);

  useEffect(() => {
    if (!isScrubbing) {
      setDraftPage(pageNumber);
    }
  }, [pageNumber, isScrubbing]);

  const commitPage = (target: number) => {
    setIsScrubbing(false);
    const clamped = Math.min(604, Math.max(1, Math.round(target)));
    if (clamped !== pageNumber) {
      onJumpPage(clamped);
    }
  };

  return (
    <div
      className={`reader-hud-bottom ${open ? "is-open" : ""}`}
      data-no-page-swipe="true"
      aria-hidden={!open || undefined}
    >
      <div className="reader-hud-bottom-row">
        <button
          type="button"
          className={`reader-hud-log-pill ${quickLogMode ? "is-active" : ""}`}
          aria-pressed={quickLogMode}
          onClick={onToggleQuickLog}
          tabIndex={open ? 0 : -1}
        >
          <CalendarCheck size={15} strokeWidth={2.1} />
          <span>{quickLogMode ? "Quick Log On" : "Log Today"}</span>
        </button>

        <div className="reader-scrubber-wrap">
          <span className="reader-scrubber-edge" aria-hidden="true">
            1
          </span>
          <input
            type="range"
            min={1}
            max={604}
            value={draftPage}
            aria-label="Jump to Mushaf page"
            className="reader-scrubber-input"
            tabIndex={open ? 0 : -1}
            onPointerDown={() => setIsScrubbing(true)}
            onChange={(e) => setDraftPage(Number(e.target.value))}
            onPointerUp={() => commitPage(draftPage)}
            onTouchEnd={() => commitPage(draftPage)}
            onKeyUp={() => commitPage(draftPage)}
          />
          <span className="reader-scrubber-edge" aria-hidden="true">
            604
          </span>
        </div>
      </div>

      <div className="reader-hud-page-caption" aria-live="polite">
        · {isScrubbing ? draftPage : pageNumber} ·
      </div>
    </div>
  );
};
