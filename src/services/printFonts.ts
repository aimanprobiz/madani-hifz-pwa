import type { MushafLineRow } from "../types/mushafLayout";

/**
 * The 1441H Madinah Mushaf's own lettering: 47 fonts, each covering about 13 pages.
 *
 * The King Fahd Complex allows these fonts for showing the Quran, but not for copying
 * elsewhere, so they are loaded from their publisher and kept only on the person's device.
 * Each glyph only makes sense with the font version it was made for, so the page data and
 * the fonts are locked to the same version.
 */
export const PRINT_SOURCE =
  "https://cdn.jsdelivr.net/gh/MohamadHajjRabee/quran-qcf4@5130511027e769f0a8f4eeb7f00f46bde3788d60";

/**
 * The four words of 1:1 as the print writes them. The print's single long Bismillah glyph
 * isn't used because browsers draw it with smeared lines above a certain size.
 *
 * Print glyphs have no reading direction, so text with several in a row would run left to
 * right. Each word needs its own element.
 */
export const PRINT_BISMILLAH = {
  font: "QCF4_Hafs_01",
  words: ["\uF100", "\uF101", "\uF102", "\uF103"],
};

/** Verse 1:2 and its marker, shown as a sample in Settings. */
export const PRINT_SAMPLE = {
  font: "QCF4_Hafs_01",
  words: ["\uF105", "\uF106", "\uF107", "\uF108", "\uF109"],
};

/** Also named in public/sw.js, which must not clear it when the app updates. */
const FONT_CACHE = "madani-hifz-print-fonts";

const loading = new Map<string, Promise<void>>();
const loaded = new Set<string>();

async function openFontCache(): Promise<Cache | null> {
  try {
    // Missing on pages that aren't secure, such as a local network address
    return "caches" in window ? await caches.open(FONT_CACHE) : null;
  } catch {
    return null;
  }
}

async function readFont(name: string): Promise<ArrayBuffer> {
  const url = `${PRINT_SOURCE}/fonts-woff2/${name}_W.woff2`;
  const cache = await openFontCache();
  const saved = await cache?.match(url);
  if (saved) return saved.arrayBuffer();

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Mushaf font request failed (${res.status}).`);
  try {
    await cache?.put(url, res.clone());
  } catch {
    // Storage is full or blocked: the font still works until the app closes
  }
  return res.arrayBuffer();
}

function loadFont(name: string): Promise<void> {
  const pending = loading.get(name);
  if (pending) return pending;

  const request = (async () => {
    const face = await new FontFace(name, await readFont(name)).load();
    document.fonts.add(face);
    loaded.add(name);
  })();
  loading.set(name, request);
  request.catch(() => loading.delete(name));
  return request;
}

/** The fonts a page needs, or null when the page was saved without the print's glyphs. */
export function listPrintFonts(rows: MushafLineRow[]): string[] | null {
  const fonts = new Set<string>();
  for (const row of rows) {
    if (row.type === "surah-name") continue;
    if (row.type === "bismillah") {
      fonts.add(PRINT_BISMILLAH.font);
      continue;
    }
    for (const { glyph } of row.words) {
      if (!glyph) return null;
      fonts.add(glyph.font);
    }
  }
  return fonts.size > 0 ? [...fonts] : null;
}

export const arePrintFontsLoaded = (names: string[]) => names.every((name) => loaded.has(name));

export async function loadPrintFonts(names: string[]): Promise<void> {
  await Promise.all(names.map(loadFont));
}
