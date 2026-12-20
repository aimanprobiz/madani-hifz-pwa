import type { ArabicScriptMode } from "../types/memorization";

const STORAGE_PREFIX = "madani-hifz-arabic-v1:";

function makeKey(script: ArabicScriptMode, verseKey: string): string {
  return `${STORAGE_PREFIX}${script}:${verseKey.trim()}`;
}

export function readPersistentArabicVerse(
  verseKey: string,
  script: ArabicScriptMode
): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(makeKey(script, verseKey));
  } catch {
    return null;
  }
}

export function writePersistentArabicVerse(
  verseKey: string,
  script: ArabicScriptMode,
  text: string
): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(makeKey(script, verseKey), text);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}