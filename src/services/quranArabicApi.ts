import type { ArabicScriptMode } from "../types/memorization";
import { readPersistentArabicVerse, writePersistentArabicVerse } from "./arabicVerseCache";

const cache = new Map<string, string>();
const inFlight = new Map<string, Promise<string>>();

interface QuranApiVerseResponse {
  verse?: {
    text_uthmani?: string;
    text_imlaei?: string;
    verse_key?: string;
  };
}

function cacheKey(script: ArabicScriptMode, verseKey: string): string {
  return `${script}:${verseKey.trim()}`;
}

export function getCachedArabicVerse(
  verseKey: string,
  script: ArabicScriptMode = "uthmani"
): string | null {
  const scopedKey = cacheKey(script, verseKey);
  const memHit = cache.get(scopedKey);
  if (memHit) return memHit;

  const persistedHit = readPersistentArabicVerse(verseKey, script);
  if (persistedHit) {
    cache.set(scopedKey, persistedHit);
    return persistedHit;
  }
  return null;
}

export async function fetchArabicVerse(
  verseKey: string,
  options?: {
    script?: ArabicScriptMode;
    signal?: AbortSignal;
    forceRefresh?: boolean;
  }
): Promise<string> {
  const key = verseKey.trim();
  const script: ArabicScriptMode = options?.script ?? "uthmani";
  if (!key) {
    throw new Error("Missing verse key.");
  }

  const scopedKey = cacheKey(script, key);

  if (!options?.forceRefresh) {
    const cached = getCachedArabicVerse(key, script);
    if (cached) {
      return cached;
    }
    const pending = inFlight.get(scopedKey);
    if (pending && !options?.signal) {
      return pending;
    }
  }

  const controller = new AbortController();
  const externalSignal = options?.signal;
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onAbort, { once: true });
    }
  }

  const requestPromise = (async () => {
    try {
      const field = script === "imlaei" ? "text_imlaei" : "text_uthmani";
      const url = `https://api.quran.com/api/v4/verses/by_key/${encodeURIComponent(
        key
      )}?fields=${field}`;
      const res = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Quran API request failed (${res.status}).`);
      }

      const data = (await res.json()) as QuranApiVerseResponse;
      const arabicText = (
        script === "imlaei" ? data.verse?.text_imlaei : data.verse?.text_uthmani
      )?.trim();

      if (!arabicText) {
        throw new Error(`Arabic ${script} text missing in API response.`);
      }

      cache.set(scopedKey, arabicText);
      writePersistentArabicVerse(key, script, arabicText);
      return arabicText;
    } finally {
      inFlight.delete(scopedKey);
      if (externalSignal) {
        externalSignal.removeEventListener("abort", onAbort);
      }
    }
  })();

  if (!externalSignal) {
    inFlight.set(scopedKey, requestPromise);
  }

  return requestPromise;
}