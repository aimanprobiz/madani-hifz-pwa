import React, { useCallback, useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useScrollToTopOnKey } from "../hooks/useScrollToTopOnKey";
import { useTabPagerSwipe } from "../hooks/useTabPagerSwipe";

export interface TabPagerItem {
  path: string;
  /** A second address that belongs to the same tab. */
  alsoAt?: string;
  render: (pathname: string) => React.ReactNode;
}

interface TabPagerTrackProps {
  tabs: TabPagerItem[];
}

export const TabPagerTrack: React.FC<TabPagerTrackProps> = ({ tabs }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const activeIndex = useMemo(() => {
    const idx = tabs.findIndex(
      (t) =>
        location.pathname.startsWith(t.path) ||
        (t.alsoAt !== undefined && location.pathname.startsWith(t.alsoAt))
    );
    return idx >= 0 ? idx : 0;
  }, [tabs, location.pathname]);

  useScrollToTopOnKey(activeIndex);

  // Disable tab swiping when a verse sheet or Juz drill-down is open
  const hasActiveOverlay =
    Boolean(searchParams.get("verse")) ||
    (location.pathname.startsWith("/juz") && Boolean(searchParams.get("juz")));

  const handleIndexChange = useCallback(
    (nextIndex: number) => {
      const target = tabs[nextIndex];
      if (!target) return;
      navigate(target.path);
    },
    [tabs, navigate]
  );

  const { viewportRef, trackRef, isDragging, handlers } = useTabPagerSwipe({
    activeIndex,
    count: tabs.length,
    disabled: hasActiveOverlay,
    onIndexChange: handleIndexChange,
  });

  return (
    <div
      ref={viewportRef}
      className="tab-pager-viewport"
      {...handlers}
    >
      <div
        ref={trackRef}
        className={`tab-pager-track is-animating ${isDragging ? "is-dragging" : ""}`}
      >
        {tabs.map((tab, idx) => {
          const isActive = idx === activeIndex;
          const isNeighborOrActive = Math.abs(idx - activeIndex) <= 1;
          return (
            <div
              key={tab.path}
              className={`tab-pager-panel ${isActive ? "is-active" : "is-inactive"}`}
              aria-hidden={!isActive || undefined}
            >
              {isNeighborOrActive ? (
                tab.render(location.pathname)
              ) : (
                <div className="tab-pager-placeholder" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
