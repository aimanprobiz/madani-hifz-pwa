import React, { useEffect, useRef, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import type { PersistedAppState } from "../services/storageDb";
import { describeProgress } from "../domain/backup";
import { readLastPage, writeLastPage } from "../hooks/useLastPage";

interface ClearDataCardProps {
  state: PersistedAppState;
  onSaveBackup: () => Promise<string | null>;
  onClear: () => void;
  onUndo: (cleared: PersistedAppState) => void;
}

/** Starts a new record. Appearance and reading preferences stay as they are. */
export const ClearDataCard: React.FC<ClearDataCardProps> = ({
  state,
  onSaveBackup,
  onClear,
  onUndo,
}) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const [cleared, setCleared] = useState<{
    state: PersistedAppState;
    lastPage: number | null;
  } | null>(null);
  const [message, setMessage] = useState("");
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isConfirming || message) feedbackRef.current?.scrollIntoView({ block: "center" });
  }, [isConfirming, message]);

  const handleBackup = async () => {
    const fileName = await onSaveBackup();
    if (fileName) setMessage(`Backup made: ${fileName}`);
  };

  const handleClear = () => {
    setCleared({ state, lastPage: readLastPage() });
    onClear();
    writeLastPage(null);
    setIsConfirming(false);
    setMessage("All data cleared. You can undo this until you leave Settings.");
  };

  const handleUndo = () => {
    if (!cleared) return;
    onUndo(cleared.state);
    writeLastPage(cleared.lastPage);
    setCleared(null);
    setMessage("Undone. Your progress is back.");
  };

  return (
    <section className="card settings-card">
      <h2>Start over</h2>
      <p className="muted">
        Clear all your data on this device and begin a new record. Your Settings choices stay.
      </p>
      {!isConfirming && (
        <button
          type="button"
          className="btn is-danger"
          onClick={() => {
            setMessage("");
            setCleared(null);
            setIsConfirming(true);
          }}
        >
          <Trash2 size={17} aria-hidden="true" />
          <span>Clear all data</span>
        </button>
      )}

      <div ref={feedbackRef} className="settings-feedback">
        {isConfirming && (
          <div
            className="settings-confirm is-danger"
            role="alertdialog"
            aria-label="Clear all data?"
          >
            <strong>Clear all data on this device?</strong>
            <span>You have {describeProgress(state)}.</span>
            <span>
              This removes every grade, note and log, your streak, your reading bookmark, your
              hifz target and your daily amounts. To keep a copy, save a backup first.
            </span>
            <button type="button" className="btn" onClick={handleBackup}>
              <Download size={17} aria-hidden="true" />
              <span>Save backup first</span>
            </button>
            <div className="settings-options">
              <button
                type="button"
                className="btn"
                autoFocus
                onClick={() => {
                  setIsConfirming(false);
                  setMessage("");
                }}
              >
                Cancel
              </button>
              <button type="button" className="btn is-danger is-filled" onClick={handleClear}>
                Clear all
              </button>
            </div>
          </div>
        )}
        {message && (
          <div className="settings-message" role="status">
            <span>{message}</span>
            {cleared && (
              <button type="button" className="btn" onClick={handleUndo}>
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
