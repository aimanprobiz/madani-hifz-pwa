import { useEffect } from "react";

const STORAGE_KEY = "madani-hifz-last-page";

export function readLastPage(): number | null {
  try {
    const page = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(page) && page >= 1 && page <= 604 ? page : null;
  } catch {
    return null;
  }
}

export function writeLastPage(pageNumber: number | null): void {
  try {
    if (pageNumber) localStorage.setItem(STORAGE_KEY, String(pageNumber));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode or full storage: the shortcut just won't appear
  }
}

/** Remembers the Mushaf page being read or graded, for "Continue where you left off". */
export function useRecordLastPage(pageNumber: number | null | undefined): void {
  useEffect(() => {
    if (!pageNumber) return;
    writeLastPage(pageNumber);
  }, [pageNumber]);
}
