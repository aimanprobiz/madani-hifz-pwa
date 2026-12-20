import { useEffect, useRef } from "react";

interface ScrollToTopOptions {
  containerSelector?: string;
  behavior?: ScrollBehavior;
}

export function useScrollToTopOnKey(
  triggerKey: string | number,
  options: ScrollToTopOptions = {}
) {
  const { containerSelector = ".app-main", behavior = "auto" } = options;
  const lastKeyRef = useRef<string | number | null>(null);

  useEffect(() => {
    if (lastKeyRef.current === triggerKey) return;
    lastKeyRef.current = triggerKey;

    const resetScroll = () => {
      const container = document.querySelector<HTMLElement>(containerSelector);
      if (container) {
        container.scrollTo({ top: 0, left: 0, behavior });
      }
      window.scrollTo({ top: 0, left: 0, behavior });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    resetScroll();
    const rafId = window.requestAnimationFrame(resetScroll);
    return () => window.cancelAnimationFrame(rafId);
  }, [triggerKey, containerSelector, behavior]);
}
