"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useState } from "react";
import { isNativeApp } from "@/lib/api";
import { isSandbox } from "@/lib/mode";
import { readLatestWeighIn, readProfile } from "@/lib/repo";
import { useUi } from "@/lib/store";
import { IconFood, IconProgress } from "./icons";
import Launch from "./Launch";
import Placeholder from "./Placeholder";
import Settings from "./Settings";
import Setup from "./Setup";
import { StepsSheet, WeighInSheet } from "./Sheets";
import TabBar from "./TabBar";
import Today from "./Today";
import Workout, { RestPill } from "./Workout";
import {
  EditSetSheet,
  ExercisePickerSheet,
  FinishSheet,
  LogCardioSheet,
  LogSetSheet,
  PlatesSheet,
  SessionSheet,
} from "./WorkoutSheets";
import AppUpdate from "./AppUpdate";
import UpdateBar, { UpdatedToast } from "./UpdateBar";
import { useAppEffects, useStatusBar } from "./useAppEffects";
import WeightTab from "./WeightTab";

/**
 * How long GRIT's own launch screen is held: long enough to read the name and the line
 * under it, which is what it is for. Android's start screen hands over the moment the
 * WebView paints, and a brand screen that appears and vanishes in two frames is exactly
 * what reads as a glitch.
 *
 * It costs the 60-second logging path nothing: only a cold start sees it, and a tap
 * anywhere skips the rest of the wait.
 */
const HOLD_MS = 2400;
const FADE_MS = 450;
/**
 * The launch screen also waits for the database and the fonts, so the app is never
 * revealed half-built — but neither may hold it hostage, hence the cap.
 */
const WAIT_CAP_MS = 1500;

export default function App() {
  // The database lives in the browser, so render nothing data-dependent on the server.
  const [mounted, setMounted] = useState(false);
  // The three things the launch screen waits for. It lifts once, when all of them are in.
  const [held, setHeld] = useState(false);
  const [fonts, setFonts] = useState(false);
  const [data, setData] = useState(false);
  const [launch, setLaunch] = useState<"up" | "fading" | "gone">("up");
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const id = setTimeout(() => setHeld(true), HOLD_MS);
    return () => clearTimeout(id);
  }, []);

  /* The display font arriving late would re-draw "GRIT" under the reader's eyes, which is
     its own small flick. Waiting for it costs nothing: the files are on the phone. */
  useEffect(() => {
    let live = true;
    const done = () => live && setFonts(true);
    const cap = setTimeout(done, WAIT_CAP_MS);
    if (document.fonts) void document.fonts.ready.then(done, done);
    else done();
    return () => {
      live = false;
      clearTimeout(cap);
    };
  }, []);

  /* A tap says "I have read it". It skips the hold, never the loading. */
  useEffect(() => {
    if (launch !== "up") return;
    const skip = () => setHeld(true);
    window.addEventListener("pointerdown", skip);
    return () => window.removeEventListener("pointerdown", skip);
  }, [launch]);

  const dataIsIn = useCallback(() => setData(true), []);
  const ready = mounted && held && fonts && data;
  useEffect(() => {
    if (!ready || launch !== "up") return;
    setLaunch("fading");
    const id = setTimeout(() => setLaunch("gone"), FADE_MS);
    return () => clearTimeout(id);
  }, [ready, launch]);

  // While the teal screen is up it is what the phone's status bar sits over.
  useStatusBar(launch === "up" ? "brand" : "page");

  // Server render and first frame: the same launch screen, so nothing flashes or moves.
  if (!mounted) return <Launch />;
  return (
    /* `booted` is what starts the screens' entrance. The app renders straight away, behind
       the launch screen, so the database is already loading — but if the cards rose while
       the teal screen covered them, nobody would ever see it. The class lands as the launch
       screen begins to fade, so the two movements are one. */
    <div className={launch === "up" ? undefined : "booted"}>
      <TestCopyStrip />
      <Main onReady={dataIsIn} />
      <Toast />
      {/* Mounted once for the whole app. The Android app updates from GitHub Releases,
          the website through its service worker. */}
      {isNativeApp() ? <AppUpdate /> : <UpdateBar />}
      <UpdatedToast />
      {launch !== "gone" && <Launch fading={launch === "fading"} />}
    </div>
  );
}

function Main({ onReady }: { onReady: () => void }) {
  useAppEffects();
  const profile = useLiveQuery(readProfile, [], undefined);
  const latest = useLiveQuery(readLatestWeighIn, [], null);
  const { tab, overlay, sheet, setOverlay } = useUi();

  /* Tells the launch screen the database has answered — including "there is no profile
     yet", which means setup. Nothing is shown until it has, so the first thing seen is
     always a finished screen. */
  const loaded = profile !== undefined;
  useEffect(() => {
    if (loaded) onReady();
  }, [loaded, onReady]);

  // Nothing to draw yet: the launch screen is still covering this, and will not lift
  // until `onReady` has fired. Never a second launch screen — that one used to pop back
  // in at full strength after the first had faded.
  if (profile === undefined) return null;
  if (profile === null) return <Setup onDone={() => undefined} />;
  if (overlay === "edit-setup") {
    return <Setup initial={profile} initialWeightKg={latest?.weightKg} onDone={() => setOverlay("settings")} onCancel={() => setOverlay("settings")} />;
  }

  return (
    <div className="md:pl-24">
      <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">
        {/* Keyed on the tab so changing screens is a short fade, not a snap. */}
        <div key={tab} className="tab-in">
          {tab === "today" && <Today profile={profile} />}
          {tab === "weight" && <WeightTab />}
          {tab === "workout" && <Workout profile={profile} />}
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
        </div>
      </main>
      <TabBar />
      {/* Above the tab bar on every screen: resting is when people wander off to Today. */}
      <RestPill />
      {sheet?.kind === "weighin" && <WeighInSheet date={sheet.date} />}
      {sheet?.kind === "steps" && <StepsSheet />}
      {sheet?.kind === "pick-exercise" && <ExercisePickerSheet sport={false} />}
      {sheet?.kind === "pick-sport" && <ExercisePickerSheet sport />}
      {sheet?.kind === "log-set" && <LogSetSheet exerciseId={sheet.exerciseId} />}
      {sheet?.kind === "edit-set" && <EditSetSheet setId={sheet.setId} />}
      {sheet?.kind === "log-cardio" && <LogCardioSheet exerciseId={sheet.exerciseId} />}
      {sheet?.kind === "finish-session" && <FinishSheet />}
      {sheet?.kind === "plates" && <PlatesSheet weightKg={sheet.weightKg} />}
      {sheet?.kind === "session" && <SessionSheet sessionId={sheet.sessionId} />}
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
