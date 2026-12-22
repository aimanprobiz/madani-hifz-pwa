import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Settings } from "lucide-react";

const TABS: { path: string; label: string }[] = [
  { path: "/surahs", label: "Surahs" },
  { path: "/juz", label: "Juz'" },
  { path: "/dashboard", label: "Dashboard" },
];

export const TopNavHeader: React.FC = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const headerRef = useRef<HTMLElement | null>(null);
  const offsetRef = useRef(0);
  const headerHeightRef = useRef(108);
  const lastScrollTopRef = useRef(0);
  const suppressUntilRef = useRef(0);
  const [isFullyHidden, setIsFullyHidden] = useState(false);

  const activeVerse = searchParams.get("verse");
  const isDetailRoute =
    location.pathname.startsWith("/surah/") ||
    (location.pathname.startsWith("/juz") && Boolean(searchParams.get("juz"))) ||
    location.pathname.startsWith("/page/");

  const isTabActive = (path: string) => {
    if (path === "/surahs") {
      return location.pathname.startsWith("/surahs") || location.pathname.startsWith("/surah/");
    }
    if (path === "/dashboard") {
      return location.pathname.startsWith("/dashboard") || location.pathname.startsWith("/review");
    }
    return location.pathname.startsWith(path);
  };

  const isSettingsActive = location.pathname.startsWith("/settings");

  const applyOffset = (nextOffset: number) => {
    const el = headerRef.current;
    const h = headerHeightRef.current || 108;
    const clamped = Math.max(0, Math.min(h, nextOffset));
    offsetRef.current = clamped;

    if (el) {
      el.style.transform = `translate3d(-50%, -${clamped}px, 0)`;
      el.style.opacity = `${Math.max(0, 1 - clamped / h)}`;
      el.style.pointerEvents = clamped >= h - 2 ? "none" : "auto";
    }
    setIsFullyHidden(clamped >= h - 2);
  };

  useLayoutEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    if (!shell) return;

    if (isDetailRoute) {
      shell.style.setProperty("--top-nav-height", "0px");
      offsetRef.current = 0;
      setIsFullyHidden(false);
      return;
    }

    const el = headerRef.current;
    if (!el) return;

    const syncHeight = () => {
      const h = Math.round(el.getBoundingClientRect().height);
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
    applyOffset(0);
  }, [location.pathname, activeVerse, isDetailRoute]);

  useEffect(() => {
    if (isDetailRoute) return;
    const mainEl = document.querySelector<HTMLElement>(".app-main");
    if (!mainEl) return;

    lastScrollTopRef.current = Math.max(0, mainEl.scrollTop);

    const onScroll = () => {
      if (activeVerse) {
        applyOffset(0);
        return;
      }

      const current = Math.max(0, mainEl.scrollTop);
      if (performance.now() < suppressUntilRef.current) {
        lastScrollTopRef.current = current;
        return;
      }

      const delta = current - lastScrollTopRef.current;
      lastScrollTopRef.current = current;

      if (current <= 0) {
        applyOffset(0);
        return;
      }

      // 1:1 scrub directly with thumb movement
      applyOffset(offsetRef.current + delta);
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
      className={`top-nav-header ${isFullyHidden ? "is-hidden" : ""}`}
      aria-label="Primary navigation"
      aria-hidden={isFullyHidden || undefined}
    >
      <div className="top-nav-title-row">
        <span className="top-nav-brand">Al-Quran</span>
        <button
          type="button"
          className={`top-nav-gear ${isSettingsActive ? "active" : ""}`}
          onClick={() => navigate("/settings")}
          aria-label="Open Settings"
          aria-current={isSettingsActive ? "page" : undefined}
          tabIndex={isFullyHidden ? -1 : 0}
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
              tabIndex={isFullyHidden ? -1 : 0}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
