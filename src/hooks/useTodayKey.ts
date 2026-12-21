import { useEffect, useState } from "react";
import { toLocalDateKey } from "../domain/dailyLogRollup";

/**
 * Returns the local YYYY-MM-DD key for today and refreshes on tab focus / visibility
 * so late-night sessions crossing midnight automatically roll over to the new day.
 */
export function useTodayKey(): string {
  const [todayKey, setTodayKey] = useState<string>(() => toLocalDateKey());

  useEffect(() => {
    const sync = () => {
      const next = toLocalDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    };

    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return todayKey;
}
