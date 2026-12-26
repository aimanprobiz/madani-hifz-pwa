import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Play } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import type { DailyLogEntry } from "../types/dailyLog";
import type { DailyPlan } from "../types/plan";
import { buildReviewLists } from "../domain/reviewSummary";
import {
  formatLastReviewed,
  type ReviewFilterMode,
  type ReviewQueueItem,
} from "../domain/reviewQueue";
import { findVerseSlotAcrossDataset, getNextKeyInList } from "../domain/verseNavigation";
import { useSwipeBack } from "../hooks/useSwipeBack";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { useTodayKey } from "../hooks/useTodayKey";
import { VersePreview } from "../components/VersePreview";
import { VerseStatusSheet } from "../components/VerseStatusSheet";
import { VERSE_SHEET_STATE } from "../domain/verseNavigation";

interface ReviewPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  plan: DailyPlan | null;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string) => void;
}

const ROWS_PER_BATCH = 40;

const FILTER_LABELS: Record<ReviewFilterMode, string> = {
  all: "All",
  weak: "Weak",
  shaky: "Shaky",
};

/** One pass through the queue: the order it started with and the grades given so far. */
interface RevisionSession {
  order: string[];
  grades: Record<string, MasteryLevel>;
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  plan,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const swipeHandlers = useSwipeBack(true);
  const { isLoggedToday, logVerses } = usePracticeLog();

  const rawFilter = searchParams.get("filter");
  const filter: ReviewFilterMode =
    rawFilter === "weak" || rawFilter === "shaky" ? rawFilter : "all";

  const todayKey = useTodayKey();
  const [visibleRows, setVisibleRows] = useState(ROWS_PER_BATCH);

  const surahNames = useMemo(
    () => new Map(dataset.surahs.map((s) => [s.number, s.nameTransliterated])),
    [dataset.surahs]
  );

  const {
    pending,
    doneToday: allDoneToday,
    inPlanCount,
  } = useMemo(
    () => buildReviewLists(progressByVerse, dailyLogsByDate[todayKey], plan, todayKey),
    [progressByVerse, dailyLogsByDate, plan, todayKey]
  );
  const hasItems = pending.length + allDoneToday.length + inPlanCount > 0;
  const matchesFilter = (item: ReviewQueueItem) => filter === "all" || item.status === filter;
  const toRevise = pending.filter(matchesFilter);
  const doneToday = allDoneToday.filter(matchesFilter);

  const activeVerseKey = searchParams.get("verse");
  const selectedSlot = useMemo(
    () => findVerseSlotAcrossDataset(dataset, activeVerseKey),
    [dataset, activeVerseKey]
  );
  // Grading re-sorts the live queue, so step through the order it had when
  // revision started. Otherwise weak verses would keep coming back around.
  const [session, setSession] = useState<RevisionSession | null>(null);
  const reviewOrder =
    session?.order ?? [...toRevise, ...doneToday].map((item) => item.verseKey);
  const activeIndex = activeVerseKey ? reviewOrder.indexOf(activeVerseKey) : -1;
  const prevVerseKey = activeIndex > 0 ? reviewOrder[activeIndex - 1] : null;
  const nextVerseKey = getNextKeyInList(reviewOrder, activeVerseKey);

  const sessionGrades = Object.values(session?.grades ?? {});
  const sessionKeys = Object.keys(session?.grades ?? {});
  const isSessionLogged = sessionKeys.every((key) => isLoggedToday(key, "revision"));
  const countGrade = (level: MasteryLevel) => sessionGrades.filter((g) => g === level).length;

  const setFilter = (nextFilter: ReviewFilterMode) => {
    const next = new URLSearchParams(searchParams);
    if (nextFilter === "all") next.delete("filter");
    else next.set("filter", nextFilter);
    setSearchParams(next, { replace: true });
    setVisibleRows(ROWS_PER_BATCH);
  };

