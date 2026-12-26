import React, { useMemo, useState } from "react";
import { BookMarked, Eye, Plus, Sparkles } from "lucide-react";
import type { SurahInfo } from "../types/quran";
import type { DailyLogActivityEntry, DailyLogActivityKind } from "../types/dailyLog";
import type { MasteryLevel, VerseProgressRecord } from "../types/memorization";
import { expandSurahRangeKeys, summarizeActivitiesByKind } from "../domain/sessionLogger";

interface SessionRangeLoggerProps {
  dateKey: string;
  surahs: SurahInfo[];
  activities: DailyLogActivityEntry[];
  progressByVerse: Record<string, VerseProgressRecord>;
  onAddActivity: (params: {
    surahNumber: number;
    startVerse: number;
    endVerse: number;
    kind: DailyLogActivityKind;
  }) => void;
  onInspectVerse: (verseKey: string) => void;
}

const KIND_META: Record<DailyLogActivityKind, { label: string; hint: string }> = {
  "new-hifz": { label: "New Hifz", hint: "Memorized today" },
  murajaah: { label: "Muraja'ah", hint: "Revision pass" },
  "tilawah-prep": { label: "Tilawah / Prep", hint: "Unmemorized OK" },
};

export const SessionRangeLogger: React.FC<SessionRangeLoggerProps> = ({
  dateKey,
  surahs,
  activities,
  progressByVerse,
  onAddActivity,
  onInspectVerse,
}) => {
  const [surahNumber, setSurahNumber] = useState<number>(67);
  const [startVerse, setStartVerse] = useState<number>(1);
  const [endVerse, setEndVerse] = useState<number>(5);
  const [kind, setKind] = useState<DailyLogActivityKind>("tilawah-prep");

  const activeSurah = useMemo(
    () => surahs.find((s) => s.number === surahNumber) ?? surahs[0],
    [surahs, surahNumber]
  );

  const preview = useMemo(() => {
    if (!activeSurah) return { startVerse: 1, endVerse: 1, verseKeys: [] as string[] };
    return expandSurahRangeKeys(activeSurah, startVerse, endVerse);
  }, [activeSurah, startVerse, endVerse]);

  const counts = useMemo(() => summarizeActivitiesByKind(activities), [activities]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSurah || preview.verseKeys.length === 0) return;
    onAddActivity({
      surahNumber: activeSurah.number,
      startVerse: preview.startVerse,
      endVerse: preview.endVerse,
      kind,
    });
  };

  return (
    <div className="card session-logger-card" data-no-tab-swipe="true">
      <div className="row-between" style={{ marginBottom: "10px" }}>
        <div>
          <div style={{ fontSize: "14px", fontWeight: 700 }}>Session Range Log · {dateKey}</div>
          <div style={{ fontSize: "12px" }} className="muted">
            Log tilawah or prep on unmemorized verses without changing mastery grades.
          </div>
        </div>
        <span className="pill">{activities.length} entries</span>
      </div>

      <div className="session-kind-pills" style={{ marginBottom: "10px" }}>
        {(Object.keys(KIND_META) as DailyLogActivityKind[]).map((k) => (
          <button
            key={k}
            type="button"
            className={`btn session-kind-btn ${kind === k ? "btn-primary" : ""}`}
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
          >
            <span>{KIND_META[k].label}</span>
            <small>{counts[k]}v</small>
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="session-range-form">
        <select
          aria-label="Surah for session log"
          value={surahNumber}
          onChange={(e) => {
            const nextNum = Number(e.target.value);
            setSurahNumber(nextNum);
            setStartVerse(1);
            setEndVerse(5);
          }}
          className="session-input"
        >
          {surahs.map((s) => (
            <option key={s.number} value={s.number}>
              {s.number}. {s.nameTransliterated} ({s.verseCount}v)
            </option>
          ))}
        </select>

        <div className="session-range-inputs">
          <label className="session-num-label">
            <span>From</span>
            <input
              type="number"
              min={1}
              max={activeSurah?.verseCount ?? 286}
              value={startVerse}
              onChange={(e) => setStartVerse(Number(e.target.value) || 1)}
              className="session-input"
            />
          </label>
          <label className="session-num-label">
            <span>To</span>
            <input
              type="number"
              min={preview.startVerse}
              max={activeSurah?.verseCount ?? 286}
              value={endVerse}
              onChange={(e) => setEndVerse(Number(e.target.value) || preview.startVerse)}
              className="session-input"
            />
          </label>
          <button type="submit" className="btn btn-primary session-add-btn">
            <Plus size={16} />
            <span>Log ({preview.verseKeys.length}v)</span>
          </button>
        </div>
      </form>

      {activities.length > 0 && (
        <div className="session-activity-list">
          {activities.map((act) => {
            const sInfo = surahs.find((s) => s.number === act.surahNumber);
            const sampleMastery: MasteryLevel =
              progressByVerse[act.verseKeys[0]]?.status ?? "unmemorized";
            return (
              <div key={act.id} className="session-activity-row">
                <div style={{ minWidth: 0 }}>
                  <div className="session-activity-title">
                    <BookMarked size={13} />
                    <span>
                      {sInfo?.nameTransliterated ?? `Surah ${act.surahNumber}`}{" "}
                      {act.startVerse === act.endVerse
                        ? `:${act.startVerse}`
                        : `:${act.startVerse}-${act.endVerse}`}
                    </span>
                    <span className="pill">{KIND_META[act.kind].label}</span>
                  </div>
                  <div className="muted" style={{ fontSize: "12px" }}>
                    <Sparkles size={11} style={{ verticalAlign: "-1px", marginRight: "4px" }} />
                    Mastery snapshot: {sampleMastery} · {act.verseKeys.length} verses
                  </div>
                </div>
                <button
                  type="button"
                  className="btn"
                  style={{ minHeight: "34px", padding: "4px 10px", fontSize: "12px" }}
                  onClick={() => onInspectVerse(act.verseKeys[0])}
                >
                  <Eye size={13} />
                  <span>Grade</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
