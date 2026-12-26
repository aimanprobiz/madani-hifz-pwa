import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Check, Plus, Repeat2 } from "lucide-react";
import type { DailyLogEntry } from "../types/dailyLog";
import type { DailyPlan, PlanSettings, RevisionItem, RevisionReason } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import { computePlanProgress, listPlanItems } from "../domain/dailyPlan";
import { daysBetween } from "../domain/hifzTarget";
import { formatOneDecimal } from "../domain/pageMastery";
import { readLastPage } from "../hooks/useLastPage";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { AmountSheet, type DailyAmount } from "./AmountSheet";
import { HifzTargetCard } from "./HifzTargetCard";
import { PlanCard } from "./PlanCard";
import { PlanPageList } from "./PlanPageList";

interface TodayPlanProps {
  dataset: MadaniDataset;
  plan: DailyPlan;
  settings: PlanSettings;
  progressByVerse: Record<string, VerseProgressRecord>;
  todayEntry: DailyLogEntry | undefined;
  onSaveSettings: (settings: PlanSettings) => void;
  /** Further cards, placed after the plan's own. */
  children?: React.ReactNode;
}

const REASONS: Record<RevisionReason, string> = {
  weak: "Has weak verses",
  new: "Newly memorised",
  ungraded: "Not graded yet",
  shaky: "Has shaky verses",
  solid: "Solid",
};

function describeLastPractised(item: RevisionItem, todayKey: string): string {
  if (!item.lastPractised) return "not practised yet";
  const days = daysBetween(item.lastPractised, todayKey);
  if (days <= 0) return "graded today";
  return days === 1 ? "yesterday" : `${days} days ago`;
}

const pages = (count: number | string) => `${count} ${String(count) === "1" ? "page" : "pages"}`;

