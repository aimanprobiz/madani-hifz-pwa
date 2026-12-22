import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp } from "lucide-react";

interface BackToTopButtonProps {
  threshold?: number;
}

export const BackToTopButton: React.FC<BackToTopButtonProps> = ({ threshold = 240 }) => {
  const [visible, setVisible] = useState(false);
  const scrollTargetRef = useRef<HTMLElement | Window | null>(null);

  useEffect(() => {
    const handleScroll = (event: Event) => {
      const target = event.target;
      let scrollTop = 0;

      if (target === document || target === window) {
        scrollTargetRef.current = window;
        scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      } else if (target instanceof HTMLElement) {
        scrollTargetRef.current = target;
        scrollTop = target.scrollTop;
      }

      setVisible(scrollTop > threshold);
    };

    document.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", handleScroll, { capture: true });
    };
  }, [threshold]);

  if (!visible) return null;

  const handleClick = () => {
    const target = scrollTargetRef.current;
    if (target instanceof HTMLElement) {
      target.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return createPortal(
    <button
      type="button"
      className="back-to-top-btn"
      aria-label="Back to top"
      onClick={handleClick}
    >
      <ArrowUp size={20} strokeWidth={2.4} />
    </button>,
    document.body
  );
};
