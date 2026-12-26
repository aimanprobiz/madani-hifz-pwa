import type { DailyLogEntry } from "../types/dailyLog";
import type { VerseProgressRecord } from "../types/memorization";
import type { DailyPlan, PlanSettings, RevisionItem, RevisionReason } from "../types/plan";
import type { MadaniDataset } from "../types/quran";
import { VERSE_LINES } from "../data/verseLines";
import { parseDateKey, toLocalDateKey } from "./dailyLogRollup";
import { countPages, getVersesOfKind } from "./practiceLog";

type Progress = Record<string, VerseProgressRecord>;
type DailyLogs = Record<string, DailyLogEntry>;

export const MAX_NEW_LINES = 60;
export const MAX_REVISION_PAGES = 60;
export const MAX_READING_PAGES = 604;

export const DEFAULT_PLAN_SETTINGS: PlanSettings = {
  newLines: 5,
  revisionPages: 2,
  readingPages: 0,
  surahNumber: null,
  direction: "forward",
};

/** Days until verses at each level are due again. */
const DAYS_UNTIL_DUE: Record<RevisionReason, number> = {
  new: 1,
  weak: 1,
  ungraded: 3,
  shaky: 3,
  solid: 14,
};
const WEAKEST_FIRST: RevisionReason[] = ["new", "weak", "ungraded", "shaky", "solid"];
const isFragile = (reason: RevisionReason) => DAYS_UNTIL_DUE[reason] === 1;
/** Ungraded hifz counts as new for this many days. */
const NEW_FOR_DAYS = 7;
/** Pages that aren't due can fill a quiet day, unless they were practised this recently. */
const REST_DAYS = 2;

export function parsePlanSettings(value: unknown): PlanSettings {
  const saved = (typeof value === "object" && value !== null ? value : {}) as Partial<PlanSettings>;
  const whole = (n: unknown, max: number, fallback: number) =>
    typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max ? n : fallback;
  return {
    newLines: whole(saved.newLines, MAX_NEW_LINES, DEFAULT_PLAN_SETTINGS.newLines),
    revisionPages: whole(
      saved.revisionPages,
      MAX_REVISION_PAGES,
      DEFAULT_PLAN_SETTINGS.revisionPages
    ),
    readingPages: whole(saved.readingPages, MAX_READING_PAGES, DEFAULT_PLAN_SETTINGS.readingPages),
    surahNumber: whole(saved.surahNumber, 114, 0) || null,
    direction: saved.direction === "backward" ? "backward" : "forward",
  };
}

export function getLineSpan(verseKey: string): { first: number; last: number } {
  const [surah, verse] = verseKey.split(":").map(Number);
  const code = VERSE_LINES[surah - 1].slice((verse - 1) * 2, verse * 2);
  return { first: parseInt(code[0], 16), last: parseInt(code[1], 16) };
}

/** Different Mushaf lines these verses touch. A line shared by two verses counts once. */
export function countLines(dataset: MadaniDataset, verseKeys: Iterable<string>): number {
  const lines = new Set<string>();
  for (const key of verseKeys) {
    const { first, last } = getLineSpan(key);
    for (let line = first; line <= last; line += 1) {
      lines.add(`${dataset.verseToPage[key]}:${line}`);
    }
  }
  return lines.size;
}

function daysBetween(fromKey: string, toKey: string): number {
  return Math.round(
    (parseDateKey(toKey).getTime() - parseDateKey(fromKey).getTime()) / 86_400_000
  );
}

const isGraded = (progress: Progress, key: string) =>
  (progress[key]?.status ?? "unmemorized") !== "unmemorized";

interface LogHistory {
  /** Every verse ever logged as new hifz, with the latest day. */
  newOn: Map<string, string>;
  /** Latest day a verse was practised from memory. Plain reading doesn't count. */
  practisedOn: Map<string, string>;
}

function readHistory(logs: DailyLogs, todayKey: string): LogHistory {
  const newOn = new Map<string, string>();
  const practisedOn = new Map<string, string>();
  for (const dateKey of Object.keys(logs).sort()) {
    if (dateKey > todayKey) continue;
    const entry = logs[dateKey];
    for (const key of entry.loggedVerseKeys) {
      const kinds = entry.kinds?.[key];
      if (kinds?.includes("new")) newOn.set(key, dateKey);
      // Logs from before kinds existed have none, and count as practice
      if (!kinds?.length || kinds.some((kind) => kind !== "reading")) practisedOn.set(key, dateKey);
    }
  }
  return { newOn, practisedOn };
}

