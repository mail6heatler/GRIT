"use client";

import { Serwist } from "@serwist/window";
import { useEffect, useRef, useState } from "react";
import { APP_VERSION } from "@/lib/mode";
import { Button } from "./ui";

const HOUR = 60 * 60 * 1000;
const SEEN_KEY = "grit:lastVersion";

/**
 * Registers the service worker and shows "Update ready" when a new version is waiting.
 * The new version only takes over when the user taps Update, so nothing reloads mid-set.
 */
export default function UpdateBar() {
  const sw = useRef<Serwist | null>(null);
  const accepted = useRef(false);
  const [waiting, setWaiting] = useState<{ version?: string; notes: string[] } | null>(null);
  const [updated, setUpdated] = useState<string | null>(null);

  useEffect(() => {
    const last = localStorage.getItem(SEEN_KEY);
    if (last && last !== APP_VERSION) setUpdated(APP_VERSION);
    localStorage.setItem(SEEN_KEY, APP_VERSION);

    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const s = new Serwist("/sw.js", { scope: "/", type: "classic" });
    sw.current = s;
    s.addEventListener("waiting", async () => {
      let info: { version?: string; notes: string[] } = { notes: [] };
      try {
        const r = await fetch("/api/version", { cache: "no-store" });
        const v = (await r.json()) as { version: string; releases: { notes: string[] }[] };
        info = { version: v.version, notes: v.releases[0]?.notes ?? [] };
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

  if (updated && !waiting) {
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
  if (!waiting) return null;
  return (
    <div className="rise fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl bg-ink px-4 py-3 text-bg shadow-lg md:bottom-6">
      <p className="font-bold">Update ready{waiting.version ? `: GRIT ${waiting.version}` : ""}</p>
      {waiting.notes.length > 0 && (
        <ul className="mt-1 list-disc pl-5 text-[14px] opacity-90">
          {waiting.notes.slice(0, 3).map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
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
