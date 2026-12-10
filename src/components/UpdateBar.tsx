"use client";

import { Serwist } from "@serwist/window";
import { useEffect, useRef, useState } from "react";
import type { Release } from "@/lib/changelog";
import { APP_VERSION } from "@/lib/mode";
import { NotesList } from "./ReleaseNotes";
import { Button } from "./ui";

const HOUR = 60 * 60 * 1000;
const SEEN_KEY = "grit:lastVersion";

/**
 * Website only (the PC). Registers the service worker and shows "Update ready" when a new
 * version is waiting. It takes over only when the user taps Update, so nothing reloads mid-set.
 * The Android app updates through AppUpdate instead.
 */
export default function UpdateBar() {
  const sw = useRef<Serwist | null>(null);
  const accepted = useRef(false);
  const [waiting, setWaiting] = useState<{ version?: string; notes?: Release } | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const s = new Serwist("/sw.js", { scope: "/", type: "classic" });
    sw.current = s;
    s.addEventListener("waiting", async () => {
      let info: { version?: string; notes?: Release } = {};
      try {
        const r = await fetch("/api/version", { cache: "no-store" });
        const v = (await r.json()) as { version: string; releases: Release[] };
        info = { version: v.version, notes: v.releases[0] };
      } catch {
        /* offline: show the bar without notes */
      }
      setWaiting(info);
    });
    s.addEventListener("controlling", () => {
      if (accepted.current) window.location.reload();
    });
    void s.register();

    const check = () => void s.update();
    const id = setInterval(check, HOUR);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!waiting) return null;
  return (
    <div className="rise fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-h-[70dvh] max-w-md overflow-y-auto rounded-2xl bg-ink px-4 py-3 text-bg shadow-lg md:bottom-6">
      <p className="font-bold">Update ready{waiting.version ? `: GRIT ${waiting.version}` : ""}</p>
      {waiting.notes && <NotesList notes={waiting.notes} max={4} invert />}
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={() => setWaiting(null)} className="min-h-11 px-3 font-bold opacity-80">
          Later
        </button>
        <Button
          onClick={() => {
            accepted.current = true;
            sw.current?.messageSkipWaiting();
          }}
        >
          Update
        </Button>
      </div>
    </div>
  );
}

/** "Updated to 0.3.0" once, on the first open after any update (website or app). */
export function UpdatedToast() {
  const [updated, setUpdated] = useState<string | null>(null);
  useEffect(() => {
    const last = localStorage.getItem(SEEN_KEY);
    if (last && last !== APP_VERSION) setUpdated(APP_VERSION);
    localStorage.setItem(SEEN_KEY, APP_VERSION);
  }, []);
  if (!updated) return null;
  return (
    <div className="rise fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-brand px-4 py-3 text-white shadow-lg">
      <p className="text-[15px]">
        <b>Updated to {updated}.</b> See What&apos;s new in Settings.
      </p>
      <button type="button" onClick={() => setUpdated(null)} className="min-h-11 px-2 font-bold">
        OK
      </button>
    </div>
  );
}
