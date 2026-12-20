import React from "react";

interface ProgressBarProps {
  percent: number;
  colorHex: string;
  height?: number;
  ariaLabel?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  percent,
  colorHex,
  height = 8,
  ariaLabel = "Mastery progress",
}) => {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{
        width: "100%",
        height: `${height}px`,
        borderRadius: "999px",
        backgroundColor: "var(--bg-surface-alt)",
        overflow: "hidden",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <div
        style={{
          width: `${clamped}%`,
          height: "100%",
          backgroundColor: colorHex,
          transition: "width 200ms ease, background-color 200ms ease",
        }}
      />
    </div>
  );
};
