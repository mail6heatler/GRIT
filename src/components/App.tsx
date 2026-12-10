"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/api";
import { isSandbox } from "@/lib/mode";
import { readLatestWeighIn, readProfile } from "@/lib/repo";
import { useUi } from "@/lib/store";
import { IconFood, IconProgress, IconWorkout } from "./icons";
import Launch from "./Launch";
import Placeholder from "./Placeholder";
import Settings from "./Settings";
import Setup from "./Setup";
import { StepsSheet, WeighInSheet } from "./Sheets";
import TabBar from "./TabBar";
import Today from "./Today";
import AppUpdate from "./AppUpdate";
import UpdateBar, { UpdatedToast } from "./UpdateBar";
import { useAppEffects } from "./useAppEffects";
import WeightTab from "./WeightTab";

/**
 * How long GRIT's own launch screen is held after it is ready to go. Android's start
 * screen hands over the moment the WebView paints, which can be too quick to read, and a
 * screen that appears and vanishes in two frames is what reads as a glitch. Short enough
 * that it costs the 60-second logging path nothing: it only happens on a cold start.
 */
const LAUNCH_MS = 750;
const FADE_MS = 300;

export default function App() {
  // The database lives in the browser, so render nothing data-dependent on the server.
  const [mounted, setMounted] = useState(false);
  const [launch, setLaunch] = useState<"up" | "fading" | "gone">("up");
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const out = setTimeout(() => setLaunch("fading"), LAUNCH_MS);
    const gone = setTimeout(() => setLaunch("gone"), LAUNCH_MS + FADE_MS);
    return () => {
      clearTimeout(out);
      clearTimeout(gone);
    };
  }, []);
  // Server render and first frame: the same launch screen, so nothing flashes or moves.
  if (!mounted) return <Launch />;
  return (
    /* `booted` is what starts the screens' entrance. The app renders straight away, behind
       the launch screen, so the database is already loading — but if the cards rose while
       the teal screen covered them, nobody would ever see it. The class lands as the launch
       screen begins to fade, so the two movements are one. */
    <div className={launch === "up" ? undefined : "booted"}>
      <TestCopyStrip />
      <Main />
      <Toast />
      {/* Mounted once for the whole app. The Android app updates from GitHub Releases,
          the website through its service worker. */}
      {isNativeApp() ? <AppUpdate /> : <UpdateBar />}
      <UpdatedToast />
      {launch !== "gone" && <Launch fading={launch === "fading"} />}
    </div>
  );
}

function Main() {
  useAppEffects();
  const profile = useLiveQuery(readProfile, [], undefined);
  const latest = useLiveQuery(readLatestWeighIn, [], null);
  const { tab, overlay, sheet, setOverlay } = useUi();

  if (profile === undefined) return <Launch />;
  if (profile === null) return <Setup onDone={() => undefined} />;
  if (overlay === "edit-setup") {
    return <Setup initial={profile} initialWeightKg={latest?.weightKg} onDone={() => setOverlay("settings")} onCancel={() => setOverlay("settings")} />;
  }

  return (
    <div className="md:pl-24">
      <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">
        {tab === "today" && <Today profile={profile} />}
        {tab === "weight" && <WeightTab />}
        {tab === "workout" && (
          <Placeholder title="Workout" step={2} icon={<IconWorkout />}>
            The exercise library, sets, reps and kg, the rest timer, plates, and other sports like running and boxing.
          </Placeholder>
        )}
        {tab === "food" && (
          <Placeholder title="Food" step={3} icon={<IconFood />}>
            Bangladeshi foods with Bangla names, online search, barcode scan, your own dishes, and copy yesterday.
          </Placeholder>
        )}
        {tab === "progress" && (
          <Placeholder title="Progress" step={5} icon={<IconProgress />}>
            Graphs of your weight, calories, lifts and steps, and personal bests.
          </Placeholder>
        )}
      </main>
      <TabBar />
      {sheet?.kind === "weighin" && <WeighInSheet date={sheet.date} />}
      {sheet?.kind === "steps" && <StepsSheet />}
      {overlay === "settings" && <Settings profile={profile} />}
    </div>
  );
}

/** On a test link opened directly (not inside /preview), say so, so no real data goes in. */
function TestCopyStrip() {
  if (!isSandbox() || window.self !== window.top) return null;
  return (
    <div className="bg-tur-soft px-3 py-1.5 text-center text-[13px] font-bold text-tur-ink md:pl-24">
      Test copy, not your real GRIT. What you type stays on this screen.
    </div>
  );
}

function Toast() {
  const { note, setNote } = useUi();
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(id);
  }, [note, setNote]);
  if (!note) return null;
  return (
    <div role="status" className="rise fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto max-w-md rounded-2xl bg-ink px-4 py-3 text-[15px] font-semibold text-bg shadow-lg">
      {note}
    </div>
  );
}
