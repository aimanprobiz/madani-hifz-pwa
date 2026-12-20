import { useCallback, useEffect, useRef, useState } from "react";

interface UseTabPagerSwipeOptions {
  activeIndex: number;
  count: number;
  disabled?: boolean;
  onIndexChange: (nextIndex: number) => void;
}

const AXIS_LOCK_PX = 10;
const SNAP_RATIO = 0.24;
const VELOCITY_SNAP_PX_PER_MS = 0.42;

export function useTabPagerSwipe({
  activeIndex,
  count,
  disabled = false,
  onIndexChange,
}: UseTabPagerSwipeOptions) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const axisRef = useRef<"none" | "x" | "y">("none");
  const activePointerIdRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingOffsetRef = useRef(0);

  const applyTransform = useCallback(
    (index: number, offsetPx: number, dragging: boolean) => {
      const track = trackRef.current;
      if (!track) return;
      track.classList.toggle("is-animating", !dragging);
      track.style.transform = `translate3d(calc(${-index * 100}% + ${offsetPx}px), 0, 0)`;
    },
    []
  );

  useEffect(() => {
    applyTransform(activeIndex, dragOffsetPx, isDragging);
  }, [activeIndex, dragOffsetPx, isDragging, applyTransform]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const scheduleOffset = useCallback((nextPx: number) => {
    pendingOffsetRef.current = nextPx;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      setDragOffsetPx(pendingOffsetRef.current);
    });
  }, []);

  const rubberBand = useCallback(
    (dx: number) => {
      const atStart = activeIndex === 0 && dx > 0;
      const atEnd = activeIndex === count - 1 && dx < 0;
      if (atStart || atEnd) {
        return dx * 0.28;
      }
      return dx;
    },
    [activeIndex, count]
  );

  const resetDrag = useCallback(() => {
    axisRef.current = "none";
    activePointerIdRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
  }, []);

  const onTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (disabled || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [data-no-tab-swipe='true']")) {
        return;
      }
      const touch = e.touches[0];
      startXRef.current = touch.clientX;
      startYRef.current = touch.clientY;
      lastXRef.current = touch.clientX;
      lastTimeRef.current = performance.now();
      velocityRef.current = 0;
      axisRef.current = "none";
      activePointerIdRef.current = touch.identifier;
    },
    [disabled]
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (disabled || activePointerIdRef.current === null) return;
      const touch = Array.from(e.touches).find(
        (t) => t.identifier === activePointerIdRef.current
      );
      if (!touch) return;

      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      if (axisRef.current === "none") {
        if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) {
          return;
        }
        if (Math.abs(dx) > Math.abs(dy)) {
          axisRef.current = "x";
          setIsDragging(true);
        } else {
          axisRef.current = "y";
          return;
        }
      }

      if (axisRef.current !== "x") return;

      const now = performance.now();
      const dt = Math.max(1, now - lastTimeRef.current);
      velocityRef.current = (touch.clientX - lastXRef.current) / dt;
      lastXRef.current = touch.clientX;
      lastTimeRef.current = now;

      scheduleOffset(rubberBand(dx));
    },
    [disabled, rubberBand, scheduleOffset]
  );

  const onTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (disabled || activePointerIdRef.current === null) return;
      const wasX = axisRef.current === "x";
      const dx = lastXRef.current - startXRef.current;
      const velocity = velocityRef.current;
      const width = viewportRef.current?.clientWidth || window.innerWidth || 360;

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      resetDrag();

      if (!wasX || e.touches.length > 0) return;

      const shouldAdvance =
        (dx < -width * SNAP_RATIO || velocity < -VELOCITY_SNAP_PX_PER_MS) &&
        activeIndex < count - 1;
      const shouldRetreat =
        (dx > width * SNAP_RATIO || velocity > VELOCITY_SNAP_PX_PER_MS) &&
        activeIndex > 0;

      if (shouldAdvance) {
        onIndexChange(activeIndex + 1);
      } else if (shouldRetreat) {
        onIndexChange(activeIndex - 1);
      }
    },
    [disabled, activeIndex, count, onIndexChange, resetDrag]
  );

  return {
    viewportRef,
    trackRef,
    isDragging,
    handlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: resetDrag,
    },
  };
}
