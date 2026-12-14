import { create } from "zustand";
import type { Slot } from "./meals";

/** Ephemeral UI state only. Data lives in Dexie. */
export type Tab = "today" | "workout" | "food" | "weight" | "progress";
export type Overlay = null | "settings" | "edit-setup";
export type Sheet =
  | null
  | { kind: "weighin"; date?: string }
  | { kind: "steps" }
  /** Step 2's sheets. */
  | { kind: "pick-exercise" }
  | { kind: "pick-sport" }
  | { kind: "log-set"; exerciseId: string }
  | { kind: "edit-set"; setId: string }
  | { kind: "log-cardio"; exerciseId: string }
  | { kind: "finish-session" }
  | { kind: "plates"; weightKg: number; barbell: boolean }
  | { kind: "session"; sessionId: string }
  /** Step 3's sheets. */
  | { kind: "add-food"; date: string; slot: Slot }
  | { kind: "edit-food"; entryId: string }
  | { kind: "meal-times" };
export type SyncStatus =
  | "idle"
  | "syncing"
  | "ok"
  | "error"
  | "signed-out"
  | "not-set-up"
  | "offline"
  | "sandbox";

/**
 * The rest timer between sets. Ephemeral by design: it lives for one session and must not
 * survive a reload — a countdown resumed from last night is noise, not data.
 */
export interface Rest {
  /** Epoch ms the rest is up. */
  until: number;
  totalSec: number;
  label: string;
}

interface UiState {
  tab: Tab;
  /** The day the Food tab is showing. null follows today. */
  foodDate: string | null;
  overlay: Overlay;
  sheet: Sheet;
  rest: Rest | null;
  online: boolean;
  sync: { status: SyncStatus; at?: number; login?: string };
  note: string | null;
  /** From /api/auth/me. null until checked. */
  account: { login: string | null; signInReady: boolean; cloudReady: boolean } | null;
  setAccount: (a: UiState["account"]) => void;
  setTab: (tab: Tab) => void;
  setFoodDate: (d: string | null) => void;
  setOverlay: (o: Overlay) => void;
  setSheet: (s: Sheet) => void;
  setRest: (r: Rest | null) => void;
  setOnline: (v: boolean) => void;
  setSync: (s: Partial<UiState["sync"]>) => void;
  setNote: (n: string | null) => void;
}

export const useUi = create<UiState>((set) => ({
  tab: "today",
  foodDate: null,
  overlay: null,
  sheet: null,
  rest: null,
  online: true,
  sync: { status: "idle" },
  note: null,
  account: null,
  setAccount: (account) => set({ account }),
  setTab: (tab) => set({ tab }),
  setFoodDate: (foodDate) => set({ foodDate }),
  setOverlay: (overlay) => set({ overlay }),
  setSheet: (sheet) => set({ sheet }),
  setRest: (rest) => set({ rest }),
  setOnline: (online) => set({ online }),
  setSync: (s) => set((st) => ({ sync: { ...st.sync, ...s } })),
  setNote: (note) => set({ note }),
}));

export function isOffline(): boolean {
  return !useUi.getState().online;
}
