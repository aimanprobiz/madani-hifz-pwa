import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Grid, RefreshCw } from "lucide-react";
import type { SurahInfo } from "../types/quran";
import type {
  ArabicScriptMode,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { MushafPageLayoutPayload, MushafWordToken } from "../types/mushafLayout";
import { fetchMushafPageLayout } from "../services/quranMushafApi";
import { readMemoryMushafPage } from "../services/mushafPageCache";
import { toArabicIndicDigits } from "../utils/arabicDigits";

interface MushafLinePageProps {
  pageNumber: number;
  juzNumbers: number[];
  surahs: SurahInfo[];
  progressByVerse: Record<string, VerseProgressRecord>;
  arabicScriptMode: ArabicScriptMode;
  loggedTodaySet?: Set<string>;
  immersive?: boolean;
  onSelectVerse: (verseKey: string) => void;
  onToggleQuickLog?: (verseKey: string) => void;
  onSwitchToBoxes: () => void;
}

const BISMILLAH_TEXT = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";
const ACTIVE_MUSHAF_ID = 1441;
const PROBE_FONT_PX = 20;
const MAX_FONT_PX = 40;
const MAX_DECORATED_FONT_PX = 30;
// Longest line may be at most 8% smaller than the rest of the page
const MAX_LINE_SQUEEZE = 0.92;

function pickWordText(word: MushafWordToken, script: ArabicScriptMode): string {
  const raw =
    script === "imlaei"
      ? word.textImlaei || word.textUthmani || word.textQpcHafs
      : word.textQpcHafs || word.textUthmani || word.textImlaei;
  const trimmed = raw.trim();
  // Drop stray Latin glyph leaks (e.g., "Q" next to Rub' al-Hizb marker)
  if (/^[A-Za-z]+$/.test(trimmed)) return "";
  return trimmed;
}

export const MushafLinePage: React.FC<MushafLinePageProps> = ({
  pageNumber,
  juzNumbers,
  surahs,
  progressByVerse,
  arabicScriptMode,
  loggedTodaySet,
  immersive = false,
  onSelectVerse,
  onToggleQuickLog,
  onSwitchToBoxes,
}) => {
  const quickLogEnabled = Boolean(onToggleQuickLog);
  const linesContainerRef = useRef<HTMLDivElement | null>(null);

  const surahMap = useMemo(
    () => new Map<number, SurahInfo>(surahs.map((s) => [s.number, s])),
    [surahs]
  );

  const [payload, setPayload] = useState<MushafPageLayoutPayload | null>(() =>
    readMemoryMushafPage(pageNumber, ACTIVE_MUSHAF_ID)
  );
  const [loading, setLoading] = useState<boolean>(
    () => !readMemoryMushafPage(pageNumber, ACTIVE_MUSHAF_ID)
  );
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (targetPage: number, signal?: AbortSignal, forceRefresh = false) => {
      const memHit = !forceRefresh
        ? readMemoryMushafPage(targetPage, ACTIVE_MUSHAF_ID)
        : null;
      if (memHit) {
        setPayload(memHit);
        setLoading(false);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const result = await fetchMushafPageLayout(targetPage, {
          mushafId: ACTIVE_MUSHAF_ID,
          signal,
          forceRefresh,
        });
        if (!signal?.aborted) {
          setPayload(result);
          setError(null);
        }
      } catch (err) {
        if (signal?.aborted) return;
        setPayload(null);
        setError(
          err instanceof Error
            ? err.message
            : "Could not load Mushaf page from quran.com."
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadPage(pageNumber, controller.signal, false);
    return () => controller.abort();
  }, [pageNumber, loadPage]);

  // Size the text to fill the page. The longest line sets the limit; it may be
  // squeezed slightly below the shared size so the other lines can be larger.
  useLayoutEffect(() => {
    const container = linesContainerRef.current;
    if (!container || !payload || loading) return;

    const fitLines = () => {
      const lines = Array.from(
        container.querySelectorAll<HTMLElement>(".mushaf-word-line")
      );
      const availableWidth = lines[0]?.clientWidth ?? 0;
      if (!availableWidth) return;

      // Everything in a line is sized in proportion to the font, so measuring
      // once at a known size gives the exact size at which each line fits.
      container.style.setProperty("--mushaf-font-size", `${PROBE_FONT_PX}px`);
      for (const line of lines) line.style.removeProperty("--mushaf-font-size");

      const fittingSizes = lines.map((line) => {
        const gap = parseFloat(getComputedStyle(line).columnGap) || 0;
        let naturalWidth = gap * Math.max(0, line.children.length - 1);
        for (const child of Array.from(line.children)) {
          naturalWidth += child.getBoundingClientRect().width;
        }
        return naturalWidth > 0
          ? (PROBE_FONT_PX * (availableWidth - 1)) / naturalWidth
          : MAX_FONT_PX;
      });

      const height = container.clientHeight;
      const heightCap =
        immersive && height > 0
          ? (height / Math.max(1, payload.rows.length)) * 0.56
          : MAX_FONT_PX;
      const pageSize = Math.min(
        Math.min(...fittingSizes) / MAX_LINE_SQUEEZE,
        heightCap,
        pageNumber <= 2 ? MAX_DECORATED_FONT_PX : MAX_FONT_PX
      );

      container.style.setProperty("--mushaf-font-size", `${pageSize.toFixed(2)}px`);
      lines.forEach((line, i) => {
        if (fittingSizes[i] < pageSize) {
          line.style.setProperty("--mushaf-font-size", `${fittingSizes[i].toFixed(2)}px`);
        }
      });
    };

    fitLines();
    if (document.fonts?.ready) {
      void document.fonts.ready.then(fitLines);
    }

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(fitLines);
      ro.observe(container);
      return () => ro.disconnect();
    }

    window.addEventListener("resize", fitLines);
    return () => window.removeEventListener("resize", fitLines);
  }, [payload, loading, arabicScriptMode, immersive, pageNumber]);

  const skeletonLines = pageNumber <= 2 ? 8 : 15;

  const handleTokenTap = (verseKey: string) => {
    if (onToggleQuickLog) {
      onToggleQuickLog(verseKey);
    } else {
      onSelectVerse(verseKey);
    }
  };

  return (
    <section
      className="mushaf-page-frame"
      aria-label={`Madani 15-line layout for Page ${pageNumber}`}
    >
      {!immersive && (
        <div className="mushaf-page-meta-bar">
          <span>Juz&apos; {juzNumbers.join(", ")}</span>
          <span>
            {quickLogEnabled
              ? "Quick Log: tap verse to log · tap number to grade"
              : "Tap any verse to grade or add note"}
          </span>
        </div>
      )}

      {loading ? (
        <div className="mushaf-skeleton-wrap" aria-busy="true" aria-label="Loading Mushaf page">
          {Array.from({ length: skeletonLines }, (_, i) => (
            <div key={i} className="mushaf-skeleton-line" />
          ))}
        </div>
      ) : error || !payload ? (
        <div className="mushaf-error-box">
          <p className="mushaf-error-text">
            {error ?? "Unable to display this Mushaf page right now."}
          </p>
          <div className="mushaf-error-actions">
            <button
              type="button"
              className="btn btn-primary"
              style={{ minHeight: "38px", fontSize: "12px" }}
              onClick={() => void loadPage(pageNumber, undefined, true)}
            >
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
            <button
              type="button"
              className="btn"
              style={{ minHeight: "38px", fontSize: "12px" }}
              onClick={onSwitchToBoxes}
            >
              <Grid size={14} />
              <span>Switch to Boxes</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          ref={linesContainerRef}
          className={`mushaf-lines-container ${pageNumber <= 2 ? "is-decorated-page" : ""} ${
            arabicScriptMode === "imlaei" ? "is-imlaei" : ""
          }`}
          dir="rtl"
          lang="ar"
        >
          {payload.rows.map((row) => {
            if (row.type === "surah-name") {
              const sInfo = surahMap.get(row.surahNumber);
              return (
                <div
                  key={`line-${row.lineNumber}-surah-${row.surahNumber}`}
                  className="mushaf-line-row mushaf-surah-banner"
                >
                  <span className="mushaf-surah-banner-ar">
                    {sInfo?.nameArabic ? `سورة ${sInfo.nameArabic}` : `سورة ${row.surahNumber}`}
                  </span>
                  {sInfo?.nameTransliterated && (
                    <span className="mushaf-surah-banner-en" dir="ltr" lang="en">
                      {sInfo.nameTransliterated}
                    </span>
                  )}
                </div>
              );
            }

            if (row.type === "bismillah") {
              return (
                <div
                  key={`line-${row.lineNumber}-bismillah-${row.surahNumber}`}
                  className="mushaf-line-row mushaf-bismillah"
                >
                  {BISMILLAH_TEXT}
                </div>
              );
            }

            return (
              <div key={`line-${row.lineNumber}`} className="mushaf-line-row mushaf-word-line">
                {row.words.map((word) => {
                  const status: MasteryLevel =
                    progressByVerse[word.verseKey]?.status ?? "unmemorized";
                  const isLogged = loggedTodaySet?.has(word.verseKey) ?? false;
                  const isEnd = word.charTypeName === "end";

                  if (isEnd) {
                    return (
                      <button
                        key={word.id}
                        type="button"
                        className={`mushaf-ayah-end ${
                          quickLogEnabled ? (isLogged ? "is-logged" : "is-unlogged") : ""
                        }`}
                        data-mastery-status={status}
                        onClick={() => onSelectVerse(word.verseKey)}
                        aria-label={`Grade verse ${word.verseKey}, status ${status}`}
                        title={`Grade ${word.verseKey}`}
                      >
                        {immersive ? toArabicIndicDigits(word.verseNumber) : word.verseNumber}
                      </button>
                    );
                  }

                  const text = pickWordText(word, arabicScriptMode);
                  if (!text) return null;

                  return (
                    <button
                      key={word.id}
                      type="button"
                      className={`mushaf-word-btn ${
                        quickLogEnabled ? (isLogged ? "is-logged" : "is-unlogged") : ""
                      }`}
                      data-mastery-status={status}
                      onClick={() => handleTokenTap(word.verseKey)}
                      aria-label={`Verse ${word.verseKey}${
                        quickLogEnabled ? (isLogged ? ", logged today" : ", not logged today") : ""
                      }, status ${status}`}
                    >
                      {text}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {!immersive && (
        <div className="mushaf-page-footer-num" aria-hidden="true">
          {pageNumber}
        </div>
      )}
    </section>
  );
};
