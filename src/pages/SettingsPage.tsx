import React, { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";
import type { AyatVisibilityMode, MushafScript } from "../types/memorization";
import type { PersistedAppState } from "../services/storageDb";
import { readLastBackup, saveBackup } from "../services/backupFile";
import { BackupCard } from "../components/BackupCard";
import { ClearDataCard } from "../components/ClearDataCard";
import { ScriptSample } from "../components/ScriptSample";

interface SettingsPageProps {
  state: PersistedAppState;
  onToggleTheme: () => void;
  onChangeAyatVisibility: (mode: AyatVisibilityMode) => void;
  onChangeArabicScriptMode: (mode: MushafScript) => void;
  onRestore: (state: PersistedAppState) => void;
  onClearData: () => void;
  onUndoClear: (cleared: PersistedAppState) => void;
}

const SCRIPT_NOTES: Record<MushafScript, string> = {
  uthmani: "Clear Uthmani letters. The lightest to download.",
  "print-1441":
    "The lettering of the 1441 Madinah Mushaf. New pages need internet the first time, and download about 0.8 MB for every 13 pages (37 MB for the whole Quran). Single verses still use Standard.",
  imlaei: "Everyday Arabic spelling.",
};

interface ChoiceCardProps<T extends string> {
  title: string;
  description?: string;
  value: T;
  options: { id: T; label: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
  /** Shown under the choices. */
  children?: React.ReactNode;
}

function ChoiceCard<T extends string>({
  title,
  description,
  value,
  options,
  onChange,
  children,
}: ChoiceCardProps<T>) {
  return (
    <section className="card settings-card">
      <h2>{title}</h2>
      {description && <p className="muted">{description}</p>}
      <div className={`settings-options ${options.length === 3 ? "is-three" : ""}`}>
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
      {children}
    </section>
  );
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  state,
  onToggleTheme,
  onChangeAyatVisibility,
  onChangeArabicScriptMode,
  onRestore,
  onClearData,
  onUndoClear,
}) => {
  const [lastBackup, setLastBackup] = useState(readLastBackup);
  const handleSaveBackup = async () => {
    const fileName = await saveBackup(state);
    if (fileName) setLastBackup(readLastBackup());
    return fileName;
  };

  return (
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
        title="Mushaf script"
        description={SCRIPT_NOTES[state.arabicScriptMode]}
        value={state.arabicScriptMode}
        options={[
          { id: "uthmani", label: "Standard" },
          { id: "print-1441", label: "1441 print" },
          { id: "imlaei", label: "Simple" },
        ]}
        onChange={onChangeArabicScriptMode}
      >
        <ScriptSample script={state.arabicScriptMode} />
      </ChoiceCard>
      <BackupCard
        state={state}
        lastBackup={lastBackup}
        onSaveBackup={handleSaveBackup}
        onRestore={onRestore}
      />
      <ClearDataCard
        state={state}
        onSaveBackup={handleSaveBackup}
        onClear={onClearData}
        onUndo={onUndoClear}
      />
    </div>
  );
};
