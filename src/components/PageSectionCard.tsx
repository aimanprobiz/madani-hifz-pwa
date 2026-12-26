import React, { useState } from "react";
import { BookOpen, MoreVertical } from "lucide-react";
import type { PageVerseSlot, SurahPageBanner } from "../types/quran";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { GradeSheet } from "./GradeSheet";
import { VerseBoxGrid } from "./VerseBoxGrid";

interface PageSectionCardProps {
  pageNumber: number;
  verses: PageVerseSlot[];
  banners?: SurahPageBanner[];
  progressByVerse: Record<string, VerseProgressRecord>;
  onOpenPage: () => void;
  onSelectVerse: (verseKey: string) => void;
  onToggleQuickLog?: (verseKey: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel) => void;
  onLogPage: () => void;
}

/** The verses of one Mushaf page, on the surah and juz' screens. */
export const PageSectionCard: React.FC<PageSectionCardProps> = ({
  pageNumber,
  verses,
  banners = [],
  progressByVerse,
  onOpenPage,
  onSelectVerse,
  onToggleQuickLog,
  onApplyBulkStatus,
  onLogPage,
}) => {
  const [gradeOpen, setGradeOpen] = useState(false);
  const { newVerses } = usePracticeLog();
  const verseKeys = verses.map((v) => v.verseKey);
  const agg = computeMasteryAggregate(verseKeys, progressByVerse, newVerses);
  const counts = [
    agg.gradedCount > 0 && `${agg.gradedCount} of ${verses.length} graded`,
    agg.newCount > 0 && `${agg.newCount} new`,
  ].filter(Boolean);

  return (
    <section className="card page-section" aria-label={`Mushaf page ${pageNumber}`}>
      <div className="page-section-head">
        <button
          type="button"
          className="page-section-open"
          onClick={onOpenPage}
          aria-label={`Open Mushaf page ${pageNumber}`}
        >
          <BookOpen size={18} aria-hidden="true" />
          <span className="page-section-title">Page {pageNumber}</span>
          <span className="page-section-count">
            {counts.length > 0
              ? counts.join(" · ")
              : `${verses.length} ${verses.length === 1 ? "verse" : "verses"}`}
          </span>
        </button>
        <button
          type="button"
          className="page-section-menu"
          onClick={() => setGradeOpen(true)}
          aria-label={`Log or grade page ${pageNumber}`}
          aria-haspopup="dialog"
        >
          <MoreVertical size={20} aria-hidden="true" />
        </button>
      </div>

      <VerseBoxGrid
        banners={banners}
        verses={verses}
        progressByVerse={progressByVerse}
        onSelectVerse={onSelectVerse}
        onToggleQuickLog={onToggleQuickLog}
      />

      {gradeOpen && (
        <GradeSheet
          title={`Page ${pageNumber}`}
          verseCount={verses.length}
          gradedCount={agg.gradedCount}
          onApply={(status) => onApplyBulkStatus(verseKeys, status)}
          onLog={onLogPage}
          onClose={() => setGradeOpen(false)}
        />
      )}
    </section>
  );
};
