import { usePracticeLog } from "../hooks/usePracticeLog";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Grid, RefreshCw } from "lucide-react";
import type { SurahInfo } from "../types/quran";
import type {
  MushafScript,
  VerseProgressRecord,
} from "../types/memorization";
import type { MushafPageLayoutPayload, MushafWordToken } from "../types/mushafLayout";
import { fetchMushafPageLayout } from "../services/quranMushafApi";
import {
  arePrintFontsLoaded,
  listPrintFonts,
  loadPrintFonts,
  PRINT_BISMILLAH,
} from "../services/printFonts";
import { readMemoryMushafPage } from "../services/mushafPageCache";
import { toArabicIndicDigits } from "../utils/arabicDigits";

interface MushafLinePageProps {
  pageNumber: number;
  juzNumbers: number[];
  surahs: SurahInfo[];
  progressByVerse: Record<string, VerseProgressRecord>;
  script: MushafScript;
  immersive?: boolean;
  onSelectVerse: (verseKey: string) => void;
  onToggleQuickLog?: (verseKey: string) => void;
  onOpenOverview: () => void;
}

const BISMILLAH_TEXT = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";
const ACTIVE_MUSHAF_ID = 1441;
// The print's glyphs already include most of the space around each word
const MIN_PRINT_WORD_GAP = 0.06;
// Lines the print leaves shorter than this share of the page are centred, not stretched
const SHORT_PRINT_LINE = 0.9;
const PROBE_FONT_PX = 20;
// Smallest space between words, as a share of the font size
const MIN_WORD_GAP = 0.12;
const MAX_FONT_PX = 40;
const MAX_DECORATED_FONT_PX = 30;
// A phone held sideways: the page fills the width and scrolls. Matches readerAmbientControls.css
const SCROLLING_PAGE_QUERY = "(orientation: landscape) and (max-height: 500px)";
const MAX_SCROLLING_FONT_PX = 64;
// Size every page aims for, as a share of the line width (about 24px on a phone)
const TARGET_FONT_RATIO = 0.065;
// Long lines are narrowed first (letters keep their height), then shrunk a little
const MIN_LINE_NARROWING = 0.86;
const MIN_LINE_SHRINK = 0.94;
// Pages already above the target only get this much from their longest line
const MIN_LARGE_PAGE_NARROWING = 0.92;

