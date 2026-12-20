import React, { useState } from "react";
import { Database, Download, Eye, EyeOff, Moon, Sun, Upload } from "lucide-react";
import type {
  AppThemeMode,
  ArabicScriptMode,
  AyatVisibilityMode,
} from "../types/memorization";
import { createFutureDatabaseSyncAdapter } from "../services/syncAdapter";

interface SettingsPageProps {
  theme: AppThemeMode;
  defaultAyatVisibility: AyatVisibilityMode;
  arabicScriptMode: ArabicScriptMode;
  remoteSyncEndpoint: string;
  onToggleTheme: () => void;
  onChangeAyatVisibility: (mode: AyatVisibilityMode) => void;
  onChangeArabicScriptMode: (mode: ArabicScriptMode) => void;
  onUpdateRemoteEndpoint: (url: string) => void;
  onExportJson: () => string;
  onImportJson: (rawJson: string) => { ok: boolean; message: string };
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  theme,
  defaultAyatVisibility,
  arabicScriptMode,
  remoteSyncEndpoint,
  onToggleTheme,
  onChangeAyatVisibility,
  onChangeArabicScriptMode,
  onUpdateRemoteEndpoint,
  onExportJson,
  onImportJson,
}) => {
  const [endpointDraft, setEndpointDraft] = useState(remoteSyncEndpoint);
  const [backupJson, setBackupJson] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Settings</h1>
        <div style={{ fontSize: "12px" }} className="muted">
          Appearance, Ayat recall preference, offline backup &amp; future DB sync
        </div>
      </div>

      {statusMessage && (
        <div className="card" style={{ borderColor: "var(--accent-primary)" }}>
          <div style={{ fontSize: "13px", fontWeight: 600 }}>{statusMessage}</div>
        </div>
      )}

      <div className="card">
        <div className="row-between">
          <div>
            <div style={{ fontSize: "14px", fontWeight: 700 }}>Appearance Mode</div>
            <div style={{ fontSize: "12px" }} className="muted">
              Current: {theme === "light" ? "Bright Light Mode" : "Dark Mode"}
            </div>
          </div>

          <button type="button" className="btn btn-primary" onClick={onToggleTheme}>
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            <span>{theme === "light" ? "Switch to Dark" : "Switch to Light"}</span>
          </button>
        </div>
      </div>

      <div className="card">
        <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "4px" }}>
          Ayat Sheet Default State
        </div>
        <p style={{ margin: "0 0 10px", fontSize: "12px" }} className="muted">
          Choose whether Arabic text starts hidden for recall or already revealed when opening a verse.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
          <button
            type="button"
            className={`btn ${defaultAyatVisibility === "hidden" ? "btn-primary" : ""}`}
            style={{ fontSize: "12px" }}
            aria-pressed={defaultAyatVisibility === "hidden"}
            onClick={() => {
              onChangeAyatVisibility("hidden");
              setStatusMessage("Ayat default set to Hidden (tap Reveal Ayat in sheet).");
            }}
          >
            <EyeOff size={15} />
            <span>Hidden</span>
          </button>

          <button
            type="button"
            className={`btn ${defaultAyatVisibility === "revealed" ? "btn-primary" : ""}`}
            style={{ fontSize: "12px" }}
            aria-pressed={defaultAyatVisibility === "revealed"}
            onClick={() => {
              onChangeAyatVisibility("revealed");
              setStatusMessage("Ayat default set to Revealed when opening a verse.");
            }}
          >
            <Eye size={15} />
            <span>Revealed</span>
          </button>
        </div>
      </div>

      <div className="card">
        <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "4px" }}>
          Arabic Script Preference
        </div>
        <p style={{ margin: "0 0 10px", fontSize: "12px" }} className="muted">
          Default script requested from quran.com when revealing verses.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
          <button
            type="button"
            className={`btn ${arabicScriptMode === "uthmani" ? "btn-primary" : ""}`}
            style={{ fontSize: "12px" }}
            aria-pressed={arabicScriptMode === "uthmani"}
            onClick={() => {
              onChangeArabicScriptMode("uthmani");
              setStatusMessage("Arabic script set to Uthmani.");
            }}
          >
            Uthmani
          </button>
          <button
            type="button"
            className={`btn ${arabicScriptMode === "imlaei" ? "btn-primary" : ""}`}
            style={{ fontSize: "12px" }}
            aria-pressed={arabicScriptMode === "imlaei"}
            onClick={() => {
              onChangeArabicScriptMode("imlaei");
              setStatusMessage("Arabic script set to Simple (Imlaei).");
            }}
          >
            Simple (Imlaei)
          </button>
        </div>
      </div>

      <div className="card">
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontWeight: 700,
            fontSize: "14px",
            marginBottom: "8px",
          }}
        >
          <Database size={16} style={{ color: "var(--accent-primary)" }} />
          <span>Future Database Sync Hook</span>
        </div>
        <p style={{ margin: "0 0 8px", fontSize: "12px" }} className="muted">
          App runs 100% offline locally. Save a future database or API endpoint here for later sync wiring.
        </p>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            type="url"
            value={endpointDraft}
            onChange={(e) => setEndpointDraft(e.target.value)}
            placeholder="https://api.example.com/hifz-sync"
            style={{
              flex: 1,
              minWidth: "200px",
              minHeight: "40px",
              borderRadius: "10px",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface-alt)",
              color: "var(--text-primary)",
              padding: "6px 10px",
              fontSize: "12px",
            }}
          />
          <button
            type="button"
            className="btn"
            onClick={() => {
              onUpdateRemoteEndpoint(endpointDraft);
              setStatusMessage("Saved future sync endpoint configuration.");
            }}
          >
            Save
          </button>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const adapter = createFutureDatabaseSyncAdapter(endpointDraft);
              const res = await adapter.testRemoteConnection?.(endpointDraft);
              setStatusMessage(res?.message ?? "Sync adapter ready.");
            }}
          >
            Test
          </button>
        </div>
      </div>

      <div className="card">
        <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "8px" }}>
          Offline JSON Backup &amp; Restore
        </div>
        <div style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
          <button
            type="button"
            className="btn"
            style={{ fontSize: "12px" }}
            onClick={() => {
              const exported = onExportJson();
              setBackupJson(exported);
              setStatusMessage("Exported local state snapshot below.");
            }}
          >
            <Download size={14} />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            className="btn"
            style={{ fontSize: "12px" }}
            onClick={() => {
              const res = onImportJson(backupJson);
              setStatusMessage(res.message);
            }}
          >
            <Upload size={14} />
            <span>Import JSON</span>
          </button>
        </div>
        <textarea
          rows={3}
          value={backupJson}
          onChange={(e) => setBackupJson(e.target.value)}
          placeholder="Paste exported JSON here to restore..."
          style={{
            width: "100%",
            borderRadius: "10px",
            border: "1px solid var(--border-subtle)",
            background: "var(--bg-surface-alt)",
            color: "var(--text-primary)",
            padding: "8px 10px",
            fontSize: "11px",
          }}
        />
      </div>
    </div>
  );
};