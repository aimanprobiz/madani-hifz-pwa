import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getSectionReaderPath, type QuranSection } from "../domain/quranSection";

const STORAGE_KEY = "madani-hifz-reader-origin";
const READER_KEY = "madani-hifz-reader-page";

/**
 * Remembers where the Mushaf was opened from, so its Back button leads there, and the open
 * Mushaf page itself, so the surah and Juz' overviews opened from it can lead back.
 */
export function useRecordReaderOrigin(): void {
  const { pathname, search } = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(search);
    const isOverview = pathname.startsWith("/surah/") || (pathname === "/juz" && params.has("juz"));
    if (pathname === "/" || isOverview) return;
    const key = pathname.startsWith("/page/") ? READER_KEY : STORAGE_KEY;
    params.delete("verse");
    params.delete("log");
    const query = params.toString();
    try {
      sessionStorage.setItem(key, query ? `${pathname}?${query}` : pathname);
    } catch {
      // Storage blocked: Back falls back to the surah list
    }
  }, [pathname, search]);
}

/** The Mushaf page last open, if it belongs to this surah or Juz'. Otherwise its first page. */
export function readReaderPath(section: QuranSection): string {
  let path = "";
  try {
    path = sessionStorage.getItem(READER_KEY) ?? "";
  } catch {
    // Storage blocked: open the first page
  }
  const page = Number(/^\/page\/(\d+)/.exec(path)?.[1]);
  return section.isOnPage(page) ? path : getSectionReaderPath(section);
}

export function readReaderOrigin(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? "/surahs";
  } catch {
    return "/surahs";
  }
}
