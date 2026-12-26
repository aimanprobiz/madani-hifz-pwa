import type { PersistedAppState } from "./storageDb";
import { toLocalDateKey } from "../domain/dailyLogRollup";

const LAST_BACKUP_KEY = "madani-hifz-last-backup";

export function readLastBackup(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

/** Returns false when the person closes the share menu without saving. */
async function saveFile(file: File): Promise<boolean> {
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
      // Sharing is blocked here, so download instead
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

/** Saves everything to a file. Returns its name, or null when the person cancelled. */
export async function saveBackup(state: PersistedAppState): Promise<string | null> {
  const today = toLocalDateKey();
  const file = new File([JSON.stringify(state, null, 2)], `hifz-backup-${today}.json`, {
    type: "application/json",
  });
  if (!(await saveFile(file))) return null;
  try {
    localStorage.setItem(LAST_BACKUP_KEY, today);
  } catch {
    // The date is only a reminder
  }
  return file.name;
}
