"use client";

import { App as NativeApp } from "@capacitor/app";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApkUpdater, findUpdate, type AvailableUpdate } from "@/lib/appUpdate";
import { APP_VERSION } from "@/lib/mode";
import { isOffline, useUi } from "@/lib/store";
import { NotesList } from "./ReleaseNotes";
import { Button } from "./ui";

const LATER_KEY = "grit:updateLater";
const MIN_KEY = "grit:updateMinimised";
const CHECK_EVERY = 6 * 60 * 60 * 1000;
/**
 * How stale a check has to be before reopening the app runs another one. Android keeps the
 * app alive in the background, so reopening it usually does not remount this component and
 * the 2.5-second first check never runs again. At an hour, a release could land and stay
 * invisible for an hour of reopening the app, which is exactly how it looks broken.
 */
const RECHECK_ON_OPEN_AFTER = 5 * 60 * 1000;
/**
 * A check can fail for reasons that have nothing to do with this phone: GitHub caps
 * unauthenticated calls at 60 an hour per IP address, shared with everything else on the
 * WiFi. Waiting six hours after one of those turns a passing problem into a broken app,
 * so a failed check is retried soon, a few times, backing off each time.
 */
const RETRY_AFTER_FAIL = 90 * 1000;
const RETRIES = 4;
const CHECK_EVENT = "grit:check-update";
const CHECKED_KEY = "grit:updateCheckedAt";
const FAILED_KEY = "grit:updateCheckFailed";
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

/** Why the last look for an update failed, or null if it worked. Shown in Settings. */
export function lastUpdateError(): string | null {
  return localStorage.getItem(FAILED_KEY);
}

/** Calls `onChange` after each check, worked or not. Returns the unsubscribe. */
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

/** Small is remembered per version, so reopening the app does not blow the card back up. */
function readMinimised(version: string): boolean {
  try {
    return localStorage.getItem(MIN_KEY) === version;
  } catch {
    return false;
  }
}
function writeMinimised(version: string | null): void {
  try {
    if (version) localStorage.setItem(MIN_KEY, version);
    else localStorage.removeItem(MIN_KEY);
  } catch {
    /* private mode: it just will not be remembered */
  }
}

function writeFailure(why: string | null): void {
  try {
    if (why) localStorage.setItem(FAILED_KEY, why);
    else localStorage.removeItem(FAILED_KEY);
  } catch {
    /* private mode: it just will not be remembered */
  }
}

const mb = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

/**
 * Android app only. Finds a newer GitHub Release, shows its notes, and on "Download and
 * update" fetches the APK and opens Android's installer. Nothing happens without a tap.
 */
export default function AppUpdate() {
  const [stage, setStage] = useState<Stage>({ kind: "hidden" });
  const [small, setSmall] = useState(false);
  const lastCheck = useRef(0);
  const fails = useRef(0);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkRef = useRef<(manual: boolean) => void>(() => {});
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const busy = stage.kind === "downloading" || stage.kind === "installing";

  const check = useCallback(async (manual: boolean) => {
    // Only the manual check trusts this flag: Android's WebView sometimes reports offline
    // while the connection is fine, and that must not be what stops updates arriving.
    if (manual && isOffline()) {
      useUi.getState().setNote("No internet. Try again when you are online.");
      return;
    }
    if (retry.current) clearTimeout(retry.current);
    lastCheck.current = Date.now();
    let update: AvailableUpdate | null;
    try {
      update = await findUpdate(APP_VERSION);
    } catch (e) {
      const why = e instanceof Error && e.message ? e.message : "GitHub could not be reached";
      writeFailure(why);
      window.dispatchEvent(new Event(CHECKED_EVENT));
      if (manual) {
        useUi.getState().setNote(`Could not look for updates: ${why}.`);
      } else if (fails.current < RETRIES) {
        fails.current += 1;
        retry.current = setTimeout(() => checkRef.current(false), RETRY_AFTER_FAIL * fails.current);
      }
      return;
    }
    fails.current = 0;
    writeFailure(null);
    localStorage.setItem(CHECKED_KEY, String(Date.now()));
    window.dispatchEvent(new Event(CHECKED_EVENT));

    // Already on the newest build: offer nothing, and clear anything left over from before.
    if (!update) {
      if (stageRef.current.kind !== "downloading") setStage({ kind: "hidden" });
      writeMinimised(null);
      setSmall(false);
      if (manual) useUi.getState().setNote(`GRIT ${APP_VERSION} is the newest version.`);
      return;
    }

    if (!manual && snoozed(update.version)) return;
    // A download in flight owns the card; anything else can be replaced by what GitHub says now.
    if (stageRef.current.kind === "downloading") return;
    if (manual) {
      writeMinimised(null);
      setSmall(false);
    } else {
      setSmall(readMinimised(update.version));
    }
    setStage({ kind: "ready", update });
  }, []);
  checkRef.current = check;

  useEffect(() => {
    const first = setTimeout(() => void check(false), 2500);
    const every = setInterval(() => void check(false), CHECK_EVERY);
    const onReopen = () => {
      // Back from Android's installer: find out whether it actually went in, whatever the clock says.
      const mid = stageRef.current.kind === "installing" || stageRef.current.kind === "failed";
      if (mid || Date.now() - lastCheck.current > RECHECK_ON_OPEN_AFTER) void check(false);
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
      if (retry.current) clearTimeout(retry.current);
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
    writeMinimised(null);
    setSmall(false);
    setStage({ kind: "hidden" });
  };
  const minimise = () => {
    writeMinimised(update.version);
    setSmall(true);
  };
  const expand = () => {
    writeMinimised(null);
    setSmall(false);
  };

  if (small) {
    const label =
      stage.kind === "downloading"
        ? `Downloading ${stage.percent}%`
        : stage.kind === "installing"
          ? "Waiting for Android"
          : stage.kind === "failed"
            ? "Update did not finish"
            : `Update ${update.version} ready`;
    return (
      <button
        type="button"
        onClick={expand}
        aria-expanded="false"
        aria-label={`${label}. Open the update.`}
        className="rise fixed right-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex min-h-11 items-center gap-2 rounded-full bg-ink/95 px-4 text-[14px] font-bold text-bg shadow-lg md:bottom-6"
      >
        {stage.kind === "downloading" && (
          <span className="h-1.5 w-10 overflow-hidden rounded-full bg-bg/25">
            <span className="block h-full rounded-full bg-tur transition-[width]" style={{ width: `${stage.percent}%` }} />
          </span>
        )}
        {label}
        <span aria-hidden className="text-[11px] opacity-70">
          ▲
        </span>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Update"
      className="rise fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-h-[70dvh] max-w-md overflow-y-auto rounded-2xl bg-ink px-4 py-3 text-bg shadow-lg md:bottom-6"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-bold">Update ready: GRIT {update.version}</p>
          <p className="text-[13px] opacity-70">
            You have {APP_VERSION} · {mb(update.sizeBytes)} download
          </p>
        </div>
        <button
          type="button"
          onClick={minimise}
          aria-label="Make this small"
          title="Make this small"
          className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-xl font-bold opacity-70"
        >
          −
        </button>
      </div>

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
