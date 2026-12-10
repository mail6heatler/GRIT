import { create } from "zustand";

/** Ephemeral UI state only. Data lives in Dexie. */
export type Tab = "today" | "workout" | "food" | "weight" | "progress";
export type Overlay = null | "settings" | "edit-setup";
export type Sheet = null | { kind: "weighin"; date?: string } | { kind: "steps" };
export type SyncStatus =
  | "idle"
  | "syncing"
  | "ok"
  | "error"
  | "signed-out"
  | "not-set-up"
  | "offline"
  | "sandbox";

interface UiState {
  tab: Tab;
  overlay: Overlay;
  sheet: Sheet;
  /** Set from the phone preview's "No internet" switch. */
  forcedOffline: boolean;
  online: boolean;
  sync: { status: SyncStatus; at?: number; login?: string };
  note: string | null;
  /** From /api/auth/me. null until checked. */
  account: { login: string | null; signInReady: boolean; cloudReady: boolean } | null;
  setAccount: (a: UiState["account"]) => void;
  setTab: (tab: Tab) => void;
  setOverlay: (o: Overlay) => void;
  setSheet: (s: Sheet) => void;
  setForcedOffline: (v: boolean) => void;
  setOnline: (v: boolean) => void;
  setSync: (s: Partial<UiState["sync"]>) => void;
  setNote: (n: string | null) => void;
}

export const useUi = create<UiState>((set) => ({
  tab: "today",
  overlay: null,
  sheet: null,
  forcedOffline: false,
  online: true,
  sync: { status: "idle" },
  note: null,
  account: null,
  setAccount: (account) => set({ account }),
  setTab: (tab) => set({ tab }),
  setOverlay: (overlay) => set({ overlay }),
  setSheet: (sheet) => set({ sheet }),
  setForcedOffline: (forcedOffline) => set({ forcedOffline }),
  setOnline: (online) => set({ online }),
  setSync: (s) => set((st) => ({ sync: { ...st.sync, ...s } })),
  setNote: (note) => set({ note }),
}));

export function isOffline(): boolean {
  const s = useUi.getState();
  return s.forcedOffline || !s.online;
}
