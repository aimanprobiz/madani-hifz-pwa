import React from "react";
import { ArrowLeft, Menu } from "lucide-react";

interface ReaderBarProps {
  title: string;
  subtitle: string;
  menuOpen: boolean;
  onBack: () => void;
  onOpenMenu: () => void;
}

/** Always-visible bar above the Mushaf page. */
export const ReaderBar: React.FC<ReaderBarProps> = ({
  title,
  subtitle,
  menuOpen,
  onBack,
  onOpenMenu,
}) => (
  <header className="reader-bar" data-no-page-swipe="true">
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