function chooseNewVerses(
  dataset: MadaniDataset,
  progress: Progress,
  { newOn }: LogHistory,
  settings: PlanSettings,
  fromEarlierToday: Set<string>
): string[] {
  if (settings.newLines === 0) return [];
  const learned = (key: string) =>
    !fromEarlierToday.has(key) && (newOn.has(key) || isGraded(progress, key));

  // Carry on after the latest new hifz
  let latest: { day: string; surah: number; verse: number } | null = null;
  for (const [key, day] of newOn) {
    if (fromEarlierToday.has(key)) continue;
    const [surah, verse] = key.split(":").map(Number);
    if (!latest || day > latest.day || (day === latest.day && surah === latest.surah && verse > latest.verse)) {
      latest = { day, surah, verse };
    }
  }

  // Without any, pick the partly memorised surah that was graded last
  let startSurah = settings.surahNumber ?? latest?.surah;
  if (!startSurah) {
    let gradedAt = "";
    for (const surah of dataset.surahs) {
      const keys = Array.from({ length: surah.verseCount }, (_, i) => `${surah.number}:${i + 1}`);
      const graded = keys.filter((key) => isGraded(progress, key));
      if (graded.length === 0 || graded.length === keys.length) continue;
      const last = graded.reduce((max, key) => {
        const at = progress[key].lastReviewedAt ?? "";
        return at > max ? at : max;
      }, "0");
      if (last > gradedAt) {
        gradedAt = last;
        startSurah = surah.number;
      }
    }
  }
  const step = settings.direction === "forward" ? 1 : -1;
  startSurah ??= step === 1 ? 1 : 114;
  const startVerse = latest?.surah === startSurah ? latest.verse + 1 : 1;

  const chosen: string[] = [];
  // The 115th round returns to verses skipped before the starting point
  for (let i = 0; i <= 114; i += 1) {
    const number = ((startSurah - 1 + step * i + 114 * 2) % 114) + 1;
    const verseCount = dataset.surahs[number - 1].verseCount;
    for (let verse = i === 0 ? startVerse : 1; verse <= verseCount; verse += 1) {
      const key = `${number}:${verse}`;
      if (learned(key) || chosen.includes(key)) continue;
      const before = countLines(dataset, chosen);
      const after = countLines(dataset, [...chosen, key]);
      // Whole verses only, so stop wherever lands closest to the daily amount
      if (chosen.length > 0 && after - settings.newLines > settings.newLines - before) return chosen;
      chosen.push(key);
      if (after >= settings.newLines) return chosen;
    }
  }
  return chosen;
}

interface Urgency {
  reason: RevisionReason;
  isDue: boolean;
  urgency: number;
}

const byUrgency = (a: Urgency, b: Urgency) =>
  Number(b.isDue) - Number(a.isDue) ||
  b.urgency - a.urgency ||
  WEAKEST_FIRST.indexOf(a.reason) - WEAKEST_FIRST.indexOf(b.reason);