export const TodayPlan: React.FC<TodayPlanProps> = ({
  dataset,
  plan,
  settings,
  progressByVerse,
  todayEntry,
  onSaveSettings,
  children,
}) => {
  const navigate = useNavigate();
  const { isLoggedToday, readingPage, openLog } = usePracticeLog();
  const [editing, setEditing] = useState<DailyAmount | null>(null);
  const [isListOpen, setIsListOpen] = useState(false);

  const progress = computePlanProgress(dataset, plan, todayEntry);
  const items = listPlanItems(dataset, plan);

  const revision = items.filter((item) => item.kind === "revision");
  const nextRevision = revision.find((item) =>
    item.verseKeys.some((key) => !isLoggedToday(key, "revision"))
  );
  const reasonFor = (pageNumber: number) => {
    const item = plan.revision.find((r) => r.pageNumber === pageNumber)!;
    return `${REASONS[item.reason]} · ${describeLastPractised(item, plan.dateKey)}`;
  };
  const isRevisionOff = settings.revisionPages === 0;
  const isRevisionDone =
    revision.length > 0 && progress.revisionPagesDone >= revision.length - 0.01;
  const waiting = plan.dueCount - plan.revision.length;

  const isReadingDone =
    settings.readingPages > 0 && progress.readingPages >= settings.readingPages - 0.01;
  const isAllDone =
    (isRevisionDone || isReadingDone) &&
    (isRevisionDone || revision.length === 0) &&
    (isReadingDone || settings.readingPages === 0);

  // Until there's a bookmark, offer the last page opened
  const lastPage = readLastPage();
  const readFrom = readingPage ?? lastPage ?? 1;
  const readFromSurah = dataset.surahs[dataset.pages[readFrom - 1].verses[0].surahNumber - 1];
  const readFromNote = readingPage
    ? "Your bookmark"
    : lastPage
      ? "Last page you opened"
      : "Start from the beginning";
  const pagesRead = formatOneDecimal(progress.readingPages);
  const openReading = () => navigate(`/page/${readFrom}?read=1`);

  const revisionStatus = `${formatOneDecimal(progress.revisionPagesDone)} of ${pages(revision.length)}`;
  const pageList = isListOpen && (
    <PlanPageList
      items={revision}
      todayKey={plan.dateKey}
      describe={(item) => reasonFor(item.pageNumber)}
      note={waiting > 0 ? `${waiting} more ${waiting === 1 ? "page" : "pages"} due over the next days.` : undefined}
    />
  );
  const revisionCard = {
    kind: "revision",
    icon: Repeat2,
    label: "Revision",
    onEdit: () => setEditing("revision"),
    editLabel: "Change daily revision",
  } as const;
  const readingCard = {
    kind: "reading",
    icon: BookOpen,
    label: "Reading",
    onEdit: () => setEditing("reading"),
    editLabel: "Change daily reading",
  } as const;

  return (
    <>
      {isAllDone && (
        <p className="plan-finished" role="status">
          <Check size={17} strokeWidth={3} aria-hidden="true" /> You reached today&apos;s amounts,
          well done!
        </p>
      )}

      <HifzTargetCard
        dataset={dataset}
        progressByVerse={progressByVerse}
        target={settings.hifzTarget}
        todayKey={plan.dateKey}
        items={items.filter((item) => item.kind === "new")}
        onSave={(hifzTarget) => onSaveSettings({ ...settings, hifzTarget })}
      />

      {isRevisionOff ? (
        <PlanCard {...revisionCard} title="Off" />
      ) : revision.length === 0 ? (
        <PlanCard
          {...revisionCard}
          title="Nothing to revise yet"
          detail="Grade what you know by heart and it will come up here."
          action={{ label: "Grade what I know", onClick: () => navigate("/surahs") }}
        />
      ) : isRevisionDone ? (
        <PlanCard
          {...revisionCard}
          title={`${revisionStatus} done`}
          onOpenFinished={() => setIsListOpen((open) => !open)}
        >
          {pageList}
        </PlanCard>
      ) : (
        <PlanCard
          {...revisionCard}
          title={(nextRevision ?? revision[0]).title}
          detail={reasonFor((nextRevision ?? revision[0]).pageNumber)}
          progress={{
            percent: (progress.revisionPagesDone / revision.length) * 100,
            label: "Pages revised today",
          }}
          status={revisionStatus}
          aside={
            <button
              type="button"
              className="plan-toggle"
              aria-expanded={isListOpen}
              onClick={() => setIsListOpen((open) => !open)}
            >
              {isListOpen ? "Hide pages" : "See pages"}
            </button>
          }
          action={{
            label: `Revise page ${(nextRevision ?? revision[0]).pageNumber}`,
            onClick: () => navigate(`/page/${(nextRevision ?? revision[0]).pageNumber}?plan=1`),
          }}
        >
          {pageList}
        </PlanCard>
      )}

      {isReadingDone ? (
        <PlanCard
          {...readingCard}
          title={`${pagesRead} of ${pages(settings.readingPages)} done`}
          detail={`Keep reading from page ${readFrom}`}
          onOpenFinished={openReading}
        />
      ) : (
        <PlanCard
          {...readingCard}
          title={readFromSurah.nameTransliterated}
          detail={readFromNote}
          progress={
            settings.readingPages > 0
              ? {
                  percent: (progress.readingPages / settings.readingPages) * 100,
                  label: "Pages read today",
                }
              : undefined
          }
          status={
            settings.readingPages > 0
              ? `${pagesRead} of ${pages(settings.readingPages)}`
              : progress.readingPages > 0
                ? `${pages(pagesRead)} today`
                : undefined
          }
          action={{ label: `Read from page ${readFrom}`, onClick: openReading }}
        />
      )}

      {children}

      <button type="button" className="plan-log-other" onClick={() => openLog()}>
        <Plus size={17} aria-hidden="true" />
        <span>Log something else</span>
      </button>

      {editing && (
        <AmountSheet
          amount={editing}
          value={editing === "revision" ? settings.revisionPages : settings.readingPages}
          onSave={(value) => {
            onSaveSettings({
              ...settings,
              [editing === "revision" ? "revisionPages" : "readingPages"]: value,
            });
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
};
