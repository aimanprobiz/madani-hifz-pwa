import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { MadaniDataset } from "../types/quran";
import type { DailyLogEntry } from "../types/dailyLog";
import type { VerseProgressRecord } from "../types/memorization";
import { getJuzSection, getSectionReaderPath } from "../domain/quranSection";
import { formatOneDecimal } from "../domain/pageMastery";
import {
  buildQuranMap,
  type MapJuz,
  type MapPage,
  type PageRecency,
} from "../domain/progressStats";

interface QuranMapProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
  dailyLogsByDate: Record<string, DailyLogEntry>;
  todayKey: string;
}

type MapMode = "strength" | "recency";

const MODES: { id: MapMode; label: string }[] = [
  { id: "strength", label: "How well I know it" },
  { id: "recency", label: "Last recited" },
];

const LEGENDS: Record<MapMode, { id: string; label: string }[]> = {
  strength: [
    { id: "solid", label: "Solid" },
    { id: "shaky", label: "Shaky" },
    { id: "weak", label: "Weak" },
    { id: "ungraded", label: "New" },
    { id: "none", label: "Not memorised" },
  ],
  recency: [
    { id: "week", label: "Last 7 days" },
    { id: "month", label: "8–30 days ago" },
    { id: "older", label: "Longer ago" },
    { id: "never", label: "Never logged" },
  ],
};

/** Fills a square from the bottom with the page's mix of grades. */
function strengthFill(page: MapPage): React.CSSProperties | undefined {
  const { solid, shaky, weak } = page;
  if (solid + shaky + weak + page.new === 0) return undefined;
  const stops: string[] = [];
  let from = 0;
  for (const [color, share] of [
    ["--mastery-solid", solid],
    ["--mastery-shaky", shaky],
    ["--mastery-weak", weak],
    ["--mastery-new", page.new],
    ["--map-empty", 1],
  ] as const) {
    const to = Math.min(100, from + share * 100);
    if (to > from) stops.push(`var(${color}) ${from}% ${to}%`);
    from = to;
  }
  return { background: `linear-gradient(to top, ${stops.join(", ")})` };
}

function describeJuz({ mastery, pages }: MapJuz, mode: MapMode): string {
  if (mode === "recency") {
    const count = (id: PageRecency) => pages.filter((p) => p.recency === id).length;
    return LEGENDS.recency
      .filter(({ id }) => count(id as PageRecency) > 0)
      .map(({ id, label }) => `${label}: ${count(id as PageRecency)}`)
      .join(" · ");
  }
  if (mastery.memorizedPages === 0) return "Not memorised yet";
  const levels = [
    ["solid", mastery.solidPages],
    ["shaky", mastery.shakyPages],
    ["weak", mastery.weakPages],
    ["new", mastery.newPages],
  ] as const;
  return `${formatOneDecimal(mastery.memorizedPages)} of ${mastery.totalPages} pages memorised: ${levels
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${formatOneDecimal(n)} ${label}`)
    .join(", ")}`;
}

export const QuranMap: React.FC<QuranMapProps> = ({
  dataset,
  progressByVerse,
  dailyLogsByDate,
  todayKey,
}) => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<MapMode>("strength");
  const [openJuz, setOpenJuz] = useState<number | null>(null);

  const { rows, neglectedPages: neglected } = useMemo(
    () => buildQuranMap(dataset, progressByVerse, dailyLogsByDate, todayKey),
    [dataset, progressByVerse, dailyLogsByDate, todayKey]
  );

  return (
    <>
      <p className="muted progress-note">
        Each row is a Juz&apos;, each square a page. Tap a row for details.
      </p>
      <div className="progress-switch is-wide" role="group" aria-label="What the map shows">
        {MODES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={mode === id ? "is-on" : ""}
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="map-legend">
        {LEGENDS[mode].map(({ id, label }) => (
          <span key={id}>
            <span className={`map-cell is-${id}`} />
            {label}
          </span>
        ))}
      </div>
      {mode === "recency" && neglected > 0 && (
        <p className="progress-note">
          <strong>
            {neglected} memorised {neglected === 1 ? "page has" : "pages have"}
          </strong>{" "}
          no log in the last 30 days.
        </p>
      )}

      <div className="map-rows">
        {rows.map((juz) => {
          const isOpen = openJuz === juz.juzNumber;
          const description = describeJuz(juz, mode);
          return (
            <React.Fragment key={juz.juzNumber}>
              <button
                type="button"
                className={`map-row ${isOpen ? "is-open" : ""}`}
                aria-expanded={isOpen}
                aria-label={`Juz' ${juz.juzNumber}. ${description}`}
                onClick={() => setOpenJuz(isOpen ? null : juz.juzNumber)}
              >
                <span className="map-number">{juz.juzNumber}</span>
                {juz.pages.map((page) => (
                  <span
                    key={page.pageNumber}
                    className={`map-cell ${mode === "recency" ? `is-${page.recency}` : ""}`}
                    style={mode === "strength" ? strengthFill(page) : undefined}
                  />
                ))}
              </button>
              {isOpen && (
                <div className="map-detail">
                  <span>{description}</span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      navigate(getSectionReaderPath(getJuzSection(dataset, juz.juzNumber)))
                    }
                  >
                    <span>Open Juz&apos; {juz.juzNumber}</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
};
