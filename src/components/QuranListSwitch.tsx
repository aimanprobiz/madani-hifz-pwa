import React from "react";
import { useNavigate } from "react-router-dom";

const LISTS = [
  { path: "/surahs", label: "Surahs" },
  { path: "/juz", label: "Juz'" },
];

export const QuranListSwitch: React.FC<{ active: string }> = ({ active }) => {
  const navigate = useNavigate();
  return (
    <div className="progress-switch is-wide" role="group" aria-label="Browse by">
      {LISTS.map(({ path, label }) => (
        <button
          key={path}
          type="button"
          className={active === path ? "is-on" : ""}
          aria-pressed={active === path}
          onClick={() => navigate(path, { replace: true })}
        >
          {label}
        </button>
      ))}
    </div>
  );
};
