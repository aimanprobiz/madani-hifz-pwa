import { useCallback, useEffect, useMemo, useState } from "react";
import type { MushafPageLayoutPayload } from "../types/mushafLayout";
import { fetchMushafPageLayout, MUSHAF_ID } from "../services/quranMushafApi";
import { readMemoryMushafPage } from "../services/mushafPageCache";
import { arePrintFontsLoaded, listPrintFonts, loadPrintFonts } from "../services/printFonts";
import { useMushafScript } from "./useMushafScript";

/** A Mushaf page, ready to draw in the script chosen in Settings. Pass null to wait. */
export function useMushafPage(pageNumber: number | null) {
  const wantsPrint = useMushafScript() === "print-1441";
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${pageNumber}:${wantsPrint}:${attempt}`;
  const [result, setResult] = useState<{
    requestKey: string;
    pageNumber: number;
    page: MushafPageLayoutPayload | null;
  } | null>(null);
  const [fontResult, setFontResult] = useState<{ requestKey: string; ok: boolean } | null>(null);

  const readReadyPage = useCallback(() => {
    const saved = pageNumber === null ? null : readMemoryMushafPage(pageNumber, MUSHAF_ID);
    return saved && wantsPrint && !listPrintFonts(saved.rows) ? null : saved;
  }, [pageNumber, wantsPrint]);
  const page = readReadyPage() ?? (result?.pageNumber === pageNumber ? result.page : null);
  const isFetched = result?.requestKey === requestKey;
  const isFailed = !page && isFetched;

  useEffect(() => {
    if (pageNumber === null || readReadyPage()) return;
    let isCurrent = true;
    const finish = (fetched: MushafPageLayoutPayload | null) =>
      isCurrent && setResult({ requestKey, pageNumber, page: fetched });
    fetchMushafPageLayout(pageNumber, wantsPrint).then(finish, () => finish(null));
    return () => {
      isCurrent = false;
    };
  }, [pageNumber, wantsPrint, requestKey, readReadyPage]);

  const printFonts = useMemo(
    () => (wantsPrint && page ? listPrintFonts(page.rows) : null),
    [wantsPrint, page]
  );
  useEffect(() => {
    if (!printFonts || arePrintFontsLoaded(printFonts)) return;
    let isCurrent = true;
    const finish = (ok: boolean) => isCurrent && setFontResult({ requestKey, ok });
    loadPrintFonts(printFonts).then(
      () => finish(true),
      () => finish(false)
    );
    return () => {
      isCurrent = false;
    };
  }, [printFonts, requestKey]);

  const showsPrint = printFonts !== null && arePrintFontsLoaded(printFonts);
  /** The page is there, but has to be drawn in the standard script. */
  const printFailed =
    wantsPrint &&
    page !== null &&
    !showsPrint &&
    (printFonts ? fontResult?.requestKey === requestKey && !fontResult.ok : isFetched);

  return {
    rows: page?.rows ?? null,
    showsPrint,
    printFailed,
    isLoading: !isFailed && (!page || (wantsPrint && !showsPrint && !printFailed)),
    retry: () => setAttempt((n) => n + 1),
  };
}
