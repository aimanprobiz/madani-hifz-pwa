import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/** How far to scroll one way before the bar reacts, so small finger movements don't move it. */
const SCROLL_THRESHOLD_PX = 16;
/** Opening something new can scroll by itself for a moment, which shouldn't hide the bar. */
const SETTLE_MS = 260;

interface HideOnScrollOptions {
  barRef: RefObject<HTMLElement | null>;
  /** The element that scrolls under the bar. */
  scroller: string;
  /** Brings the bar back whenever it changes. */
  resetKey: string;
  /** Leaves the bar as it is, for example while a sheet is open. */
  isPaused: boolean;
  isDisabled?: boolean;
}

/** Whether a top bar should be away: it leaves when scrolling down and returns when scrolling up. */
export function useHideOnScroll({
  barRef,
  scroller,
  resetKey,
  isPaused,
  isDisabled = false,
}: HideOnScrollOptions): boolean {
  const [isHidden, setIsHidden] = useState(false);
  const lastRef = useRef(0);
  /** Where the current run of scrolling in one direction began. */
  const turnRef = useRef(0);
  const settledAtRef = useRef(0);

  useEffect(() => {
    if (isDisabled) return;
    settledAtRef.current = performance.now() + SETTLE_MS;
    lastRef.current = Math.max(0, document.querySelector(scroller)?.scrollTop ?? 0);
    turnRef.current = lastRef.current;
    setIsHidden(false);
  }, [scroller, resetKey, isDisabled]);

  useEffect(() => {
    const el = isDisabled ? null : document.querySelector(scroller);
    if (!el) return;

    const onScroll = () => {
      // Ignores the bounce past either end, which would look like a change of direction
      const end = el.scrollHeight - el.clientHeight;
      const current = Math.max(0, Math.min(end, el.scrollTop));
      const last = lastRef.current;
      lastRef.current = current;

      if (isPaused || performance.now() < settledAtRef.current) {
        turnRef.current = current;
        return;
      }

      const barHeight = barRef.current?.offsetHeight ?? 0;
      if (current <= barHeight / 2) {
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
      if (moved > SCROLL_THRESHOLD_PX && current > barHeight) setIsHidden(true);
      else if (moved < -SCROLL_THRESHOLD_PX) setIsHidden(false);
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [barRef, scroller, resetKey, isPaused, isDisabled]);

  return isHidden;
}
