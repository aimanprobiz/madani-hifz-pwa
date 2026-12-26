import React, { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Settings } from "lucide-react";
import { useHideOnScroll } from "../hooks/useHideOnScroll";

const TABS: { path: string; label: string }[] = [
  { path: "/dashboard", label: "Today" },
  { path: "/surahs", label: "Quran" },
  { path: "/progress", label: "Progress" },
];

export const TopNavHeader: React.FC = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const headerRef = useRef<HTMLElement | null>(null);

  const activeVerse = searchParams.get("verse");
  const isDetailRoute =
    location.pathname.startsWith("/surah/") ||
    (location.pathname.startsWith("/juz") && Boolean(searchParams.get("juz"))) ||
    location.pathname.startsWith("/page/");

  const isTabActive = (path: string) => {
    if (path === "/surahs") {
      return location.pathname.startsWith("/surah") || location.pathname.startsWith("/juz");
    }
    if (path === "/dashboard") {
      return location.pathname.startsWith("/dashboard") || location.pathname.startsWith("/review");
    }
    return location.pathname.startsWith(path);
  };

  const isSettingsActive = location.pathname.startsWith("/settings");

  useLayoutEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    if (!shell) return;

    if (isDetailRoute) {
      shell.style.setProperty("--top-nav-height", "0px");
      return;
    }

    const el = headerRef.current;
    if (!el) return;

    const syncHeight = () => {
      const h = el.offsetHeight;
      if (h > 0) {
        shell.style.setProperty("--top-nav-height", `${h}px`);
      }
    };

    syncHeight();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(syncHeight);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", syncHeight);
    return () => window.removeEventListener("resize", syncHeight);
  }, [location.pathname, isDetailRoute]);

  const isHidden = useHideOnScroll({
    barRef: headerRef,
    scroller: ".app-main",
    resetKey: `${location.pathname}?${activeVerse}`,
    isPaused: Boolean(activeVerse),
    isDisabled: isDetailRoute,
  });

  if (isDetailRoute) {
    return null;
  }

  return (
    <header
      ref={headerRef}
      className={`top-nav-header ${isHidden ? "is-hidden" : ""}`}
      aria-label="Primary navigation"
      aria-hidden={isHidden || undefined}
    >
      <div className="top-nav-title-row">
        <span className="top-nav-brand">Al-Quran</span>
        <button
          type="button"
          className={`top-nav-gear ${isSettingsActive ? "active" : ""}`}
          onClick={() => navigate("/settings")}
          aria-label="Open Settings"
          aria-current={isSettingsActive ? "page" : undefined}
          tabIndex={isHidden ? -1 : 0}
        >
          <Settings size={22} strokeWidth={1.9} />
        </button>
      </div>

      <div className="top-nav-tabs" role="tablist" aria-label="Sections">
        {TABS.map((tab) => {
          const active = isTabActive(tab.path);
          return (
            <button
              key={tab.path}
              type="button"
              role="tab"
              aria-selected={active}
              aria-current={active ? "page" : undefined}
              className={`top-nav-tab ${active ? "active" : ""}`}
              onClick={() => navigate(tab.path)}
              tabIndex={isHidden ? -1 : 0}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
