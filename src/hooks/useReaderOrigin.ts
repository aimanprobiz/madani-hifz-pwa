import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const STORAGE_KEY = "madani-hifz-reader-origin";

/** Remembers the last screen outside the Mushaf reader, so its Back button always leads there. */
export function useRecordReaderOrigin(): void {
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (pathname === "/" || pathname.startsWith("/page/")) return;
    const params = new URLSearchParams(search);
    params.delete("verse");
    const query = params.toString();
    try {
      sessionStorage.setItem(STORAGE_KEY, query ? `${pathname}?${query}` : pathname);
    } catch {
      // Storage blocked: Back falls back to the surah list
    }
  }, [pathname, search]);
}

export function readReaderOrigin(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? "/surahs";
  } catch {
    return "/surahs";
  }
}
