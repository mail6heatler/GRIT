"use client";

import { App as NativeApp } from "@capacitor/app";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApkUpdater, findUpdate, type AvailableUpdate } from "@/lib/appUpdate";
import { APP_VERSION } from "@/lib/mode";
import { isOffline, useUi } from "@/lib/store";
import { NotesList } from "./ReleaseNotes";
import { Button } from "./ui";

const LATER_KEY = "grit:updateLater";
const CHECK_EVERY = 6 * 60 * 60 * 1000;
/**
 * How stale a check has to be before reopening the app runs another one. Android keeps the
 * app alive in the background, so reopening it usually does not remount this component and
 * the 2.5-second first check never runs again. At an hour, a release could land and stay
 * invisible for an hour of reopening the app, which is exactly how it looks broken.
 */
const RECHECK_ON_OPEN_AFTER = 5 * 60 * 1000;
const CHECK_EVENT = "grit:check-update";
const CHECKED_KEY = "grit:updateCheckedAt";
const CHECKED_EVENT = "grit:update-checked";

/** Settings → "Check for updates". */
export function requestUpdateCheck() {
  window.dispatchEvent(new Event(CHECK_EVENT));
}

/** When GRIT last reached GitHub to look for an update (epoch ms), or null. */
export function lastUpdateCheck(): number | null {
  const v = Number(localStorage.getItem(CHECKED_KEY));
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** Calls `onChange` after each successful check. Returns the unsubscribe. */
export function onUpdateChecked(onChange: () => void): () => void {
  window.addEventListener(CHECKED_EVENT, onChange);
  return () => window.removeEventListener(CHECKED_EVENT, onChange);
}

type Stage =
  | { kind: "hidden" }
  | { kind: "ready"; update: AvailableUpdate }
  | { kind: "permission"; update: AvailableUpdate }
  | { kind: "downloading"; update: AvailableUpdate; percent: number }
  | { kind: "installing"; update: AvailableUpdate; path: string }
  | { kind: "failed"; update: AvailableUpdate; message: string };

function snoozed(version: string): boolean {
  try {
    const s = JSON.parse(localStorage.getItem(LATER_KEY) ?? "null") as { version: string; until: number } | null;
    return !!s && s.version === version && Date.now() < s.until;
  } catch {
    return false;
  }
}

const mb = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

/**
 * Android app only. Finds a newer GitHub Release, shows its notes, and on "Download and
 * update" fetches the APK and opens Android's installer. Nothing happens without a tap.
 */
export default function AppUpdate() {
  const [stage, setStage] = useState<Stage>({ kind: "hidden" });
  const lastCheck = useRef(0);
  const busy = stage.kind === "downloading" || stage.kind === "installing";

  const check = useCallback(async (manual: boolean) => {
    if (isOffline()) {
      if (manual) useUi.getState().setNote("No internet. Try again when you are online.");
      return;
    }
    lastCheck.current = Date.now();
    let update: AvailableUpdate | null;
    try {
      update = await findUpdate(APP_VERSION);
    } catch {
      if (manual) useUi.getState().setNote("Could not reach GitHub. Try again in a minute.");
      return;
    }
    localStorage.setItem(CHECKED_KEY, String(Date.now()));
    window.dispatchEvent(new Event(CHECKED_EVENT));
    if (update && (manual || !snoozed(update.version))) setStage({ kind: "ready", update });
    else if (manual) useUi.getState().setNote(`GRIT ${APP_VERSION} is the newest version.`);
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void check(false), 2500);
    const every = setInterval(() => void check(false), CHECK_EVERY);
    const onReopen = () => {
      if (Date.now() - lastCheck.current > RECHECK_ON_OPEN_AFTER) void check(false);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") onReopen();
    };
    const onManual = () => void check(true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(CHECK_EVENT, onManual);
    // Android does not always hide the WebView when the app goes to the background, so
    // visibilitychange alone can miss a reopen. Capacitor's own signal does not.
    let resumed: { remove: () => Promise<void> } | null = null;
    let dropped = false;
    void NativeApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) onReopen();
    }).then((h) => {
      resumed = h;
      if (dropped) void h.remove();
    });
    return () => {
      dropped = true;
      clearTimeout(first);
      clearInterval(every);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(CHECK_EVENT, onManual);
      void resumed?.remove();
    };
  }, [check]);

  const start = useCallback(async (update: AvailableUpdate) => {
    try {
      if (!(await ApkUpdater.canInstall()).allowed) return setStage({ kind: "permission", update });
      setStage({ kind: "downloading", update, percent: 0 });
      const progress = await ApkUpdater.addListener("progress", ({ percent }) =>
        setStage((s) => (s.kind === "downloading" ? { ...s, percent } : s)),
      );
      try {
        const { path } = await ApkUpdater.download({ url: update.apkUrl });
        setStage({ kind: "installing", update, path });
        await ApkUpdater.install({ path });
      } finally {
        await progress.remove();
      }
    } catch (e) {
      setStage({ kind: "failed", update, message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  // Back from Android's "Install unknown apps" switch: carry on by itself if it is now on.
  useEffect(() => {
    if (stage.kind !== "permission") return;
    const onVisible = async () => {
      if (document.visibilityState === "visible" && (await ApkUpdater.canInstall()).allowed) void start(stage.update);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [stage, start]);

  if (stage.kind === "hidden") return null;
  const { update } = stage;
  const later = () => {
    localStorage.setItem(LATER_KEY, JSON.stringify({ version: update.version, until: Date.now() + 24 * 3600 * 1000 }));
    setStage({ kind: "hidden" });
  };

  return (
    <div
      role="dialog"
      aria-label="Update"
      className="rise fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-h-[70dvh] max-w-md overflow-y-auto rounded-2xl bg-ink px-4 py-3 text-bg shadow-lg md:bottom-6"
    >
      <p className="font-bold">Update ready: GRIT {update.version}</p>
      <p className="text-[13px] opacity-70">
        You have {APP_VERSION} · {mb(update.sizeBytes)} download
      </p>

      {stage.kind === "ready" && <NotesList notes={update.notes} max={4} invert />}

      {stage.kind === "permission" && (
        <p className="mt-2 text-[15px]">
          Android needs your OK once: turn on <b>Allow from this source</b> for GRIT, then come back. The update carries on by
          itself.
        </p>
      )}

      {stage.kind === "downloading" && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-bg/20">
            <div className="h-full rounded-full bg-tur transition-[width]" style={{ width: `${stage.percent}%` }} />
          </div>
          <p className="mt-1 text-[14px] opacity-80">Downloading… {stage.percent}%</p>
        </div>
      )}

      {stage.kind === "installing" && (
        <p className="mt-2 text-[15px]">
          Android asks <b>&quot;Do you want to update this app?&quot;</b> Tap <b>Update</b>. Your data stays.
        </p>
      )}

      {stage.kind === "failed" && (
        <p className="mt-2 text-[15px]">The download did not finish. Check the internet and try again.</p>
      )}

      <div className="mt-3 flex justify-end gap-2">
        {!busy && (
          <button type="button" onClick={later} className="min-h-11 px-3 font-bold opacity-80">
            Later
          </button>
        )}
        {stage.kind === "ready" && <Button onClick={() => void start(update)}>Download and update</Button>}
        {stage.kind === "permission" && <Button onClick={() => void ApkUpdater.openInstallSettings()}>Open the setting</Button>}
        {stage.kind === "failed" && <Button onClick={() => void start(update)}>Try again</Button>}
        {stage.kind === "installing" && (
          <Button onClick={() => void ApkUpdater.install({ path: stage.path })}>
            Show it again
          </Button>
        )}
      </div>
    </div>
  );
}