function chooseRevision(
  dataset: MadaniDataset,
  progress: Progress,
  { newOn, practisedOn }: LogHistory,
  settings: PlanSettings,
  todayKey: string,
  keep: RevisionItem[],
  newVerses: Set<string>
): Pick<DailyPlan, "revision" | "dueCount"> {
  const knownByPage = new Map<number, string[]>();
  for (const page of dataset.pages) {
    for (const { verseKey } of page.verses) {
      if (newVerses.has(verseKey) || newOn.get(verseKey) === todayKey) continue;
      if (!isGraded(progress, verseKey) && !newOn.has(verseKey)) continue;
      const number = dataset.verseToPage[verseKey];
      const keys = knownByPage.get(number);
      if (keys) keys.push(verseKey);
      else knownByPage.set(number, [verseKey]);
    }
  }

  const getReason = (key: string): RevisionReason => {
    if (isGraded(progress, key)) return progress[key].status as RevisionReason;
    return daysBetween(newOn.get(key)!, todayKey) <= NEW_FOR_DAYS ? "new" : "ungraded";
  };
  const getLastPractised = (key: string) => {
    const gradedAt = progress[key]?.lastReviewedAt;
    const gradedDay = gradedAt ? toLocalDateKey(new Date(gradedAt)) : "";
    const loggedDay = practisedOn.get(key) ?? "";
    return gradedDay > loggedDay ? gradedDay : loggedDay;
  };
  /** The day by which at least half of these verses had been practised. */
  const middleDay = (days: string[]) => days.sort().reverse()[Math.ceil(days.length / 2) - 1];

  const keptPages = new Set(keep.map((item) => item.pageNumber));
  const candidates: (RevisionItem & Urgency)[] = [];
  for (const [pageNumber, verseKeys] of knownByPage) {
    if (keptPages.has(pageNumber)) continue;
    const groups = new Map<RevisionReason, string[]>();
    for (const key of verseKeys) {
      const reason = getReason(key);
      groups.set(reason, [...(groups.get(reason) ?? []), key]);
    }
    // A page comes back for whichever of its verses have waited longest for their level
    const [first] = [...groups]
      .map(([reason, keys]) => {
        const lastPractised = middleDay(keys.map(getLastPractised));
        const daysSince = lastPractised ? Math.max(0, daysBetween(lastPractised, todayKey)) : 999;
        return {
          reason,
          lastPractised: lastPractised || null,
          isDue: daysSince >= DAYS_UNTIL_DUE[reason],
          urgency: daysSince / DAYS_UNTIL_DUE[reason],
        };
      })
      .sort(byUrgency);

    const loggedDay = middleDay(verseKeys.map((key) => practisedOn.get(key) ?? ""));
    if (!first.isDue && loggedDay && daysBetween(loggedDay, todayKey) < REST_DAYS) continue;
    candidates.push({ pageNumber, verseKeys, ...first });
  }

  candidates.sort((a, b) => byUrgency(a, b) || a.pageNumber - b.pageNumber);
  // Take turns, so fragile pages never wait behind a long queue of strong ones, or the reverse
  const due = candidates.filter((c) => c.isDue);
  const fragile = due.filter((c) => isFragile(c.reason));
  const strong = due.filter((c) => !isFragile(c.reason));
  const ordered = due.flatMap((_, i) => [...fragile.slice(i, i + 1), ...strong.slice(i, i + 1)]);
  ordered.push(...candidates.filter((c) => !c.isDue));
  const added = ordered
    .slice(0, Math.max(0, settings.revisionPages - keep.length))
    .map(({ pageNumber, verseKeys, reason, lastPractised }) => ({
      pageNumber,
      verseKeys,
      reason,
      lastPractised,
    }));
  return {
    // Page order, so neighbouring pages are recited as one passage
    revision: [...keep, ...added].sort((a, b) => a.pageNumber - b.pageNumber),
    dueCount: keep.length + due.length,
  };
}

interface PlanInput {
  dataset: MadaniDataset;
  progress: Progress;
  logs: DailyLogs;
  settings: PlanSettings;
  todayKey: string;
}

/** Makes the day's plan. When amounts change mid-day, what was already done stays in it. */
export function buildDailyPlan(input: PlanInput, earlier?: DailyPlan | null): DailyPlan {
  const { dataset, progress, logs, settings, todayKey } = input;
  const history = readHistory(logs, todayKey);
  const today = earlier?.dateKey === todayKey ? earlier : null;
  const isRevised = (item: RevisionItem) =>
    item.verseKeys.every((key) => logs[todayKey]?.kinds?.[key]?.includes("revision"));

  const newVerses = chooseNewVerses(
    dataset,
    progress,
    history,
    settings,
    new Set(today?.newVerses.filter((key) => history.newOn.get(key) === todayKey))
  );
  return {
    dateKey: todayKey,
    newVerses,
    ...chooseRevision(
      dataset,
      progress,
      history,
      settings,
      todayKey,
      today?.revision.filter(isRevised) ?? [],
      new Set(newVerses)
    ),
  };
}

