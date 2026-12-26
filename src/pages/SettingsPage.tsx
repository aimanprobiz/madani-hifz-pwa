import React from "react";
import type { LucideIcon } from "lucide-react";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";
import type { ArabicScriptMode, AyatVisibilityMode } from "../types/memorization";
import type { PersistedAppState } from "../services/storageDb";
import { BackupCard } from "../components/BackupCard";

interface SettingsPageProps {
  state: PersistedAppState;
  onToggleTheme: () => void;
  onChangeAyatVisibility: (mode: AyatVisibilityMode) => void;
  onChangeArabicScriptMode: (mode: ArabicScriptMode) => void;
  onRestore: (state: PersistedAppState) => void;
}

interface ChoiceCardProps<T extends string> {
  title: string;
  description?: string;
  value: T;
  options: { id: T; label: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
}

function ChoiceCard<T extends string>({
  title,
  description,
  value,
  options,
  onChange,
}: ChoiceCardProps<T>) {
  return (
    <section className="card settings-card">
      <h2>{title}</h2>
      {description && <p className="muted">{description}</p>}
      <div className="settings-options">
        {options.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`btn ${value === id ? "is-on" : ""}`}
            aria-pressed={value === id}
            onClick={() => value !== id && onChange(id)}
          >
            {Icon && <Icon size={17} aria-hidden="true" />}
            <span>{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  state,
  onToggleTheme,
  onChangeAyatVisibility,
  onChangeArabicScriptMode,
  onRestore,
}) => (
  <div className="settings-page">
    <h1>Settings</h1>
    <ChoiceCard
      title="Appearance"
      value={state.theme}
      options={[
        { id: "light", label: "Light", icon: Sun },
        { id: "dark", label: "Dark", icon: Moon },
      ]}
      onChange={onToggleTheme}
    />
    <ChoiceCard
      title="When you open a verse"
      description="Hide the Arabic to test yourself first, or show it straight away."
      value={state.defaultAyatVisibility}
      options={[
        { id: "hidden", label: "Hide Arabic", icon: EyeOff },
        { id: "revealed", label: "Show Arabic", icon: Eye },
      ]}
      onChange={onChangeAyatVisibility}
    />
    <ChoiceCard
      title="Arabic script"
      description="Uthmani is the script of the printed Mushaf. Simple uses everyday Arabic spelling."
      value={state.arabicScriptMode}
      options={[
        { id: "uthmani", label: "Uthmani" },
        { id: "imlaei", label: "Simple" },
      ]}
      onChange={onChangeArabicScriptMode}
    />
    <BackupCard state={state} onRestore={onRestore} />
  </div>
);
