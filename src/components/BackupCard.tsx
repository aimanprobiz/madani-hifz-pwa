import React, { useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import type { PersistedAppState } from "../services/storageDb";
import { parseBackup, summarizeState } from "../domain/backup";
import { toLocalDateKey } from "../domain/dailyLogRollup";

interface BackupCardProps {
  state: PersistedAppState;
  onRestore: (state: PersistedAppState) => void;
}

const LAST_BACKUP_KEY = "madani-hifz-last-backup";

function readLastBackup(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

function describe(state: PersistedAppState): string {
  const { gradedVerses, loggedDays } = summarizeState(state);
  return `${gradedVerses} ${gradedVerses === 1 ? "verse" : "verses"} graded and ${loggedDays} ${
    loggedDays === 1 ? "day" : "days"
  } logged`;
}

/** Returns false when the person closes the share menu without saving. */
async function saveFile(file: File): Promise<boolean> {
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
      // Sharing is blocked here, so download instead
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

export const BackupCard: React.FC<BackupCardProps> = ({ state, onRestore }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lastBackup, setLastBackup] = useState(readLastBackup);
  const [pasted, setPasted] = useState("");
  const [pending, setPending] = useState<PersistedAppState | null>(null);
  const [replaced, setReplaced] = useState<PersistedAppState | null>(null);
  const [message, setMessage] = useState("");
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pending || message) feedbackRef.current?.scrollIntoView({ block: "center" });
  }, [pending, message]);

  const handleSave = async () => {
    const today = toLocalDateKey();
    const file = new File([JSON.stringify(state, null, 2)], `hifz-backup-${today}.json`, {
      type: "application/json",
    });
    if (!(await saveFile(file))) return;
    try {
      localStorage.setItem(LAST_BACKUP_KEY, today);
    } catch {
      // The date is only a reminder
    }
    setLastBackup(today);
    setMessage(`Backup made: ${file.name}`);
  };

  const review = (raw: string) => {
    const result = parseBackup(raw);
    setReplaced(null);
    setPending(result.ok ? result.state : null);
    setMessage(result.ok ? "" : result.message);
  };

  const handleRestore = () => {
    if (!pending) return;
    setReplaced(state);
    onRestore(pending);
    setPending(null);
    setPasted("");
    setMessage("Backup restored.");
  };

  const handleUndo = () => {
    if (!replaced) return;
    onRestore(replaced);
    setReplaced(null);
    setMessage("Undone. Your earlier progress is back.");
  };

  return (
    <section className="card settings-card">
      <h2>Backup</h2>
      <p className="muted">
        Your progress is saved only on this device. Keep a backup file somewhere safe, or use it to
        move to another phone.
      </p>
      <p>
        {describe(state)}
        <br />
        <span className="muted">
          Last backup:{" "}
          {lastBackup
            ? new Date(`${lastBackup}T00:00:00`).toLocaleDateString(undefined, {
                dateStyle: "medium",
              })
            : "never"}
        </span>
      </p>

      <div className="settings-options">
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          <Download size={17} aria-hidden="true" />
          <span>Save backup</span>
        </button>
        <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
          <Upload size={17} aria-hidden="true" />
          <span>Restore</span>
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json,text/plain"
        hidden
        aria-label="Choose a backup file"
        onChange={async (e) => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          if (file) review(await file.text());
          input.value = "";
        }}
      />

      <div ref={feedbackRef} className="settings-feedback">
        {pending && (
          <div className="settings-confirm" role="alertdialog" aria-label="Replace progress?">
            <strong>Replace the progress on this device?</strong>
            <span>In the backup: {describe(pending)}</span>
            <span>On this device: {describe(state)}</span>
            <div className="settings-options">
              <button type="button" className="btn" onClick={() => setPending(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleRestore}>
                Replace
              </button>
            </div>
          </div>
        )}

        {message && (
          <div className="settings-message" role="status">
            <span>{message}</span>
            {replaced && (
              <button type="button" className="btn" onClick={handleUndo}>
                Undo
              </button>
            )}
          </div>
        )}
      </div>

      <details>
        <summary>Restore from copied text</summary>
        <textarea
          rows={3}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder="Paste a backup you copied before"
          aria-label="Copied backup text"
        />
        <button
          type="button"
          className="btn"
          disabled={!pasted.trim()}
          onClick={() => review(pasted)}
        >
          Check backup
        </button>
      </details>
    </section>
  );
};
