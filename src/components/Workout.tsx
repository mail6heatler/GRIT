"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import {
  e1rm,
  hardSetsByMuscle,
  MUSCLES,
  MUSCLE_LABEL,
  restSecFor,
  volumeNote,
  weeklySetTarget,
  type Muscle,
} from "@/lib/engine";
import { minutesLabel, mmss, relativeDay, todayLocal } from "@/lib/dates";
import type { Profile, SetLog, WorkoutSession } from "@/lib/db";
import {
  logSet,
  readOpenSession,
  readRecentSessions,
  readSessionSets,
  readWeekSets,
  startSession,
} from "@/lib/repo";
import { findMovement } from "@/lib/exercises";
import { useUi } from "@/lib/store";
import { IconFlag, IconPlus, IconRepeat, IconTimer, IconWorkout } from "./icons";
import { OfflineChip } from "./Today";
import { Button, Card, n0 } from "./ui";

/** A clock that ticks only while something on screen is counting. */
function useNow(active: boolean, everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [active, everyMs]);
  return now;
}

export default function Workout({ profile }: { profile: Profile }) {
  const today = todayLocal();
  const open = useLiveQuery(() => readOpenSession(today), [today], undefined);
  // The database answers in a frame or two; a spinner would only flash.
  if (open === undefined) return null;
  return open ? <LiveSession session={open} /> : <WorkoutHome profile={profile} />;
}

// ---------------------------------------------------------------- not training

