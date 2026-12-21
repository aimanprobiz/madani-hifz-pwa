import React, { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, RefreshCw } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type {
  ArabicScriptMode,
  AyatVisibilityMode,
  MasteryLevel,
  VerseProgressRecord,
} from "../types/memorization";
import { buildReviewQueue, type ReviewFilterMode } from "../domain/reviewQueue";
import { findVerseSlotAcrossDataset, getAdjacentVerseKey } from "../domain/verseNavigation";
import { useSwipeBack } from "../hooks/useSwipeBack";
import { VerseStatusSheet } from "../components/VerseStatusSheet";

interface ReviewPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  onSaveVerseStatus: (verseKey: string, status: MasteryLevel, note: string) => void;
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  dataset,
  progressByVerse,
  defaultAyatVisibility,
  arabicScriptMode,
  onSaveVerseStatus,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const swipeHandlers = useSwipeBack(true);

  const rawFilter = searchParams.get("filter");
  const filter: ReviewFilterMode =
    rawFilter === "weak" || rawFilter === "shaky" ? rawFilter : "all";

  const queue = useMemo(
    () => buildReviewQueue(progressByVerse, filter),
    [progressByVerse, filter]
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

  const setFilter = (nextFilter: ReviewFilterMode) => {
    const next = new URLSearchParams(searchParams);
    if (nextFilter === "all") next.delete("filter");
    else next.set("filter", nextFilter);
    setSearchParams(next, { replace: true });
  };

  const openVerse = (verseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", verseKey);
    setSearchParams(next);
  };

  const handleNavigateVerse = (targetVerseKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("verse", targetVerseKey);
    setSearchParams(next, { replace: true });
  };

  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      onTouchStart={swipeHandlers.onTouchStart}
      onTouchEnd={swipeHandlers.onTouchEnd}
    >
      <div className="row-between">
        <div>
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Revision Queue</h1>
          <div style={{ fontSize: "12px" }} className="muted">
            Oldest-reviewed Weak &amp; Shaky verses first · Swipe edge to go back
          </div>
        </div>
        <span className="pill">{queue.length} due</span>
      </div>

      <div className="mode-segmented" role="group" aria-label="Revision filter">
        {(["all", "weak", "shaky"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            className={`btn ${filter === mode ? "btn-primary" : ""}`}
            style={{ minHeight: "36px", padding: "4px 12px", fontSize: "12px" }}
            aria-pressed={filter === mode}
            onClick={() => setFilter(mode)}
          >
            {mode === "all" ? "All Due" : mode === "weak" ? "Weak" : "Shaky"}
          </button>
        ))}
      </div>

      {queue.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "24px 16px" }}>
          <CheckCircle2 size={24} style={{ color: "var(--mastery-solid)", marginBottom: "8px" }} />
          <div style={{ fontSize: "15px", fontWeight: 700 }}>No verses queued here</div>
          <div style={{ fontSize: "12px", marginTop: "4px" }} className="muted">
            Grade verses in Surahs, Juz&apos;, or Daily Log to build your spaced review list.
          </div>
          <div style={{ display: "inline-flex", gap: "8px", marginTop: "12px" }}>
            <button type="button" className="btn btn-primary" onClick={() => navigate("/surahs")}>
              Browse Surahs
            </button>
            <button type="button" className="btn" onClick={() => navigate("/dashboard")}>
              Dashboard
            </button>
          </div>
        </div>
      ) : (
        queue.map((item) => {
          const colorVar =
            item.status === "weak" ? "var(--mastery-weak)" : "var(--mastery-shaky)";
          return (
            <button
              key={item.verseKey}
              type="button"
              className="card"
              style={{
                width: "100%",
                textAlign: "left",
                cursor: "pointer",
                borderLeft: `4px solid ${colorVar}`,
              }}
              onClick={() => openVerse(item.verseKey)}
            >
              <div className="row-between">
                <div>
                  <strong style={{ fontSize: "15px" }}>Verse {item.verseKey}</strong>
                  <div style={{ fontSize: "12px" }} className="muted">
                    {item.lastReviewedAt
                      ? `Reviewed ${new Date(item.lastReviewedAt).toLocaleDateString()}`
                      : "Unstamped"}{" "}
                    · {item.reviewCount} reviews
                  </div>
                </div>
                <span
                  className="pill"
                  style={{ color: colorVar, border: `1px solid ${colorVar}` }}
                >
                  <RefreshCw size={12} />
                  <span>{item.status.toUpperCase()}</span>
                </span>
              </div>
              {item.note && (
                <div style={{ fontSize: "12px", marginTop: "6px" }} className="muted">
                  {item.note}
                </div>
              )}
            </button>
          );
        })
      )}

      <VerseStatusSheet
        verseSlot={selectedSlot}
        record={selectedSlot ? progressByVerse[selectedSlot.verseKey] : undefined}
        defaultAyatVisibility={defaultAyatVisibility}
        arabicScriptMode={arabicScriptMode}
        prevVerseKey={prevVerseKey}
        nextVerseKey={nextVerseKey}
        onNavigateVerse={handleNavigateVerse}
        onSaveStatus={onSaveVerseStatus}
      />
    </div>
  );
};
