export type DailyLogMode = "log" | "unlog";
export type MasteryStatus = "unmemorized" | "weak" | "shaky" | "solid";

export type DailyLogSessionLike = {
  id: string;
  statusSnapshot?: Record<string, MasteryStatus>;
  loggedVerses?: string[];
};

export type ProgressStoreLike = {
  dailyLogSessions?: DailyLogSessionLike[];
};

export function applyBulkDailyLogSnapshot<TStore extends ProgressStoreLike>(
  store: TStore,
  sessionId: string,
  updates: Record<string, MasteryStatus>,
  mode: DailyLogMode
): TStore {
  const sessions = store.dailyLogSessions ?? [];
  const nextSessions = sessions.map((session) => {
    if (session.id !== sessionId) return session;
    const nextSnapshot: Record<string, MasteryStatus> = { ...(session.statusSnapshot ?? {}) };
    const nextLoggedVerses = new Set(session.loggedVerses ?? []);

    for (const [verseKey, status] of Object.entries(updates)) {
      nextSnapshot[verseKey] = status;
      if (mode === "log") {
        nextLoggedVerses.add(verseKey);
      } else {
        nextLoggedVerses.delete(verseKey);
      }
    }

    return {
      ...session,
      statusSnapshot: nextSnapshot,
      loggedVerses: Array.from(nextLoggedVerses),
    };
  });

  return {
    ...store,
    dailyLogSessions: nextSessions,
  };
}