function pickWordText(word: MushafWordToken, script: MushafScript): string {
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
  script,
  immersive = false,
  onSelectVerse,
  onToggleQuickLog,
  onOpenOverview,
}) => {
  const quickLogEnabled = Boolean(onToggleQuickLog);
  const linesContainerRef = useRef<HTMLDivElement | null>(null);

  const surahMap = useMemo(
    () => new Map<number, SurahInfo>(surahs.map((s) => [s.number, s])),
    [surahs]
  );

  const wantsPrint = script === "print-1441";
  const readReadyPage = useCallback(
    (targetPage: number) => {
      const page = readMemoryMushafPage(targetPage, ACTIVE_MUSHAF_ID);
      return page && wantsPrint && !listPrintFonts(page.rows) ? null : page;
    },
    [wantsPrint]
  );
  const [payload, setPayload] = useState<MushafPageLayoutPayload | null>(() =>
    readReadyPage(pageNumber)
  );
  const [loading, setLoading] = useState<boolean>(() => !readReadyPage(pageNumber));
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (targetPage: number, signal?: AbortSignal, forceRefresh = false) => {
      const memHit = !forceRefresh ? readReadyPage(targetPage) : null;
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
          needsGlyphs: wantsPrint,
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
    [readReadyPage, wantsPrint]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadPage(pageNumber, controller.signal, false);
    return () => controller.abort();
  }, [pageNumber, loadPage]);

  const printFonts = useMemo(
    () => (wantsPrint && payload ? listPrintFonts(payload.rows) : null),
    [wantsPrint, payload]
  );
  // The fonts that finished loading, or failed to, most recently
  const [fontResult, setFontResult] = useState<{ fonts: string[]; ok: boolean } | null>(null);
  useEffect(() => {
    if (!printFonts || arePrintFontsLoaded(printFonts)) return;
    let isCurrent = true;
    const finish = (ok: boolean) => isCurrent && setFontResult({ fonts: printFonts, ok });
    loadPrintFonts(printFonts).then(
      () => finish(true),
      () => finish(false)
    );
    return () => {
      isCurrent = false;
    };
  }, [printFonts]);

  const showsPrint = printFonts !== null && arePrintFontsLoaded(printFonts);
  const printFailed =
    wantsPrint &&
    !showsPrint &&
    payload !== null &&
    (!printFonts || (fontResult?.fonts === printFonts && !fontResult.ok));
  const isPreparing = loading || (wantsPrint && !showsPrint && !printFailed && !error);

  // Size the text to fill the page. Long lines are narrowed to fit, so that one
  // of them doesn't make the whole page small.
  useLayoutEffect(() => {
    const container = linesContainerRef.current;
    if (!container || !payload || isPreparing) return;

    const scroller = container.closest(".is-fullscreen-reader");

    const fitLines = () => {
      // Measuring makes the page short for a moment, which would lose the place in it
      const scrollTop = scroller?.scrollTop ?? 0;
      const lines = Array.from(
        container.querySelectorAll<HTMLElement>(".mushaf-word-line")
      );
      for (const line of lines) {
        line.style.removeProperty("--mushaf-font-size");
        line.style.removeProperty("--line-scale");
        line.classList.remove("is-short");
      }
      const availableWidth = lines[0]?.clientWidth ?? 0;
      if (!availableWidth) return;

      // Everything in a line is sized in proportion to the font, so measuring
      // once at a known size gives the exact size at which each line fits.
      container.style.setProperty("--mushaf-font-size", `${PROBE_FONT_PX}px`);

      const minWordGap = showsPrint ? MIN_PRINT_WORD_GAP : MIN_WORD_GAP;
      const fittingSizes = lines.map((line) => {
        let naturalWidth = 0;
        for (const child of Array.from(line.children)) {
          // Gaps stretch to fill the line, so count them at their smallest
          naturalWidth += child.classList.contains("mushaf-gap")
            ? PROBE_FONT_PX * minWordGap
            : child.getBoundingClientRect().width;
        }
        return naturalWidth > 0
          ? (PROBE_FONT_PX * (availableWidth - 1)) / naturalWidth
          : MAX_SCROLLING_FONT_PX;
      });

      const isScrolling = immersive && window.matchMedia(SCROLLING_PAGE_QUERY).matches;
      const height = container.clientHeight;
      const maxSize = isScrolling
        ? MAX_SCROLLING_FONT_PX
        : Math.min(
            pageNumber <= 2 ? MAX_DECORATED_FONT_PX : MAX_FONT_PX,
            immersive && height > 0
              ? (height / Math.max(1, payload.rows.length)) * 0.56
              : MAX_FONT_PX
          );
      const longestLineSize = Math.min(...fittingSizes);
      const pageSize = Math.min(
        Math.max(
          longestLineSize / MIN_LARGE_PAGE_NARROWING,
          Math.min(
            availableWidth * TARGET_FONT_RATIO,
            longestLineSize / (MIN_LINE_NARROWING * MIN_LINE_SHRINK)
          )
        ),
        maxSize
      );

      container.style.setProperty("--mushaf-font-size", `${pageSize.toFixed(2)}px`);
      lines.forEach((line, i) => {
        line.classList.toggle("is-short", showsPrint && longestLineSize / fittingSizes[i] < SHORT_PRINT_LINE);
        if (fittingSizes[i] >= pageSize) return;
        const lineSize = Math.min(pageSize, fittingSizes[i] / MIN_LINE_NARROWING);
        line.style.setProperty("--mushaf-font-size", `${lineSize.toFixed(2)}px`);
        line.style.setProperty("--line-scale", (fittingSizes[i] / lineSize).toFixed(4));
      });
      if (scroller && scroller.scrollTop !== scrollTop) scroller.scrollTop = scrollTop;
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
  }, [payload, isPreparing, showsPrint, script, immersive, pageNumber]);

  const skeletonLines = pageNumber <= 2 ? 8 : 15;

  const { newVerses, loggedToday, loggedTodayAnyKind } = usePracticeLog();
  // While picking verses, only the chosen kind counts, because a tap adds or removes that kind
  const markedAsLogged = quickLogEnabled ? loggedToday : loggedTodayAnyKind;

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

      {printFailed && !loading && (
        <div className="mushaf-print-notice" role="status">
          <span>The 1441 lettering couldn&apos;t load, so this is the standard one.</span>
          <button type="button" onClick={() => void loadPage(pageNumber, undefined, true)}>
            Retry
          </button>
        </div>
      )}

      {isPreparing ? (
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
              onClick={onOpenOverview}
            >
              <Grid size={14} />
              <span>Show verse boxes</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          ref={linesContainerRef}
          className={`mushaf-lines-container ${pageNumber <= 2 ? "is-decorated-page" : ""} ${
            script === "imlaei" ? "is-imlaei" : ""
          } ${showsPrint ? "is-print" : ""}`}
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
                  style={showsPrint ? { fontFamily: PRINT_BISMILLAH.font } : undefined}
                  role="img"
                  aria-label={BISMILLAH_TEXT}
                >
                  {showsPrint
                    ? PRINT_BISMILLAH.words.map((word) => <span key={word}>{word}</span>)
                    : BISMILLAH_TEXT}
                </div>
              );
            }

            const tokens = row.words.filter(
              (word) =>
                showsPrint || word.charTypeName === "end" || pickWordText(word, script)
            );

            return (
              <div key={`line-${row.lineNumber}`} className="mushaf-line-row mushaf-word-line">
                {tokens.map((word, index) => {
                  const grade = progressByVerse[word.verseKey]?.status ?? "unmemorized";
                  const status =
                    grade === "unmemorized" && newVerses.has(word.verseKey) ? "new" : grade;
                  const isLogged = markedAsLogged.has(word.verseKey);
                  const isEnd = word.charTypeName === "end";
                  const logClass = isLogged ? "is-logged" : quickLogEnabled ? "is-unlogged" : "";

                  // Neighbouring words of a verse share one highlight, joined across the gap
                  const isSameVerseWord = (other: MushafWordToken | undefined) =>
                    other?.verseKey === word.verseKey && other.charTypeName !== "end";
                  const joinsPrevious = !isEnd && isSameVerseWord(tokens[index - 1]);
                  const joinsNext = !isEnd && isSameVerseWord(tokens[index + 1]);

                  const gap = index > 0 && (
                    <span
                      className={`mushaf-gap ${joinsPrevious ? `is-joined ${logClass}` : ""}`}
                      data-mastery-status={joinsPrevious ? status : undefined}
                      aria-hidden="true"
                      onClick={
                        joinsPrevious
                          ? (e) => {
                              e.stopPropagation();
                              handleTokenTap(word.verseKey);
                            }
                          : undefined
                      }
                    />
                  );

                  if (isEnd) {
                    return (
                      <React.Fragment key={word.id}>
                        {gap}
                        <button
                          type="button"
                          className={`mushaf-ayah-end ${logClass}`}
                          data-mastery-status={status}
                          style={showsPrint ? { fontFamily: word.glyph?.font } : undefined}
                          onClick={() => onSelectVerse(word.verseKey)}
                          aria-label={`Grade verse ${word.verseKey}, status ${status}`}
                          title={`Grade ${word.verseKey}`}
                        >
                          {showsPrint
                            ? word.glyph?.char
                            : immersive
                              ? toArabicIndicDigits(word.verseNumber)
                              : word.verseNumber}
                        </button>
                      </React.Fragment>
                    );
                  }

                  return (
                    <React.Fragment key={word.id}>
                      {gap}
                      <button
                        type="button"
                        className={`mushaf-word-btn ${logClass} ${
                          joinsPrevious ? "" : "is-band-start"
                        } ${joinsNext ? "" : "is-band-end"}`}
                        data-mastery-status={status}
                        style={showsPrint ? { fontFamily: word.glyph?.font } : undefined}
                        onClick={() => handleTokenTap(word.verseKey)}
                        aria-label={`Verse ${word.verseKey}${
                          isLogged ? ", logged today" : quickLogEnabled ? ", not logged today" : ""
                        }, status ${status}`}
                      >
                        {showsPrint ? word.glyph?.char : pickWordText(word, script)}
                      </button>
                    </React.Fragment>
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