  const startRevision = (items: ReviewQueueItem[], verseKey = items[0]?.verseKey) => {
    if (!verseKey) return;
    setSession({ order: items.map((item) => item.verseKey), grades: {} });
    const next = new URLSearchParams(searchParams);
    next.set("verse", verseKey);
    setSearchParams(next, { state: VERSE_SHEET_STATE });
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true, state: window.history.state?.usr });
  };

  const renderRow = (item: ReviewQueueItem, group: ReviewQueueItem[]) => {
    const colorVar = item.status === "weak" ? "var(--mastery-weak)" : "var(--mastery-shaky)";
    return (
      <button
        key={item.verseKey}
        type="button"
        className="card review-row"
        onClick={() => startRevision(group, item.verseKey)}
      >
        <div className="row-between">
          <span className="review-row-title">
            {surahNames.get(item.surahNumber) ?? "Surah"} {item.verseKey}
          </span>
          <span className="pill" style={{ color: colorVar, border: `1px solid ${colorVar}` }}>
            {FILTER_LABELS[item.status]}
          </span>
        </div>
        <VersePreview
          key={arabicScriptMode}
          verseKey={item.verseKey}
          script={arabicScriptMode}
        />
        <div className="review-row-meta muted">
          Page {dataset.verseToPage[item.verseKey]} · Last graded:{" "}
          {formatLastReviewed(item.lastReviewedAt, todayKey)}
        </div>
        {item.note && <div className="review-row-meta">Note: {item.note}</div>}
      </button>
    );
  };

  const visibleToRevise = toRevise.slice(0, visibleRows);
  const visibleDone = doneToday.slice(0, Math.max(0, visibleRows - toRevise.length));
  const hiddenCount =
    toRevise.length + doneToday.length - visibleToRevise.length - visibleDone.length;

  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      onTouchStart={swipeHandlers.onTouchStart}
      onTouchEnd={swipeHandlers.onTouchEnd}
    >
      <div>
        <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Extra practice</h1>
        <div style={{ fontSize: "13px" }} className="muted">
          Weak and shaky verses, one by one. Today&apos;s plan verses aren&apos;t repeated here.
        </div>
      </div>

      {!activeVerseKey && session && sessionGrades.length > 0 && (
        <div className="card" role="status" style={{ borderColor: "var(--mastery-solid)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700 }}>
            <CheckCircle2 size={18} style={{ color: "var(--mastery-solid)" }} aria-hidden="true" />
            <span>
              {sessionGrades.length} of {session.order.length}{" "}
              {session.order.length === 1 ? "verse" : "verses"} practised
            </span>
          </div>
          <div style={{ fontSize: "13px", marginTop: "4px" }} className="muted">
            {countGrade("solid")} solid · {countGrade("shaky")} shaky · {countGrade("weak")} weak
          </div>
          <button
            type="button"
            className="btn"
            style={{ width: "100%", marginTop: "10px" }}
            disabled={isSessionLogged}
            onClick={() => logVerses(sessionKeys, "revision")}
          >
            {isSessionLogged ? "Logged as Revision today" : "Log these as Revision today"}
          </button>
        </div>
      )}

      {hasItems && (
        <>
          <div className="mode-segmented" role="group" aria-label="Practice filter">
            {(["all", "weak", "shaky"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`btn ${filter === mode ? "btn-primary" : ""}`}
                style={{ minHeight: "40px", padding: "4px 14px", fontSize: "13px" }}
                aria-pressed={filter === mode}
                onClick={() => setFilter(mode)}
              >
                {FILTER_LABELS[mode]}{" "}
                {mode === "all"
                  ? pending.length
                  : pending.filter((item) => item.status === mode).length}
              </button>
            ))}
          </div>

          {toRevise.length > 0 ? (
            <button
              type="button"
              className="btn btn-primary review-start-btn"
              onClick={() => startRevision(toRevise)}
            >
              <Play size={18} aria-hidden="true" />
              <span>
                Start practice ({toRevise.length} {toRevise.length === 1 ? "verse" : "verses"})
              </span>
            </button>
          ) : (
            <div className="card row-between">
              <div>
                <div style={{ fontSize: "15px", fontWeight: 700 }}>
                  {pending.length === 0
                    ? inPlanCount > 0
                      ? "Nothing extra to practise"
                      : "All done for today"
                    : `No ${FILTER_LABELS[filter].toLowerCase()} verses left today`}
                </div>
                <div style={{ fontSize: "13px" }} className="muted">
                  {pending.length === 0
                    ? inPlanCount > 0
                      ? `${inPlanCount} weak and shaky verses are in today's plan`
                      : "Weak and shaky verses come back tomorrow"
                    : `${pending.length} still to practise under All`}
                </div>
              </div>
              {doneToday.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                  onClick={() => startRevision(doneToday)}
                >
                  Practise again
                </button>
              )}
            </div>
          )}
        </>
      )}

      {!hasItems && (
        <div className="card" style={{ textAlign: "center", padding: "24px 16px" }}>
          <CheckCircle2 size={24} style={{ color: "var(--mastery-solid)", marginBottom: "8px" }} />
          <div style={{ fontSize: "15px", fontWeight: 700 }}>Nothing to practise</div>
          <div style={{ fontSize: "13px", marginTop: "4px" }} className="muted">
            Verses you grade as Weak or Shaky will show up here.
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: "12px" }}
            onClick={() => navigate("/surahs")}
          >
            Browse Surahs
          </button>
        </div>
      )}

      {visibleToRevise.map((item) => renderRow(item, toRevise))}

      {visibleDone.length > 0 && (
        <>
          <h2 className="review-section-title">Done today, back tomorrow ({doneToday.length})</h2>
          {visibleDone.map((item) => renderRow(item, doneToday))}
        </>
      )}

      {hiddenCount > 0 && (
        <button
          type="button"
          className="btn"
          onClick={() => setVisibleRows((n) => n + ROWS_PER_BATCH)}
        >
          Show more ({hiddenCount} left)
        </button>
      )}

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        arabicScriptMode={arabicScriptMode}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        advanceToVerseKey={nextVerseKey}
        surahName={selectedSlot ? surahNames.get(selectedSlot.surahNumber) : undefined}
        revisionPosition={
          activeIndex >= 0 ? `${activeIndex + 1} of ${reviewOrder.length}` : undefined
        }
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={(verseKey, status, note) => {
          setSession((prev) => ({
            order: prev?.order ?? reviewOrder,
            grades: { ...prev?.grades, [verseKey]: status },
          }));
          onSaveVerseStatus(verseKey, status, note);
        }}
      />
    </div>
  );
};