/** Returns the saved plan unchanged unless it's a new day or it no longer fits. */
export function refreshDailyPlan(input: PlanInput, saved: DailyPlan | null): DailyPlan {
  const { dataset, progress, logs, settings, todayKey } = input;
  if (saved?.dateKey !== todayKey) return buildDailyPlan(input);

  const history = readHistory(logs, todayKey);
  // Graded without logging any of it: these lines were already known
  const alreadyKnown =
    saved.newVerses.length > 0 &&
    saved.newVerses.every((key) => isGraded(progress, key) && !history.newOn.has(key));
  const newVerses = alreadyKnown
    ? chooseNewVerses(dataset, progress, history, settings, new Set())
    : saved.newVerses;

  // Room left, for example because more verses were graded since
  let { revision, dueCount } = saved;
  if (revision.length < settings.revisionPages) {
    const next = chooseRevision(
      dataset,
      progress,
      history,
      settings,
      todayKey,
      revision,
      new Set(newVerses)
    );
    if (next.revision.length > revision.length) ({ revision, dueCount } = next);
  }
  return newVerses === saved.newVerses && revision === saved.revision
    ? saved
    : { dateKey: todayKey, newVerses, revision, dueCount };
}

export interface PlanProgress {
  newLinesDone: number;
  newLinesTotal: number;
  revisionPagesDone: number;
  readingPages: number;
}

/** Counts everything logged today, whether or not the plan suggested it. */
export function computePlanProgress(
  dataset: MadaniDataset,
  plan: DailyPlan,
  entry: DailyLogEntry | undefined
): PlanProgress {
  const revised = getVersesOfKind(entry, "revision");
  let revisionPagesDone = 0;
  for (const { verseKeys } of plan.revision) {
    revisionPagesDone += verseKeys.filter((key) => revised.has(key)).length / verseKeys.length;
    for (const key of verseKeys) revised.delete(key);
  }
  revisionPagesDone += countPages(dataset, revised);
  return {
    newLinesDone: countLines(dataset, getVersesOfKind(entry, "new")),
    newLinesTotal: countLines(dataset, plan.newVerses),
    revisionPagesDone,
    readingPages: countPages(dataset, getVersesOfKind(entry, "reading")),
  };
}

export interface PlanPassage {
  pageNumber: number;
  surahNumber: number;
  firstVerse: number;
  lastVerse: number;
  verseKeys: string[];
}

/** Joins neighbouring verses into passages, split wherever the page or surah changes. */
export function groupPassages(dataset: MadaniDataset, verseKeys: string[]): PlanPassage[] {
  const passages: PlanPassage[] = [];
  for (const key of verseKeys) {
    const [surahNumber, verse] = key.split(":").map(Number);
    const pageNumber = dataset.verseToPage[key];
    const last = passages[passages.length - 1];
    if (
      last?.surahNumber === surahNumber &&
      last.pageNumber === pageNumber &&
      last.lastVerse === verse - 1
    ) {
      last.lastVerse = verse;
      last.verseKeys.push(key);
    } else {
      passages.push({
        pageNumber,
        surahNumber,
        firstVerse: verse,
        lastVerse: verse,
        verseKeys: [key],
      });
    }
  }
  return passages;
}

/** One part of the plan: verses on a single page to memorise or revise. */
export interface PlanItem {
  id: string;
  kind: "new" | "revision";
  pageNumber: number;
  verseKeys: string[];
  title: string;
}

export function listPlanItems(dataset: MadaniDataset, plan: DailyPlan): PlanItem[] {
  const describe = ({ surahNumber, firstVerse, lastVerse }: PlanPassage) => {
    const name = dataset.surahs[surahNumber - 1].nameTransliterated;
    return `${name} ${firstVerse}${lastVerse > firstVerse ? `–${lastVerse}` : ""}`;
  };
  const toItem = (
    kind: PlanItem["kind"],
    pageNumber: number,
    verseKeys: string[],
    title: string
  ): PlanItem => ({ id: `${kind}-${verseKeys[0]}`, kind, pageNumber, verseKeys, title });

  return [
    ...groupPassages(dataset, plan.newVerses).map((passage) =>
      toItem("new", passage.pageNumber, passage.verseKeys, describe(passage))
    ),
    ...plan.revision.map(({ pageNumber, verseKeys }) => {
      const passages = groupPassages(dataset, verseKeys);
      const title =
        passages.length > 2
          ? `${describe(passages[0])} and ${passages.length - 1} more parts`
          : passages.map(describe).join(", ");
      return toItem("revision", pageNumber, verseKeys, title);
    }),
  ];
}
