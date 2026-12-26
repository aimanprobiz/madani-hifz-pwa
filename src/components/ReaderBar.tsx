import React, { useRef } from "react";
import { ArrowLeft, Menu } from "lucide-react";
import { useHideOnScroll } from "../hooks/useHideOnScroll";

interface ReaderBarProps {
  title: string;
  subtitle: string;
  /** Brings the bar back when it changes. */
  pageNumber: number;
  menuOpen: boolean;
  isSheetOpen: boolean;
  onBack: () => void;
  onOpenMenu: () => void;
}

/** Bar above the Mushaf page. Where the page scrolls, it leaves and returns like the tabs do. */
export const ReaderBar: React.FC<ReaderBarProps> = ({
  title,
  subtitle,
  pageNumber,
  menuOpen,
  isSheetOpen,
  onBack,
  onOpenMenu,
}) => {
  const barRef = useRef<HTMLElement | null>(null);
  const isHidden = useHideOnScroll({
    barRef,
    scroller: ".is-fullscreen-reader",
    resetKey: String(pageNumber),
    isPaused: menuOpen || isSheetOpen,
  });

  return (
    <header
      ref={barRef}
      className={`reader-bar ${isHidden ? "is-hidden" : ""}`}
      data-no-page-swipe="true"
    >
      <button type="button" className="reader-bar-btn" onClick={onBack} aria-label="Go back">
        <ArrowLeft size={22} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <button type="button" className="reader-bar-title" onClick={onOpenMenu}>
        <span className="reader-bar-name">{title}</span>
        <span className="reader-bar-sub">{subtitle}</span>
      </button>
      <button
        type="button"
        className="reader-bar-btn"
        onClick={onOpenMenu}
        aria-label="Open page menu"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
      >
        <Menu size={22} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </header>
  );
};
