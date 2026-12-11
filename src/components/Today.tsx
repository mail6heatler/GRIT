"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import {
  ageOn,
  DEFAULT_STEPS,
  dayBurn,
  fig,
  mifflinRee,
  neatBaseline,
  stepsKcal,
} from "@/lib/engine";
import { dayLine, dayNumber, firstName, greeting, longDate, relativeDay, streakOf, todayLocal } from "@/lib/dates";
import type { Profile } from "@/lib/db";
import { readDay, readDayExercise, readLatestTarget, readLatestWeighIn, readLoggedDays, readTypicalSteps } from "@/lib/repo";
import { useUi } from "@/lib/store";
import { IconWifiOff, IconWorkout } from "./icons";
import { Logo } from "./Logo";
import { Avatar } from "./Setup";
import { Bar, Button, Card, CountUp, fmt, n0, Ring } from "./ui";

export function OfflineChip() {
  const offline = useUi((s) => !s.online);
  if (!offline) return null;
  return (
    <span className="inline-flex self-start items-center gap-1 rounded-full bg-tur-soft px-2.5 py-1 text-[13px] font-bold text-tur-ink">
      <IconWifiOff className="size-3.5" /> Offline, saved on phone
    </span>
  );
}

export default function Today({ profile }: { profile: Profile }) {
  const today = todayLocal();
  const target = useLiveQuery(readLatestTarget, [], null);
  const weigh = useLiveQuery(readLatestWeighIn, [], null);
  const day = useLiveQuery(() => readDay(today), [today], null);
  const usual = useLiveQuery(() => readTypicalSteps(today), [today], undefined);
  const logged = useLiveQuery(readLoggedDays, [], undefined);
  const training = useLiveQuery(() => readDayExercise(today), [today], undefined);
  const { setSheet, setOverlay, setTab } = useUi();
  const [why, setWhy] = useState(false);
  // Read once per mount: the heading must not change under you while you are reading it.
  const [hello] = useState(greeting);
  const who = firstName(profile.name);
  const line = logged
    ? dayLine({ day: dayNumber(profile.createdAt, today), streak: streakOf(logged, today), loggedToday: logged.includes(today) })
    : "";

  const kg = weigh?.weightKg ?? 70;
  const ree = mifflinRee({ sex: profile.sex, kg, cm: profile.heightCm, age: ageOn(profile.ageYears, profile.ageAsOf, today) });
  const typed = typeof day?.steps === "number";
  // Not typed yet today: guess from the last two weeks once there are a few days, else the default.
  const steps = typed
    ? fig(day!.steps!, "steps", "measured")
    : fig(usual ?? DEFAULT_STEPS[profile.dayActivity], "steps", "estimated");
  /* Steps a logged walk or run already accounts for come off the day's count before it is
     priced, or the same walking gets paid for twice (EVIDENCE §3.5). */
  const covered = training?.stepsCovered ?? 0;
  const netSteps = Math.max(0, steps.value - covered);
  const stepK = stepsKcal(netSteps, kg);
  const exerciseKcal = training?.kcal ?? 0;
  const eaten = fig(0, "kcal", "measured");
  const goal = target ? fig(target.kcal, "kcal", "modeled") : null;
  // Food logging arrives in Step 3; until then digestion is estimated from the day's goal.
  const burn = dayBurn({
    reeKcal: ree.value,
    neatBaselineKcal: neatBaseline(ree.value, profile.dayActivity).value,
    stepsKcal: stepK.value,
    exerciseKcal,
    intakeKcal: eaten.value > 0 ? eaten.value : (goal?.value ?? 0),
  });
  const left = goal ? Math.max(0, goal.value - eaten.value) : 0;

  return (
    <div className="stagger flex flex-col gap-3">
      {/* The greeting is the widest text on the screen, and a long name or a 15-letter
          weekday must not cut it off: it is sized in vw, wraps to a second line, and the
          only thing sharing its row is the 40px avatar. The offline chip used to sit here
          too, which left the greeting about a third of a narrow phone. */}
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {/* The one place in the app that says whose app this is. It shares the date's
              line so it costs no height on a screen meant to be read at a glance. */}
          <p className="flex items-center gap-1.5 text-[clamp(12.5px,3.6vw,14px)] text-mute">
            <Logo size={22} color="var(--ink)" />
            <span className="display font-extrabold tracking-[0.06em] text-ink">GRIT</span>
            <span aria-hidden>·</span>
            <span className="truncate">{longDate(today)}</span>
          </p>
          <h1 className="display text-[clamp(21px,6.6vw,28px)] leading-[1.15] font-extrabold text-balance">
            {hello}
            {who && <>, {who}</>}
          </h1>
          {line && <p className="mt-0.5 text-[clamp(12.5px,3.5vw,13.5px)] text-mute">{line}</p>}
        </div>
        <button type="button" onClick={() => setOverlay("settings")} aria-label="Settings and profile" className="shrink-0">
          <Avatar name={profile.name} photo={profile.photo} size={40} />
        </button>
      </header>
      <OfflineChip />

      <Card>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
          <Ring value={eaten.value} max={goal?.value ?? 1}>
            <span className="display num block text-[26px] leading-none font-extrabold tracking-tight">
              <CountUp value={left} />
            </span>
            <span className="mt-1 block text-[12.5px] leading-none text-mute">kcal left</span>
          </Ring>
          <dl className="grid gap-1.5 text-[15px]">
            <Row k="Eaten" v={n0(eaten.value)} />
            <Row k="Goal" v={goal ? n0(goal.value) : "…"} />
            <Row k="Burn today" v={fmt(burn, { unit: false })} />
          </dl>
        </div>
        {target && (
          <>
            <button type="button" onClick={() => setWhy(!why)} className="mt-2 min-h-9 text-[14px] font-bold text-brand-ink" aria-expanded={why}>
              {why ? "Hide" : `Why ${n0(target.kcal)}?`}
            </button>
            {why && <p className="text-[14px] leading-snug text-mute">{target.rationale}</p>}
            {target.flags.includes("kcal-floor") && (
              <p className="mt-1 text-[14px] font-semibold text-tur-ink">Safety check: GRIT will not set your goal lower than this.</p>
            )}
          </>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-[14px] text-mute">Protein</p>
          <p className="num font-bold">
            0 / {target ? n0(target.proteinG) : "…"} g
          </p>
          <Bar value={0} max={target?.proteinG ?? 1} />
        </Card>
        <Card onClick={() => setSheet({ kind: "steps" })}>
          <p className="text-[14px] text-mute">Steps</p>
          {typed ? (
            <p className="num font-bold">{n0(steps.value)}</p>
          ) : (
            <p className="font-bold text-brand-ink">Add steps</p>
          )}
          <p className="text-[13px] text-mute">
            {typed ? fmt(stepK) : `guessing ${n0(steps.value)}`}
            {covered > 0 && ` · ${n0(covered)} already in your session`}
          </p>
        </Card>
      </div>

      <Card onClick={() => setTab("workout")}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] text-mute">Training</p>
            {training?.open ? (
              <p className="font-bold text-brand-ink">Workout running — finish it</p>
            ) : exerciseKcal > 0 ? (
              <p className="num font-bold">
                {n0(exerciseKcal)} kcal{" "}
                <span className="font-normal text-mute">
                  · {training!.sessions > 0 ? `${training!.sessions} ${training!.sessions === 1 ? "session" : "sessions"}` : "cardio"}
                </span>
              </p>
            ) : (
              <p className="font-bold text-brand-ink">Log a workout</p>
            )}
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
            <IconWorkout className="size-5" />
          </span>
        </div>
      </Card>

      <Card className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[14px] text-mute">Weight</p>
          {weigh ? (
            <p className="num font-bold">
              {weigh.weightKg.toFixed(1)} kg <span className="font-normal text-mute">· {relativeDay(weigh.date, today)}</span>
            </p>
          ) : (
            <p className="font-bold">No weigh-in yet</p>
          )}
        </div>
        <Button onClick={() => setSheet({ kind: "weighin" })} className="shrink-0">
          Weigh in
        </Button>
      </Card>

      <p className="px-1 text-[14px] text-mute">Food arrives in Step 3.</p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-mute">{k}</dt>
      <dd className="num font-bold">{v}</dd>
    </div>
  );
}
