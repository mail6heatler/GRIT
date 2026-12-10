"use client";

import { useEffect } from "react";
import { isSandbox } from "@/lib/mode";
import { resetSandbox, seedSample } from "@/lib/sample";
import { isOffline, useUi, type Tab } from "@/lib/store";
import { syncNow } from "@/lib/sync";

export async function refreshAccount(): Promise<void> {
  const ui = useUi.getState();
  if (isSandbox() || isOffline()) return;
  try {
    const r = await fetch("/api/auth/me", { cache: "no-store" });
    const j = (await r.json()) as { login: string | null; signInReady: boolean; cloudReady: boolean };
    ui.setAccount(j);
    if (j.login) void syncNow();
  } catch {
    /* offline or server asleep: try again later */
  }
}

function applyTheme(t: string | null) {
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

const SIGNIN_NOTES: Record<string, string> = {
  ok: "Signed in. Your data now copies to the cloud.",
  failed: "Sign-in did not work. Try again.",
  "not-allowed": "That GitHub account is not allowed to use this GRIT.",
  "not-set-up": "Sign-in is not switched on yet.",
};

/** Online state, sync triggers, sign-in result, and the phone preview's remote control. */
export function useAppEffects() {
  useEffect(() => {
    const ui = useUi.getState();
    const params = new URLSearchParams(window.location.search);
    applyTheme(params.get("theme"));

    const signin = params.get("signin");
    if (signin) {
      ui.setNote(SIGNIN_NOTES[signin] ?? null);
      params.delete("signin");
      const q = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : ""));
    }

    // Sandbox-only shortcuts for checking screens: ?sandbox=1&seed=1&tab=weight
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

    // Remote control from /preview. Same origin and sandbox only, never the real database.
    const onMessage = async (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !isSandbox()) return;
      const m = e.data as { type?: string; value?: unknown };
      switch (m?.type) {
        case "grit:theme":
          applyTheme(typeof m.value === "string" ? m.value : null);
          break;
        case "grit:offline":
          ui.setForcedOffline(m.value === true);
          break;
        case "grit:seed":
          await seedSample();
          ui.setOverlay(null);
          ui.setTab("today");
          ui.setNote("Sample data added: four weeks of a sample user.");
          break;
        case "grit:reset":
          await resetSandbox();
          ui.setOverlay(null);
          ui.setSheet(null);
          ui.setTab("today");
          break;
        case "grit:tab":
          if (typeof m.value === "string") ui.setTab(m.value as Tab);
          break;
      }
    };
    window.addEventListener("message", onMessage);

    return () => {
      window.removeEventListener("online", setOnline);
      window.removeEventListener("offline", setOnline);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("message", onMessage);
      clearInterval(every5);
    };
  }, []);
}
