import type { MasteryAggregate, MasteryLevel, VerseProgressRecord } from "../types/memorization";

const GRADED_WEIGHT: Record<"weak" | "shaky" | "solid", number> = {
  weak: 0,
  shaky: 0.5,
  solid: 1,
};

function interpolateRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped);
  return `rgb(${r}, ${g}, ${bl})`;
}

export function masteryScoreToColor(score: number, hasMemorizedVerses: boolean): {
  colorHex: string;
  softBgHex: string;
  borderHex: string;
  label: string;
} {
  if (!hasMemorizedVerses) {
    return {
      colorHex: "var(--mastery-unmem-text)",
      softBgHex: "var(--mastery-unmem-bg)",
      borderHex: "var(--mastery-unmem-border)",
      label: "Not Started",
    };
  }

  const red: [number, number, number] = [208, 58, 48];
  const amber: [number, number, number] = [205, 128, 23];
  const green: [number, number, number] = [43, 138, 75];

  const activeHex =
    score < 0.5
      ? interpolateRgb(red, amber, score / 0.5)
      : interpolateRgb(amber, green, (score - 0.5) / 0.5);

  const label =
    score >= 0.82 ? "Solid" : score >= 0.35 ? "Shaky" : "Weak";

  return {
    colorHex: activeHex,
    softBgHex: "color-mix(in srgb, " + activeHex + " 14%, transparent)",
    borderHex: activeHex,
    label,
  };
}

export function computeMasteryAggregate(
  verseKeys: string[],
  progressByVerse: Record<string, VerseProgressRecord>,
  newVerses: Set<string>
): MasteryAggregate {
  const totalVerses = verseKeys.length;
  if (totalVerses === 0) {
    const neutral = masteryScoreToColor(0, false);
    return {
      totalVerses: 0,
      memorizedCount: 0,
      gradedCount: 0,
      newCount: 0,
      unmemorizedCount: 0,
      weakCount: 0,
      shakyCount: 0,
      solidCount: 0,
      completionPercent: 0,
      strengthScore: 0,
      ...neutral,
    };
  }

  let gradedCount = 0;
  let newCount = 0;
  let weakCount = 0;
  let shakyCount = 0;
  let solidCount = 0;
  let memorizedStrengthSum = 0;

  for (const key of verseKeys) {
    const rec = progressByVerse[key];
    const status: MasteryLevel = rec?.status ?? "unmemorized";
    if (status === "weak") {
      gradedCount += 1;
      weakCount += 1;
      memorizedStrengthSum += GRADED_WEIGHT.weak;
    } else if (status === "shaky") {
      gradedCount += 1;
      shakyCount += 1;
      memorizedStrengthSum += GRADED_WEIGHT.shaky;
    } else if (status === "solid") {
      gradedCount += 1;
      solidCount += 1;
      memorizedStrengthSum += GRADED_WEIGHT.solid;
    } else if (newVerses.has(key)) {
      newCount += 1;
    }
  }

  const memorizedCount = gradedCount + newCount;
  const unmemorizedCount = totalVerses - memorizedCount;
  const completionPercent = Math.round((memorizedCount / totalVerses) * 100);
  const strengthScore =
    gradedCount > 0 ? Number((memorizedStrengthSum / gradedCount).toFixed(4)) : 0;
  const palette = {
    ...masteryScoreToColor(strengthScore, gradedCount > 0),
    ...(gradedCount === 0 && newCount > 0 ? { colorHex: "var(--mastery-new)", label: "New" } : {}),
  };

  return {
    totalVerses,
    memorizedCount,
    gradedCount,
    newCount,
    unmemorizedCount,
    weakCount,
    shakyCount,
    solidCount,
    completionPercent,
    strengthScore,
    ...palette,
  };
}
