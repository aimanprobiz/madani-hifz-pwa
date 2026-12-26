import { openDB, type DBSchema } from "idb";
import type { MushafPageLayoutPayload } from "../types/mushafLayout";
import { removeBrokenSajdahWords } from "../domain/mushafLineLayout";

const CACHE_DB_NAME = "madani-hifz-mushaf-cache-v1";
const CACHE_DB_VERSION = 1;
const STORE_NAME = "pages";

interface MushafCacheSchema extends DBSchema {
  pages: {
    key: string;
    value: MushafPageLayoutPayload;
  };
}

const memoryCache = new Map<string, MushafPageLayoutPayload>();

export function makeMushafCacheKey(pageNumber: number, mushafId = 1): string {
  return `page:${pageNumber}:mushaf:${mushafId}`;
}

async function getCacheDb() {
  if (typeof indexedDB === "undefined") return null;
  try {
    return await openDB<MushafCacheSchema>(CACHE_DB_NAME, CACHE_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  } catch {
    return null;
  }
}

export function readMemoryMushafPage(
  pageNumber: number,
  mushafId = 1
): MushafPageLayoutPayload | null {
  return memoryCache.get(makeMushafCacheKey(pageNumber, mushafId)) ?? null;
}

export async function readCachedMushafPage(
  pageNumber: number,
  mushafId = 1
): Promise<MushafPageLayoutPayload | null> {
  const key = makeMushafCacheKey(pageNumber, mushafId);
  const memHit = memoryCache.get(key);
  if (memHit) return memHit;

  const db = await getCacheDb();
  if (!db) return null;

  try {
    const saved = await db.get(STORE_NAME, key);
    if (saved) {
      // Pages saved by older versions can still hold the broken sign
      const cleaned = { ...saved, rows: removeBrokenSajdahWords(saved.rows) };
      memoryCache.set(key, cleaned);
      return cleaned;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeCachedMushafPage(
  payload: MushafPageLayoutPayload
): Promise<void> {
  const key = makeMushafCacheKey(payload.pageNumber, payload.mushafId);
  memoryCache.set(key, payload);

  const db = await getCacheDb();
  if (!db) return;

  try {
    await db.put(STORE_NAME, payload, key);
  } catch {
    // Keep memory cache if quota or private browsing blocks IndexedDB writes
  }
}