function WorkoutHome({ profile }: { profile: Profile }) {
  const { setSheet, setNote } = useUi();
  const recent = useLiveQuery(() => readRecentSessions(12), [], undefined);
  const today = todayLocal();
  const doneToday = recent?.filter((s) => s.date === today) ?? [];

  async function begin() {
    await startSession(today);
    setNote("Workout started. Add your first exercise.");
    setSheet({ kind: "pick-exercise" });
  }

  return (
    <div className="stagger flex flex-col gap-3">
      <header className="flex items-start justify-between gap-2">
        <h1 className="display text-[clamp(22px,6.6vw,28px)] leading-tight font-extrabold">Workout</h1>
        <OfflineChip />
      </header>

      <Card>
        <p className="text-[14px] text-mute">
          {doneToday.length > 0
            ? `${doneToday.length === 1 ? "One session" : `${doneToday.length} sessions`} done today. Another?`
            : profile.gymDaysPerWeek > 0
              ? `You set out to train ${profile.gymDaysPerWeek} ${profile.gymDaysPerWeek === 1 ? "day" : "days"} a week.`
              : "Ready when you are."}
        </p>
        <Button onClick={begin} className="mt-2.5 flex w-full items-center justify-center gap-2">
          <IconWorkout className="size-5" /> Start workout
        </Button>
        <Button
          kind="ghost"
          onClick={() => setSheet({ kind: "pick-sport" })}
          className="mt-2 flex w-full items-center justify-center gap-2"
        >
          <IconPlus className="size-5" /> Log a run or a sport
        </Button>
      </Card>

      <WeekVolume />

      {recent && recent.length > 0 && (
        <Card className="p-0">
          <h2 className="px-3.5 pt-3 pb-1 text-[14px] font-bold text-mute">Recent sessions</h2>
          <ul className="divide-y divide-line">
            {recent.map((s) => (
              <li key={s.id}>
                <SessionRow session={s} onOpen={() => setSheet({ kind: "session", sessionId: s.id })} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {recent && recent.length === 0 && (
        <p className="px-1 text-[14px] text-mute">
          Nothing logged yet. Start a workout and GRIT remembers every set, then tells you what to do next time.
        </p>
      )}
    </div>
  );
}

function SessionRow({ session, onOpen }: { session: WorkoutSession; onOpen: () => void }) {
  const sets = useLiveQuery(() => readSessionSets(session.id), [session.id], undefined);
  const names = [...new Set((sets ?? []).map((s) => s.exerciseName))];
  const hard = (sets ?? []).filter((s) => s.kind === "resistance").length;
  return (
    <button type="button" onClick={onOpen} className="w-full px-3.5 py-2.5 text-left active:opacity-70">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-bold">{relativeDay(session.date)}</span>
        <span className="num text-[13px] text-mute">
          {session.minutes ? minutesLabel(session.minutes) : ""}
          {session.kcal ? ` · ${n0(session.kcal)} kcal` : ""}
        </span>
      </div>
      <p className="truncate text-[13.5px] text-mute">
        {names.length > 0 ? names.join(", ") : "Nothing logged"}
        {hard > 0 && ` · ${hard} ${hard === 1 ? "set" : "sets"}`}
      </p>
    </button>
  );
}

/** The week against EVIDENCE §7.2's 10–20 hard sets a muscle. */
function WeekVolume() {
  const sets = useLiveQuery(readWeekSets, [], undefined);
  if (!sets) return null;
  const counted = hardSetsByMuscle(sets);
  const trained = MUSCLES.filter((m) => (counted[m] ?? 0) > 0).sort((a, b) => (counted[b] ?? 0) - (counted[a] ?? 0));
  const untrained = MUSCLES.filter((m) => (counted[m] ?? 0) === 0);
  const target = weeklySetTarget("novice");

  if (trained.length === 0) {
    return (
      <Card>
        <h2 className="text-[14px] font-bold text-mute">Last 7 days</h2>
        <p className="mt-1 text-[15px]">
          No hard sets yet. {target.lo}–{target.hi} a muscle each week is what builds it.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[14px] font-bold text-mute">Last 7 days · hard sets</h2>
        <span className="text-[13px] text-mute">
          aim {target.lo}–{target.hi}
        </span>
      </div>
      <ul className="mt-2 flex flex-col gap-1.5">
        {trained.map((m) => (
          <MuscleRow key={m} muscle={m} sets={counted[m] ?? 0} target={target} />
        ))}
      </ul>
      {untrained.length > 0 && (
        <p className="mt-2 text-[13px] text-mute">
          Nothing yet: {untrained.map((m) => MUSCLE_LABEL[m].toLowerCase()).join(", ")}.
        </p>
      )}
      <p className="mt-1.5 text-[12.5px] text-mute">A helper muscle counts half a set. EVIDENCE §7.2.</p>
    </Card>
  );
}

function MuscleRow({ muscle, sets, target }: { muscle: Muscle; sets: number; target: { lo: number; hi: number } }) {
  const pct = Math.min(100, (sets / target.hi) * 100);
  // Under the range is quiet, inside it is the brand, past it is turmeric: a warning, not an error.
  const colour = sets < target.lo ? "bg-mute/50" : sets <= 20 ? "bg-brand" : "bg-tur";
  return (
    <li title={volumeNote(muscle, sets)}>
      <div className="flex items-baseline justify-between gap-2 text-[14px]">
        <span>{MUSCLE_LABEL[muscle]}</span>
        <span className="num font-bold">{Math.round(sets * 10) / 10}</span>
      </div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-line">
        <div className={`h-full rounded ${colour} transition-[width] duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </li>
  );
}

// -------------------------------------------------------------------- training

function LiveSession({ session }: { session: WorkoutSession }) {
  const { setSheet } = useUi();
  const sets = useLiveQuery(() => readSessionSets(session.id), [session.id], undefined);
  const now = useNow(true);
  const elapsedSec = Math.max(0, (now - session.startedAt) / 1000);

  // Exercises in the order they were first worked, each with its sets.
  const groups: { id: string; name: string; sets: SetLog[] }[] = [];
  for (const s of sets ?? []) {
    const g = groups.find((x) => x.id === s.exerciseId);
    if (g) g.sets.push(s);
    else groups.push({ id: s.exerciseId, name: s.exerciseName, sets: [s] });
  }

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="display text-[clamp(22px,6.6vw,28px)] leading-tight font-extrabold">Workout</h1>
          <p className="num flex items-center gap-1.5 text-[14px] text-mute">
            <IconTimer className="size-4" /> {mmss(elapsedSec)}
            {groups.length > 0 && <span className="text-mute">· {(sets ?? []).length} logged</span>}
          </p>
        </div>
        <Button
          kind="ghost"
          onClick={() => setSheet({ kind: "finish-session" })}
          className="flex shrink-0 items-center gap-1.5"
        >
          <IconFlag className="size-4" /> Finish
        </Button>
      </header>
      <OfflineChip />

      {groups.map((g) => (
        <ExerciseGroup key={g.id} group={g} sessionId={session.id} date={session.date} />
      ))}

      {groups.length === 0 && (
        <Card>
          <p className="text-[15px]">Nothing logged yet.</p>
          <p className="mt-0.5 text-[14px] text-mute">
            Add the first exercise. GRIT fills in last time&apos;s weight, so a set is two taps.
          </p>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => setSheet({ kind: "pick-exercise" })} className="flex items-center justify-center gap-1.5">
          <IconPlus className="size-5" /> Exercise
        </Button>
        <Button
          kind="ghost"
          onClick={() => setSheet({ kind: "pick-sport" })}
          className="flex items-center justify-center gap-1.5"
        >
          <IconPlus className="size-5" /> Sport
        </Button>
      </div>
    </div>
  );
}

function ExerciseGroup({
  group,
  sessionId,
  date,
}: {
  group: { id: string; name: string; sets: SetLog[] };
  sessionId: string;
  date: string;
}) {
  const { setSheet, setRest, setNote } = useUi();
  const movement = findMovement(group.id);
  const cardio = group.sets[0]?.kind === "cardio";
  const last = group.sets[group.sets.length - 1]!;
  const unit = last.seconds ? "s" : "";

  // The best single set of the day, as an estimated 1RM (EVIDENCE §7.5).
  const best = group.sets
    .map((s) => (s.weightKg && s.reps ? e1rm(s.weightKg, s.reps, s.rir ?? 0) : null))
    .reduce<number | null>((a, f) => (f && (a === null || f.value > a) ? f.value : a), null);

  /** One tap: the same set again. The commonest thing a lifter does. */
  async function repeat() {
    if (!movement) return;
    await logSet({
      sessionId,
      date,
      movement,
      order: Date.now(),
      weightKg: last.weightKg,
      reps: last.reps,
      rir: last.rir,
    });
    const sec = restSecFor(!!movement.compound);
    setRest({ until: Date.now() + sec * 1000, totalSec: sec, label: movement.name });
    setNote(null);
  }

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="display text-[17px] font-extrabold">{group.name}</h2>
        {best !== null && (
          <span className="num text-[12.5px] text-mute" title="Estimated 1RM, EVIDENCE §7.5">
            ~{Math.round(best)} kg max
          </span>
        )}
      </div>

      <ul className="mt-1.5 flex flex-col gap-1">
        {group.sets.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => setSheet({ kind: "edit-set", setId: s.id })}
              className="flex w-full items-baseline justify-between gap-2 py-0.5 text-left active:opacity-70"
            >
              <span className="text-[13px] text-mute">{s.kind === "cardio" ? s.effortLabel : `Set ${i + 1}`}</span>
              <span className="num text-[15px] font-bold">
                {s.kind === "cardio"
                  ? `${s.minutes} min${s.kcal ? ` · ${n0(s.kcal)} kcal` : ""}`
                  : `${s.weightKg ? `${s.weightKg} kg × ` : ""}${s.reps ?? 0}${unit}${
                      s.rir !== undefined ? ` @${s.rir}` : ""
                    }`}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {!cardio && (
        <div className="mt-2 flex gap-2">
          <Button onClick={repeat} className="flex flex-1 items-center justify-center gap-1.5">
            <IconRepeat className="size-4" />
            {last.weightKg ? `${last.weightKg} × ${last.reps}${unit}` : `${last.reps}${unit}`}
          </Button>
          <Button kind="ghost" onClick={() => setSheet({ kind: "log-set", exerciseId: group.id })} className="shrink-0">
            Change
          </Button>
        </div>
      )}
      {cardio && (
        <Button
          kind="ghost"
          onClick={() => setSheet({ kind: "log-cardio", exerciseId: group.id })}
          className="mt-2 w-full"
        >
          Add another bout
        </Button>
      )}
    </Card>
  );
}

/**
 * The rest countdown, above the tab bar and across every screen: resting is exactly when
 * people wander off to Today or Weight, and the timer has to follow them.
 */
export function RestPill() {
  const { rest, setRest } = useUi();
  const now = useNow(!!rest, 250);
  if (!rest) return null;
  const leftSec = (rest.until - now) / 1000;
  const done = leftSec <= 0;
  const pct = Math.max(0, Math.min(100, (leftSec / rest.totalSec) * 100));

  return (
    <div
      role="status"
      className="rise fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md overflow-hidden rounded-2xl bg-ink text-bg shadow-lg md:left-28"
    >
      <div className="flex items-center gap-3 px-3.5 py-2.5">
        <IconTimer className="size-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="num text-[17px] leading-tight font-extrabold">
            {done ? "Rest over" : mmss(leftSec)}
          </p>
          <p className="truncate text-[12.5px] opacity-70">{rest.label}</p>
        </div>
        {!done && (
          <button
            type="button"
            onClick={() => setRest({ ...rest, until: rest.until + 30_000, totalSec: rest.totalSec + 30 })}
            className="num min-h-9 rounded-lg px-2 text-[14px] font-bold opacity-80"
          >
            +30s
          </button>
        )}
        <button type="button" onClick={() => setRest(null)} className="min-h-9 rounded-lg px-2 text-[14px] font-bold">
          {done ? "Got it" : "Skip"}
        </button>
      </div>
      <div className="h-1 bg-bg/20">
        <div className="h-full bg-bg/80 transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
