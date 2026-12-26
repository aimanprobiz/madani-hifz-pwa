import type { MadaniDataset, PageVerseSlot } from "../types/quran";

/** Marks a history step created by opening a verse, so closing it can undo that step. */
export const VERSE_SHEET_STATE = { verseSheet: true };

export function findVerseSlotAcrossDataset(
  dataset: MadaniDataset,
  verseKey: string | null | undefined
): PageVerseSlot | null {
  if (!verseKey) return null;
  for (const page of dataset.pages) {
    const found = page.verses.find((v) => v.verseKey === verseKey);
    if (found) return found;
  }
  return null;
}

/** Next verse within a list (a surah, juz, page or review queue), or null at its end. */
export function getNextKeyInList(keys: string[], currentKey: string | null): string | null {
  const idx = currentKey ? keys.indexOf(currentKey) : -1;
  return idx === -1 ? null : (keys[idx + 1] ?? null);
}

export function getAdjacentVerseKey(
  dataset: MadaniDataset,
  currentVerseKey: string,
  delta: -1 | 1
): string | null {
  const orderedKeys: string[] = [];
  for (const page of dataset.pages) {
    for (const slot of page.verses) {
      if (orderedKeys[orderedKeys.length - 1] !== slot.verseKey) {
        orderedKeys.push(slot.verseKey);
      }
    }
  }

  const idx = orderedKeys.indexOf(currentVerseKey);
  if (idx === -1) return null;

  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= orderedKeys.length) {
    return null;
  }

  return orderedKeys[targetIdx];
}
