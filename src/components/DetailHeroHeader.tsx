import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, CalendarCheck, MoreVertical, RotateCcw } from "lucide-react";
import type { MasteryAggregate, MasteryLevel } from "../types/memorization";

interface DetailHeroHeaderProps {
  topLabel: string;
  title: string;
  subtitle: string;
  arabicLabel: string;
  agg: MasteryAggregate;
  quickLogMode: boolean;
  pageViewAriaLabel: string;
  onBack: () => void;
  onToggleQuickLog: () => void;
  onOpenPageView: () => void;
  onApplyBulkStatus: (status: MasteryLevel) => void;
}

export const DetailHeroHeader: React.FC<DetailHeroHeaderProps> = ({
  topLabel,
  title,
  subtitle,
  arabicLabel,
  agg,
  quickLogMode,
  pageViewAriaLabel,
  onBack,
  onToggleQuickLog,
  onOpenPageView,
  onApplyBulkStatus,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [menuOpen]);

  const total = Math.max(1, agg.totalVerses);
  const weakPct = (agg.weakCount / total) * 100;
  const shakyPct = (agg.shakyCount / total) * 100;
  const solidPct = (agg.solidCount / total) * 100;
  const hasProgress = agg.memorizedCount > 0;
  const ringPct = hasProgress ? Math.max(4, agg.completionPercent) : 0;
  const ringColor = hasProgress ? agg.colorHex : "var(--aq-ring-track, var(--border-strong))";

  const handleBulk = (status: MasteryLevel) => {
    onApplyBulkStatus(status);
    setMenuOpen(false);
  };

  return (
    <section className="detail-hero-card" aria-label={`${title} overview`}>
      <div className="detail-hero-topbar">
        <button
          type="button"
          className="detail-hero-icon-btn"
          onClick={onBack}
          aria-label="Go back"
        >
          <ArrowLeft size={20} strokeWidth={2.2} />
        </button>

        <span className="detail-hero-top-label">{topLabel}</span>

        <div className="detail-hero-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="detail-hero-icon-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Apply status to all verses"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <MoreVertical size={20} strokeWidth={2.2} />
          </button>

          {menuOpen && (
            <div className="detail-hero-menu" role="menu">
              <div className="detail-hero-menu-title">Apply to All</div>
              <button
                type="button"
                role="menuitem"
                className="detail-hero-menu-item"
                onClick={() => handleBulk("weak")}
              >
                <span className="detail-hero-dot is-weak" />
                <span>Red (Weak)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="detail-hero-menu-item"
                onClick={() => handleBulk("shaky")}
              >
                <span className="detail-hero-dot is-shaky" />
                <span>Orange (Shaky)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="detail-hero-menu-item"
                onClick={() => handleBulk("solid")}
              >
                <span className="detail-hero-dot is-solid" />
                <span>Green (Solid)</span>
              </button>
              <div className="detail-hero-menu-divider" />
              <button
                type="button"
                role="menuitem"
                className="detail-hero-menu-item is-muted"
                onClick={() => handleBulk("unmemorized")}
              >
                <RotateCcw size={13} />
                <span>Clear All</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="detail-hero-identity">
        <div
          className="detail-hero-ring"
          style={
            {
              "--hero-ring-pct": ringPct,
              "--hero-ring-color": ringColor,
            } as React.CSSProperties
          }
          aria-label={`${agg.completionPercent}% memorized`}
        >
          <span className="detail-hero-ring-value" style={{ color: ringColor }}>
            {agg.completionPercent}%
          </span>
        </div>

        <div className="detail-hero-title-group">
          <h1 className="detail-hero-title">{title}</h1>
          <div className="detail-hero-subtitle">{subtitle}</div>
        </div>

        <span className="detail-hero-arabic" lang="ar" dir="rtl">
          {arabicLabel}
        </span>
      </div>

      <div
        className="detail-hero-seg-track"
        role="img"
        aria-label={`${agg.weakCount} weak, ${agg.shakyCount} shaky, ${agg.solidCount} solid out of ${agg.totalVerses} verses`}
      >
        {weakPct > 0 && (
          <div className="detail-hero-seg is-weak" style={{ width: `${weakPct}%` }} />
        )}
        {shakyPct > 0 && (
          <div className="detail-hero-seg is-shaky" style={{ width: `${shakyPct}%` }} />
        )}
        {solidPct > 0 && (
          <div className="detail-hero-seg is-solid" style={{ width: `${solidPct}%` }} />
        )}
      </div>

      <div className="detail-hero-legend">
        <span className="detail-hero-legend-item">
          <span className="detail-hero-dot is-weak" />
          <strong>{agg.weakCount}</strong>
          <span className="detail-hero-legend-label">Weak</span>
        </span>
        <span className="detail-hero-legend-item">
          <span className="detail-hero-dot is-shaky" />
          <strong>{agg.shakyCount}</strong>
          <span className="detail-hero-legend-label">Shaky</span>
        </span>
        <span className="detail-hero-legend-item">
          <span className="detail-hero-dot is-solid" />
          <strong>{agg.solidCount}</strong>
          <span className="detail-hero-legend-label">Solid</span>
        </span>
      </div>

      <div className="detail-hero-actions">
        <button
          type="button"
          className={`detail-hero-pill-btn ${quickLogMode ? "is-active" : ""}`}
          aria-pressed={quickLogMode}
          onClick={onToggleQuickLog}
        >
          <CalendarCheck size={17} strokeWidth={2} />
          <span>{quickLogMode ? "Quick Log" : "Log Today"}</span>
        </button>

        <button
          type="button"
          className="detail-hero-pill-btn"
          onClick={onOpenPageView}
          aria-label={pageViewAriaLabel}
        >
          <BookOpen size={17} strokeWidth={2} />
          <span>Page View</span>
        </button>
      </div>
    </section>
  );
};
