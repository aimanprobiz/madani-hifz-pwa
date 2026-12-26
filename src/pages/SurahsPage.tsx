import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { MadaniDataset } from "../types/quran";
import type { VerseProgressRecord } from "../types/memorization";
import { computeMasteryAggregate } from "../domain/masteryRollup";
import { getVerseJuz } from "../domain/juzPages";
import { getSectionReaderPath, getSurahSection } from "../domain/quranSection";
import { usePracticeLog } from "../hooks/usePracticeLog";
import { QuranListSwitch } from "../components/QuranListSwitch";
import { ProgressListRow } from "../components/ProgressListRow";

interface SurahsPageProps {
  dataset: MadaniDataset;
  progressByVerse: Record<string, VerseProgressRecord>;
}

export const SurahsPage: React.FC<SurahsPageProps> = ({ dataset, progressByVerse }) => {
  const navigate = useNavigate();
  const { newVerses } = usePracticeLog();

  const surahItems = useMemo(() => {
    return dataset.surahs.map((surah) => {
      const keys = Array.from({ length: surah.verseCount }, (_, i) => `${surah.number}:${i + 1}`);
      const agg = computeMasteryAggregate(keys, progressByVerse, newVerses);
      return { surah, agg };
    });
  }, [dataset.surahs, progressByVerse, newVerses]);

  // The Juz' each surah starts in. One Juz' can begin inside a long surah, so a heading may cover two.
  const startJuz = useMemo(
    () => dataset.surahs.map((surah) => getVerseJuz(dataset, `${surah.number}:1`)),
    [dataset]
  );
  const getJuzHeading = (index: number) => {
    const from = startJuz[index];
    if (startJuz[index - 1] === from) return null;
    const next = startJuz.find((juz) => juz > from) ?? 31;
    return next - from > 1 ? `Juz' ${from}–${next - 1}` : `Juz' ${from}`;
  };

  return (
    <div className="progress-list">
      <QuranListSwitch active="/surahs" />
      {surahItems.map(({ surah, agg }, index) => {
        const juzHeading = getJuzHeading(index);
        return (
          <React.Fragment key={surah.number}>
            {juzHeading && <h2 className="juz-divider">{juzHeading}</h2>}
            <ProgressListRow
              number={surah.number}
              title={surah.nameTransliterated}
              meta={`${surah.verseCount} verses · Page ${surah.startPage}`}
              arabicLabel={surah.nameArabic}
              agg={agg}
              onClick={() => navigate(getSectionReaderPath(getSurahSection(dataset, surah.number)))}
            />
          </React.Fragment>
        );
      })}
    </div>
  );
};
