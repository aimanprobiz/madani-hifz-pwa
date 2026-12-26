import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import {
  filterByNumber,
  isNumberSearch,
  matchesSurahName,
  normalizeSearch,
} from "../domain/listSearch";
import { QuranListSwitch } from "../components/QuranListSwitch";
import { ListSearch } from "../components/ListSearch";
import { ProgressListRow } from "../components/ProgressListRow";

interface SurahsPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
}

export const SurahsPage: React.FC<SurahsPageProps> = ({ dataset, progressByVerse }) => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const surahItems = useMemo(() => {
    return dataset.surahs.map((surah) => {
      const keys = Array.from({ length: surah.verseCount }, (_, i) => `${surah.number}:${i + 1}`);
      const agg = computeMasteryAggregate(keys, progressByVerse);
      return { surah, agg };
    });
  }, [dataset.surahs, progressByVerse]);

  const visibleItems = useMemo(() => {
    const query = normalizeSearch(search);
    if (!query) return surahItems;
    if (isNumberSearch(query)) return filterByNumber(surahItems, query, (i) => i.surah.number);
    return surahItems.filter(({ surah }) => matchesSurahName(surah, query));
  }, [surahItems, search]);

  return (
    <div className="progress-list">
      <QuranListSwitch active="/surahs" />
      <ListSearch
        value={search}
        placeholder="Surah name, number or page"
        resultCount={visibleItems.length}
        onChange={setSearch}
      />
      {visibleItems.map(({ surah, agg }) => (
        <ProgressListRow
          key={surah.number}
          number={surah.number}
          title={surah.nameTransliterated}
          meta={`${surah.verseCount} verses · Page ${surah.startPage}`}
          arabicLabel={surah.nameArabic}
          agg={agg}
          onClick={() => navigate(`/surah/${surah.number}`)}
        />
      ))}
    </div>
  );
};
