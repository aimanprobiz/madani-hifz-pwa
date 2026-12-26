import { useRef } from "react";
import { useNavigate } from "react-router-dom";

export function useSwipeBack(enabled = true, onBack?: () => void) {
  const navigate = useNavigate();
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!enabled || e.touches.length !== 1) return;
    const touch = e.touches[0];
    if (touch.clientX <= 28) {
      startX.current = touch.clientX;
      startY.current = touch.clientY;
    } else {
      startX.current = null;
      startY.current = null;
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!enabled || startX.current === null || startY.current === null) return;
    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - startX.current;
    const deltaY = Math.abs(touch.clientY - startY.current);
    startX.current = null;
    startY.current = null;

    if (deltaX > 72 && deltaY < 60) {
      if (onBack) onBack();
      else navigate(-1);
    }
  };

  return { onTouchStart, onTouchEnd };
}
