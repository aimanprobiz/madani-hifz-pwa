import { useScrollToTopOnKey } from "../hooks/useScrollToTopOnKey";
import { useTodayKey } from "../hooks/useTodayKey";
import React, { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CalendarCheck, CheckCheck, Layers, RotateCcw } from "lucide-react";
import type { MadaniDataset, PageVerseSlot } from "../types/quran";
import type { ArabicScriptMode, AyatVisibilityMode, GradedMasteryLevel, MasteryLevel, VerseProgressRecord } from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import { findVerseSlotAcrossDataset, getAdjacentVerseKey } from "../domain/verseNavigation";
import { ProgressBar } from "../components/ProgressBar";
import { VerseBoxGrid } from "../components/VerseBoxGrid";
import { VerseStatusSheet } from "../components/VerseStatusSheet";

interface SurahViewPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string, dateKey?: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel, dateKey?: string) => void;
  onToggleQuickLog: (dateKey: string, verseKey: string, strength?: GradedMasteryLevel) => void;
}

interface SurahPageSection {
  pageNumber: number;
  juzNumbers: number[];
  verses: PageVerseSlot[];
  verseKeys: string[];
}

export const SurahViewPage: React.FC<SurahViewPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
  onApplyBulkStatus,
  onToggleQuickLog,
}) => {
  const { surahNumber } = useParams<{ surahNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const todayKey = useTodayKey();
  const [bulkOpen, setBulkOpen] = useState(false);
  const [openSectionPage, setOpenSectionPage] = useState<number | null>(null);
  const [focusedPageNumber, setFocusedPageNumber] = useState<number | null>(null);

  const quickLogMode = searchParams.get("log") === "1";

  const loggedTodaySet = useMemo(
    () => new Set(dailyLogsByDate[todayKey]?.loggedVerseKeys ?? []),
    [dailyLogsByDate, todayKey]
  );

  const parsedSurahNum = Math.min(114, Math.max(1, Number(surahNumber) || 1));
  React.useEffect(() => {
    setFocusedPageNumber(null);
  }, [parsedSurahNum]);
  useScrollToTopOnKey(parsedSurahNum);
  const surah = useMemo(
    () => dataset.surahs.find((s) => s.number === parsedSurahNum) ?? dataset.surahs[0],
    [dataset.surahs, parsedSurahNum]
  );

  const pageSections = useMemo<SurahPageSection[]>(() => {
    if (!surah) return [];
    const sections: SurahPageSection[] = [];
    for (const page of dataset.pages) {
      const matchingVerses = page.verses.filter((v) => v.surahNumber === surah.number);
      if (matchingVerses.length > 0) {
        sections.push({
          pageNumber: page.pageNumber,
          juzNumbers: page.juzNumbers,
          verses: matchingVerses,
          verseKeys: matchingVerses.map((v) => v.verseKey),
        });
      }
    }
    return sections;
  }, [dataset.pages, surah]);

  const allSurahVerseKeys = useMemo(() => {
    if (!surah) return [];
    const fromPages = pageSections.flatMap((sec) => sec.verseKeys);
    if (fromPages.length > 0) return fromPages;
    return Array.from({ length: surah.verseCount }, (_, i) => `${surah.number}:${i + 1}`);
  }, [pageSections, surah]);

  const surahAggregate = useMemo(
    () => computeMasteryAggregate(allSurahVerseKeys, progressByVerse),
    [allSurahVerseKeys, progressByVerse]
  );

  const activeVerseKey = searchParams.get("verse");
  const selectedSlot = useMemo(
    () => findVerseSlotAcrossDataset(dataset, activeVerseKey),
    [dataset, activeVerseKey]
  );

  const prevVerseKey = useMemo(
    () => (activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, -1) : null),
    [dataset, activeVerseKey]
  );
  const nextVerseKey = useMemo(
    () => (activeVerseKey ? getAdjacentVerseKey(dataset, activeVerseKey, 1) : null),
    [dataset, activeVerseKey]
  );

  const toggleQuickLogMode = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (prev.get("log") === "1") next.delete("log");
        else next.set("log", "1");
        return next;
      },
      { replace: true }
    );
  };

  const handleOpenVerse = (verseKey: string) => {
    const pageNum = dataset.verseToPage[verseKey];
    if (typeof pageNum === "number") {
      setFocusedPageNumber(pageNum);
    }
    const next = new URLSearchParams(searchParams);
    next.set("verse", verseKey);
    setSearchParams(next);
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true });
  };

  const handleBulkPick = (status: MasteryLevel) => {
    onApplyBulkStatus(allSurahVerseKeys, status, status === "unmemorized" ? undefined : todayKey);
    setBulkOpen(false);
  };

  const handleSectionBulkPick = (section: SurahPageSection, status: MasteryLevel) => {
    onApplyBulkStatus(section.verseKeys, status, status === "unmemorized" ? undefined : todayKey);
    setOpenSectionPage(null);
  };

  if (!surah) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div className="card ed-surah-card" style={{ borderTop: `3px solid ${surahAggregate.colorHex}` }}>
        <div className="row-between" style={{ marginBottom: "8px", gap: "6px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn ed-apply-all-btn"
            onClick={() => navigate("/surahs")}
          >
            <ArrowLeft size={14} />
            <span>Surahs</span>
          </button>

          <button
            type="button"
            className={`btn ed-apply-all-btn ${quickLogMode ? "btn-primary" : ""}`}
            aria-pressed={quickLogMode}
            onClick={toggleQuickLogMode}
          >
            <CalendarCheck size={14} />
            <span>{quickLogMode ? "Quick Log" : "Log Today"}</span>
          </button>

          <button
            type="button"
            className="btn ed-apply-all-btn"
            onClick={() => navigate(`/page/${focusedPageNumber ?? surah.startPage}`)}
            aria-label={`Open Page View for Page ${focusedPageNumber ?? surah.startPage}`}
          >
            <BookOpen size={14} />
            <span>Page View</span>
          </button>

          <button
            type="button"
            className="btn ed-apply-all-btn"
            onClick={() => setBulkOpen((prev) => !prev)}
          >
            <CheckCheck size={14} />
            <span>Apply to All</span>
          </button>
        </div>

        <div style={{ marginBottom: "8px" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px" }} className="muted">
            <BookOpen size={14} />
            <span>
              Surah {surah.number} · {surah.revelationType} · {allSurahVerseKeys.length} verses across{" "}
              {pageSections.length} {pageSections.length === 1 ? "page" : "pages"}
            </span>
          </div>
          <h1 style={{ margin: "4px 0 2px", fontSize: "20px", fontWeight: 700 }}>
            {surah.nameTransliterated} · <span style={{ fontWeight: 600 }}>{surah.nameArabic}</span>
          </h1>
          <div style={{ fontSize: "12px" }} className="muted">
            {surah.nameEnglish} · Pages {surah.startPage}–{surah.endPage} · Juz&apos;{" "}
            {surah.juzNumbers.join(", ")}
            {quickLogMode && ` · Auto-logging to ${todayKey} (tap box to log, eye to grade)`}
          </div>
        </div>

        <ProgressBar
          percent={surahAggregate.completionPercent}
          colorHex={surahAggregate.colorHex}
          height={9}
          ariaLabel={`${surah.nameTransliterated} mastery progress`}
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "8px",
            marginTop: "12px",
            fontSize: "12px",
          }}
        >
          <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
            <div className="muted">Weak</div>
            <strong style={{ color: "var(--mastery-weak)" }}>{surahAggregate.weakCount}</strong>
          </div>
          <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
            <div className="muted">Shaky</div>
            <strong style={{ color: "var(--mastery-shaky)" }}>{surahAggregate.shakyCount}</strong>
          </div>
          <div style={{ padding: "8px 10px", borderRadius: "10px", background: "var(--bg-surface-alt)" }}>
            <div className="muted">Solid</div>
            <strong style={{ color: "var(--mastery-solid)" }}>{surahAggregate.solidCount}</strong>
          </div>
        </div>

        {bulkOpen && (
          <div
            style={{
              marginTop: "10px",
              paddingTop: "10px",
              borderTop: "1px solid var(--border-subtle)",
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: "8px",
            }}
          >
            <button
              type="button"
              className="btn"
              style={{ fontSize: "12px", borderColor: "var(--mastery-weak)", color: "var(--mastery-weak)" }}
              onClick={() => handleBulkPick("weak")}
            >
              Red (Weak)
            </button>
            <button
              type="button"
              className="btn"
              style={{ fontSize: "12px", borderColor: "var(--mastery-shaky)", color: "var(--mastery-shaky)" }}
              onClick={() => handleBulkPick("shaky")}
            >
              Orange (Shaky)
            </button>
            <button
              type="button"
              className="btn"
              style={{ fontSize: "12px", borderColor: "var(--mastery-solid)", color: "var(--mastery-solid)" }}
              onClick={() => handleBulkPick("solid")}
            >
              Green (Solid)
            </button>
            <button
              type="button"
              className="btn"
              style={{ fontSize: "12px" }}
              onClick={() => handleBulkPick("unmemorized")}
            >
              <RotateCcw size={14} />
              <span>Clear All</span>
            </button>
          </div>
        )}
      </div>

      {pageSections.map((section) => {
        const secAgg = computeMasteryAggregate(section.verseKeys, progressByVerse);
        const isSectionBulkOpen = openSectionPage === section.pageNumber;
        return (
          <section
            key={section.pageNumber}
            className="card ed-page-section"
            aria-label={`Mushaf Page ${section.pageNumber} verses for ${surah.nameTransliterated}`}
            style={{ borderLeft: `4px solid ${secAgg.colorHex}` }}
          >
            <div className="row-between" style={{ marginBottom: "10px", gap: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Layers size={16} style={{ color: secAgg.colorHex }} />
                <div>
                  <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 700 }}>
                    Page {section.pageNumber}
                  </h2>
                  <div style={{ fontSize: "11px" }} className="muted">
                    Juz&apos; {section.juzNumbers.join(", ")} · {section.verses.length} verses on this page
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <button
                  type="button"
                  className="btn ed-apply-all-btn"
                  onClick={() =>
                    setOpenSectionPage((prev) =>
                      prev === section.pageNumber ? null : section.pageNumber
                    )
                  }
                >
                  <CheckCheck size={13} />
                  <span>Apply to All</span>
                </button>

                <span
                  className={`pill ${secAgg.completionPercent === 0 ? "ed-pct-pill" : ""}`}
                  style={{
                    color: secAgg.completionPercent === 0 ? "var(--text-muted)" : secAgg.colorHex,
                    border: `1px solid ${secAgg.borderHex}`,
                    background: secAgg.softBgHex,
                    fontSize: "11px",
                  }}
                >
                  {secAgg.completionPercent}%
                </span>
              </div>
            </div>

            {isSectionBulkOpen && (
              <div
                style={{
                  marginBottom: "10px",
                  paddingTop: "10px",
                  borderTop: "1px solid var(--border-subtle)",
                  display: "grid",
                  gridTemplateColumns: "repeat(2, 1fr)",
                  gap: "8px",
                }}
              >
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: "12px", borderColor: "var(--mastery-weak)", color: "var(--mastery-weak)" }}
                  onClick={() => handleSectionBulkPick(section, "weak")}
                >
                  Red (Weak)
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: "12px", borderColor: "var(--mastery-shaky)", color: "var(--mastery-shaky)" }}
                  onClick={() => handleSectionBulkPick(section, "shaky")}
                >
                  Orange (Shaky)
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: "12px", borderColor: "var(--mastery-solid)", color: "var(--mastery-solid)" }}
                  onClick={() => handleSectionBulkPick(section, "solid")}
                >
                  Green (Solid)
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: "12px" }}
                  onClick={() => handleSectionBulkPick(section, "unmemorized")}
                >
                  <RotateCcw size={14} />
                  <span>Clear All</span>
                </button>
              </div>
            )}

            <VerseBoxGrid
              banners={[]}
              verses={section.verses}
              progressByVerse={progressByVerse}
              onSelectVerse={handleOpenVerse}
              loggedTodaySet={quickLogMode ? loggedTodaySet : undefined}
              onToggleQuickLog={
                quickLogMode
                  ? (verseKey) => onToggleQuickLog(todayKey, verseKey, "weak")
                  : undefined
              }
            />
          </section>
        );
      })}

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        arabicScriptMode={arabicScriptMode}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={(verseKey, status, note) =>
          onSaveVerseStatus(verseKey, status, note, todayKey)
        }
      />
    </div>
  );
};

