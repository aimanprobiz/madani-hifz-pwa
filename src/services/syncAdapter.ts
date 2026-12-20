import type { PersistedAppState } from "./storageDb";
import { loadPersistedState, savePersistedState } from "./storageDb";

export interface StorageSyncAdapter {
  mode: "local-offline" | "remote-ready";
  pullState: () => Promise<PersistedAppState>;
  pushState: (state: PersistedAppState) => Promise<void>;
  testRemoteConnection?: (endpointUrl: string) => Promise<{ ok: boolean; message: string }>;
}

export const localOfflineSyncAdapter: StorageSyncAdapter = {
  mode: "local-offline",
  pullState: loadPersistedState,
  pushState: savePersistedState,
};

export function createFutureDatabaseSyncAdapter(endpointUrl: string): StorageSyncAdapter {
  const configuredUrl = endpointUrl.trim();
  return {
    mode: "remote-ready",
    pullState: loadPersistedState,
    pushState: async (state: PersistedAppState) => {
      await savePersistedState(state);
    },
    testRemoteConnection: async (url?: string) => {
      const target = (url ?? configuredUrl).trim();
      if (!target) {
        return { ok: false, message: "No database/API endpoint configured yet." };
      }
      return {
        ok: true,
        message: `Endpoint "${target}" saved for future database sync wiring.`,
      };
    },
  };
}
