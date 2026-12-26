import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MadaniDataset } from "../types/quran";

export interface PageSpan {
  first: number;
  last: number;
}

interface PageRangePickerProps {
  dataset: MadaniDataset;
  value: PageSpan;
  /** What the chosen pages hold, such as "Al-Mulk 1 to Al-Qalam 16". */
  contents: string;
  onChange: (value: PageSpan) => void;
}

/**
 * Works like choosing dates on a calendar: tap a box to open the pages, one Juz' at a time,
 * then tap the first page and the last. Choosing the last one closes them again.
 */
export const PageRangePicker: React.FC<PageRangePickerProps> = ({
  dataset,
  value,
  contents,
  onChange,
}) => {
  const getJuz = (pageNumber: number) => dataset.pages[pageNumber - 1].juzNumbers[0];
  const [juz, setJuz] = useState(() => getJuz(value.first));
  const [picking, setPicking] = useState<keyof PageSpan | null>(null);

  const juzList = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const pages = dataset.pages.filter((page) => page.juzNumbers.includes(i + 1));
        const verses = pages.flatMap((page) => page.verses.filter((v) => v.juzNumber === i + 1));
        const nameOf = (surahNumber: number) => dataset.surahs[surahNumber - 1].nameTransliterated;
        const start = nameOf(verses[0].surahNumber);
        const end = nameOf(verses[verses.length - 1].surahNumber);
        return {
          number: i + 1,
          pageNumbers: pages.map((page) => page.pageNumber),
          label: `Juz' ${i + 1} · ${start === end ? start : `${start} to ${end}`}`,
        };
      }),
    [dataset]
  );

  const pick = (pageNumber: number) => {
    if (picking === "last" && pageNumber >= value.first) {
      onChange({ first: value.first, last: pageNumber });
      setPicking(null);
    } else {
      onChange({ first: pageNumber, last: pageNumber });
      setPicking("last");
    }
  };

  const end = (id: keyof PageSpan, label: string) => (
    <button
      type="button"
      className={`btn page-picker-end ${picking === id ? "is-on" : ""}`}
      aria-expanded={picking === id}
      onClick={() => {
        setPicking(picking === id ? null : id);
        setJuz(getJuz(value[id]));
      }}
    >
      <span>{label}</span>
      <strong>{value[id]}</strong>
    </button>
  );

  return (
    <div className="page-picker">
      <div className="log-choices">
        {end("first", "From page")}
        {end("last", "To page")}
      </div>

      {picking && (
        <>
          <div className="page-picker-juz">
            <button
              type="button"
              className="btn"
              aria-label="Previous Juz'"
              disabled={juz === 1}
              onClick={() => setJuz(juz - 1)}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <select
              className="log-select"
              aria-label="Juz' to choose pages from"
              value={juz}
              onChange={(e) => setJuz(Number(e.target.value))}
            >
              {juzList.map(({ number, label }) => (
                <option key={number} value={number}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn"
              aria-label="Next Juz'"
              disabled={juz === 30}
              onClick={() => setJuz(juz + 1)}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="page-picker-grid" role="group" aria-label={`Pages in Juz' ${juz}`}>
            {juzList[juz - 1].pageNumbers.map((pageNumber) => {
              const isEnd = pageNumber === value.first || pageNumber === value.last;
              const isChosen = pageNumber >= value.first && pageNumber <= value.last;
              return (
                <button
                  key={pageNumber}
                  type="button"
                  className={isEnd ? "is-end" : isChosen ? "is-between" : ""}
                  aria-label={`Page ${pageNumber}`}
                  aria-pressed={isChosen}
                  onClick={() => pick(pageNumber)}
                >
                  {pageNumber}
                </button>
              );
            })}
          </div>
        </>
      )}

      <p className="page-picker-contents">
        <strong>{contents}</strong>
        {picking && (
          <span className="muted">
            {picking === "first" ? "Tap the first page." : "Now tap the last page."}
          </span>
        )}
      </p>
    </div>
  );
};
