import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Grid, MoreVertical, RotateCcw } from "lucide-react";
import type { MasteryAggregate, MasteryLevel } from "../types/memorization";

interface ReaderTopBarProps {
  open: boolean;
  pageNumber: number;
  juzNumbers: number[];
  agg: MasteryAggregate;
  viewMode: "boxes" | "page";
  onBack: () => void;
  onChangeViewMode: (mode: "boxes" | "page") => void;
  onApplyBulkStatus: (status: MasteryLevel) => void;
}

export const ReaderTopBar: React.FC<ReaderTopBarProps> = ({
  open,
  pageNumber,
  juzNumbers,
  agg,
  viewMode,
  onBack,
  onChangeViewMode,
  onApplyBulkStatus,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open && menuOpen) {
      setMenuOpen(false);
    }
  }, [open, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [menuOpen]);

  const handleBulk = (status: MasteryLevel) => {
    onApplyBulkStatus(status);
    setMenuOpen(false);
  };

  const handleSwitchView = () => {
    onChangeViewMode(viewMode === "page" ? "boxes" : "page");
    setMenuOpen(false);
  };

  return (
    <header
      className={`reader-topbar is-hud-overlay ${open ? "is-open" : ""}`}
      data-no-page-swipe="true"
      aria-hidden={!open || undefined}
    >
      <div className="reader-topbar-row">
        <button
          type="button"
          className="reader-icon-btn"
          onClick={onBack}
          aria-label="Go back"
          tabIndex={open ? 0 : -1}
        >
          <ArrowLeft size={20} strokeWidth={2.2} />
        </button>

        <div className="reader-title-group">
          <span className="reader-title">Page {pageNumber}</span>
          <span className="reader-subtitle">
            Juz&apos; {juzNumbers.join(", ")} · {agg.completionPercent}%
          </span>
        </div>

        <div className="reader-right-actions">
          <div className="reader-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="reader-icon-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Page actions menu"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              tabIndex={open ? 0 : -1}
            >
              <MoreVertical size={19} strokeWidth={2.2} />
            </button>

            {menuOpen && (
              <div className="reader-menu" role="menu">
                <div className="reader-menu-title">Apply to All</div>
                <button
                  type="button"
                  role="menuitem"
                  className="reader-menu-item"
                  onClick={() => handleBulk("weak")}
                >
                  <span className="reader-dot is-weak" />
                  <span>Red (Weak)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="reader-menu-item"
                  onClick={() => handleBulk("shaky")}
                >
                  <span className="reader-dot is-shaky" />
                  <span>Orange (Shaky)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="reader-menu-item"
                  onClick={() => handleBulk("solid")}
                >
                  <span className="reader-dot is-solid" />
                  <span>Green (Solid)</span>
                </button>
                <div className="reader-menu-divider" />
                <button
                  type="button"
                  role="menuitem"
                  className="reader-menu-item is-muted"
                  onClick={() => handleBulk("unmemorized")}
                >
                  <RotateCcw size={13} />
                  <span>Clear All</span>
                </button>
                <div className="reader-menu-divider" />
                <button
                  type="button"
                  role="menuitem"
                  className="reader-menu-item is-muted"
                  onClick={handleSwitchView}
                >
                  {viewMode === "page" ? <Grid size={13} /> : <BookOpen size={13} />}
                  <span>{viewMode === "page" ? "Boxes View" : "Mushaf Page View"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        className="reader-progress-hairline"
        role="progressbar"
        aria-label={`Page ${pageNumber} mastery progress`}
        aria-valuenow={agg.completionPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="reader-progress-fill"
          style={{
            width: `${agg.completionPercent}%`,
            backgroundColor: agg.memorizedCount > 0 ? agg.colorHex : "transparent",
          }}
        />
      </div>
    </header>
  );
};
