import React, { useState } from "react";
import { BookOpen, MoreVertical } from "lucide-react";
import type { PageVerseSlot, SurahPageBanner } from "../types/quran";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import { GradeSheet } from "./GradeSheet";
import { VerseBoxGrid } from "./VerseBoxGrid";

interface PageSectionCardProps {
  pageNumber: number;
  verses: PageVerseSlot[];
  banners?: SurahPageBanner[];
  progressByVerse: Record<string, VerseProgressRecord>;
  loggedTodaySet?: Set<string>;
  onOpenPage: () => void;
  onSelectVerse: (verseKey: string) => void;
  onToggleQuickLog?: (verseKey: string) => void;
  onApplyBulkStatus: (verseKeys: string[], status: MasteryLevel) => void;
}

/** The verses of one Mushaf page, on the surah and juz' screens. */
export const PageSectionCard: React.FC<PageSectionCardProps> = ({
  pageNumber,
  verses,
  banners = [],
  progressByVerse,
  loggedTodaySet,
  onOpenPage,
  onSelectVerse,
  onToggleQuickLog,
  onApplyBulkStatus,
}) => {
  const [gradeOpen, setGradeOpen] = useState(false);
  const verseKeys = verses.map((v) => v.verseKey);
  const agg = computeMasteryAggregate(verseKeys, progressByVerse);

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
            {agg.memorizedCount > 0
              ? `${agg.memorizedCount} of ${verses.length} graded`
              : `${verses.length} ${verses.length === 1 ? "verse" : "verses"}`}
          </span>
        </button>
        <button
          type="button"
          className="page-section-menu"
          onClick={() => setGradeOpen(true)}
          aria-label={`Grade all of page ${pageNumber}`}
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
        loggedTodaySet={loggedTodaySet}
        onToggleQuickLog={onToggleQuickLog}
      />

      {gradeOpen && (
        <GradeSheet
          title={`Grade page ${pageNumber}`}
          verseCount={verses.length}
          gradedCount={agg.memorizedCount}
          onApply={(status) => onApplyBulkStatus(verseKeys, status)}
          onClose={() => setGradeOpen(false)}
        />
      )}
    </section>
  );
};
