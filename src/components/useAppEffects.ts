"use client";

import { App as NativeApp } from "@capacitor/app";
import { useEffect } from "react";
import { api, getToken, isNativeApp, setToken } from "@/lib/api";
import { isSandbox } from "@/lib/mode";
import { listenForNativeSignIn } from "@/lib/nativeAuth";
import { resetSandbox, seedSample } from "@/lib/sample";
import { isOffline, useUi, type Tab } from "@/lib/store";
import { applyTheme, choiceFrom, readTheme } from "@/lib/theme";
import { syncNow } from "@/lib/sync";
import { syncStatusBar, type Behind } from "@/lib/shell";

export async function refreshAccount(): Promise<void> {
  const ui = useUi.getState();
  if (isSandbox() || isOffline()) return;
  try {
    const r = await api("/api/auth/me");
    const j = (await r.json()) as { login: string | null; signInReady: boolean; cloudReady: boolean };
    // A token the server no longer accepts (new AUTH_SECRET, or older than 400 days): drop it.
    if (r.status === 401 && isNativeApp() && getToken()) setToken(null);
    ui.setAccount(j);
    if (j.login) void syncNow();
  } catch {
    /* offline or server asleep: try again later */
  }
}

/** Sign out. The phone keeps its data; it just stops copying to the cloud. */
export async function signOut(): Promise<void> {
  if (isNativeApp()) setToken(null);
  else await api("/api/auth/me", { method: "DELETE" }).catch(() => undefined);
  await refreshAccount();
}

const SIGNIN_NOTES: Record<string, string> = {
  ok: "Signed in. Your data now copies to the cloud.",
  failed: "Sign-in did not work. Try again.",
  "not-allowed": "That GitHub account is not allowed to use this GRIT.",
  "not-set-up": "Sign-in is not switched on yet.",
};

/** Online state, sync triggers, sign-in results, and the Android back button. */
export function useAppEffects() {
  useEffect(() => {
    const ui = useUi.getState();
    const params = new URLSearchParams(window.location.search);
    // The head script pinned the theme before the first paint. Running it again here
    // keeps the theme-colour tag in step, and ?theme= still wins, for screenshots.
    const asked = choiceFrom(params.get("theme"));
    applyTheme(asked === "system" ? readTheme() : asked);

    // Website sign-in comes back as ?signin=…
    const signin = params.get("signin");
    if (signin) {
      ui.setNote(SIGNIN_NOTES[signin] ?? null);
      params.delete("signin");
      const q = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : ""));
    }

    // Shortcuts for checking screens on a test copy only: ?sandbox=1&seed=1&tab=weight
    if (isSandbox()) {
      const tab = params.get("tab");
      const start = params.get("seed") === "1" ? seedSample() : params.get("reset") === "1" ? resetSandbox() : Promise.resolve();
      void start.then(() => {
        if (tab) ui.setTab(tab as Tab);
        if (params.get("open") === "settings") ui.setOverlay("settings");
      });
    }

    const setOnline = () => {
      ui.setOnline(navigator.onLine);
      if (navigator.onLine) void refreshAccount();
    };
    setOnline();
    window.addEventListener("online", setOnline);
    window.addEventListener("offline", setOnline);

    const onVisible = () => document.visibilityState === "visible" && void syncNow();
    document.addEventListener("visibilitychange", onVisible);
    const every5 = setInterval(() => void syncNow(), 5 * 60 * 1000);

    const cleanups: (() => void)[] = [];
    if (isNativeApp()) {
      // Android app sign-in comes back as io.github.mail6heatler.grit://auth?code=…
      cleanups.push(
        listenForNativeSignIn((r) => {
          useUi.getState().setNote(SIGNIN_NOTES[r]);
          void refreshAccount();
        }),
      );
      // Back button: close what is open first, then go to Today, then leave the app.
      const back = NativeApp.addListener("backButton", () => {
        const s = useUi.getState();
        if (s.sheet) s.setSheet(null);
        else if (s.overlay === "edit-setup") s.setOverlay("settings");
        else if (s.overlay) s.setOverlay(null);
        else if (s.tab !== "today") s.setTab("today");
        else void NativeApp.minimizeApp();
      });
      cleanups.push(() => void back.then((h) => h.remove()));
    }

    return () => {
      window.removeEventListener("online", setOnline);
      window.removeEventListener("offline", setOnline);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(every5);
      cleanups.forEach((c) => c());
    };
  }, []);
}

/**
 * Keeps the phone's status and navigation bar icons readable over whatever GRIT is
 * drawing: light over the teal launch screen, then light or dark with the theme. GRIT
 * draws edge to edge, so Android cannot work this out for itself.
 *
 * It re-runs when the theme is switched in Settings, and when the phone's own light/dark
 * setting changes under a GRIT set to follow it.
 */
export function useStatusBar(behind: Behind): void {
  useEffect(() => {
    syncStatusBar(behind);
    const again = () => syncStatusBar(behind);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", again);
    // Settings pins the choice on <html data-theme>; nothing else touches it.
    const watch = new MutationObserver(again);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      media.removeEventListener("change", again);
      watch.disconnect();
    };
  }, [behind]);
}
