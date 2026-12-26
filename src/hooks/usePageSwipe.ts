import { useCallback, useRef } from "react";

interface UsePageSwipeOptions {
  disabled?: boolean;
  edgeGuardPx?: number;
  minSwipePx?: number;
  /** Follows the finger sideways, then gets null when it lifts. */
  onDrag?: (offsetPx: number | null) => void;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
}

const AXIS_LOCK_PX = 12;

export function usePageSwipe({
  disabled = false,
  edgeGuardPx = 28,
  minSwipePx = 56,
  onDrag,
  onSwipeLeft,
  onSwipeRight,
}: UsePageSwipeOptions) {
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const axisRef = useRef<"none" | "x" | "y">("none");

  const reset = useCallback(() => {
    if (axisRef.current === "x") onDrag?.(null);
    startXRef.current = null;
    startYRef.current = null;
    axisRef.current = "none";
  }, [onDrag]);

  const onTouchStart = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      if (disabled || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [data-no-page-swipe='true']")) {
        return;
      }
      const touch = e.touches[0];
      // Leave left edge free for useSwipeBack navigation
      if (touch.clientX <= edgeGuardPx) {
        reset();
        return;
      }
      startXRef.current = touch.clientX;
      startYRef.current = touch.clientY;
      axisRef.current = "none";
    },
    [disabled, edgeGuardPx, reset]
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      if (disabled || startXRef.current === null || startYRef.current === null) return;
      const touch = e.touches[0];
      if (!touch) return;
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      if (axisRef.current === "none") {
        if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) return;
        axisRef.current = Math.abs(dx) > Math.abs(dy) * 1.15 ? "x" : "y";
      }
      if (axisRef.current === "x") onDrag?.(dx);
    },
    [disabled, onDrag]
  );

  const onTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      if (disabled || startXRef.current === null || startYRef.current === null) return;
      const wasHorizontal = axisRef.current === "x";
      const touch = e.changedTouches[0];
      const dx = touch ? touch.clientX - startXRef.current : 0;
      const dy = touch ? Math.abs(touch.clientY - startYRef.current) : 0;
      reset();

      if (!wasHorizontal || dy > Math.abs(dx) * 0.85) return;
      if (dx <= -minSwipePx) {
        onSwipeLeft();
      } else if (dx >= minSwipePx) {
        onSwipeRight();
      }
    },
    [disabled, minSwipePx, onSwipeLeft, onSwipeRight, reset]
  );

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel: reset,
  };
}
