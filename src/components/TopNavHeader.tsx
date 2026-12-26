import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Settings } from "lucide-react";

const TABS: { path: string; label: string }[] = [
  { path: "/dashboard", label: "Today" },
  { path: "/surahs", label: "Quran" },
  { path: "/progress", label: "Progress" },
];

/** How far to scroll one way before the bar reacts, so small finger movements don't move it. */
const SCROLL_THRESHOLD_PX = 16;

export const TopNavHeader: React.FC = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const headerRef = useRef<HTMLElement | null>(null);
  const headerHeightRef = useRef(108);
  /** Where the current run of scrolling in one direction began. */
  const turnRef = useRef(0);
  const lastScrollTopRef = useRef(0);
  const suppressUntilRef = useRef(0);
  const [isHidden, setIsHidden] = useState(false);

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
        headerHeightRef.current = h;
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

  useEffect(() => {
    if (isDetailRoute) return;
    suppressUntilRef.current = performance.now() + 260;
    const mainEl = document.querySelector<HTMLElement>(".app-main");
    lastScrollTopRef.current = mainEl ? Math.max(0, mainEl.scrollTop) : 0;
    turnRef.current = lastScrollTopRef.current;
    setIsHidden(false);
  }, [location.pathname, activeVerse, isDetailRoute]);

  useEffect(() => {
    if (isDetailRoute) return;
    const mainEl = document.querySelector<HTMLElement>(".app-main");
    if (!mainEl) return;

    lastScrollTopRef.current = Math.max(0, mainEl.scrollTop);

    const onScroll = () => {
      // Ignores the bounce past either end, which would look like a change of direction
      const end = mainEl.scrollHeight - mainEl.clientHeight;
      const current = Math.max(0, Math.min(end, mainEl.scrollTop));
      const last = lastScrollTopRef.current;
      lastScrollTopRef.current = current;

      if (activeVerse || performance.now() < suppressUntilRef.current) {
        turnRef.current = current;
        return;
      }

      const headerHeight = headerHeightRef.current;
      if (current <= headerHeight / 2) {
        turnRef.current = current;
        setIsHidden(false);
        return;
      }

      const wasGoingDown = last > turnRef.current;
      const wasGoingUp = last < turnRef.current;
      if ((wasGoingDown && current < last) || (wasGoingUp && current > last)) {
        turnRef.current = last;
      }

      const moved = current - turnRef.current;
      // Above this point, hiding the bar would leave an empty gap at the top
      if (moved > SCROLL_THRESHOLD_PX && current > headerHeight) setIsHidden(true);
      else if (moved < -SCROLL_THRESHOLD_PX) setIsHidden(false);
    };

    mainEl.addEventListener("scroll", onScroll, { passive: true });
    return () => mainEl.removeEventListener("scroll", onScroll);
  }, [location.pathname, activeVerse, isDetailRoute]);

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
