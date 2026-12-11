"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import {
  DEFAULT_BAR_KG,
  BARS,
  loadPlates,
  MUSCLE_LABEL,
  netMetKcal,
  platesLabel,
  RESISTANCE_MODERATE_MET,
  RESISTANCE_VIGOROUS_MET,
  restSecFor,
  smallestJumpKg,
  suggestNext,
  type BarId,
  type Muscle,
} from "@/lib/engine";
import { minutesLabel, relativeDay, todayLocal } from "@/lib/dates";
import { getDb, type SetLog } from "@/lib/db";
import { canDo, defaultEffort, searchLibrary, type Effort, type Movement } from "@/lib/exercises";
import {
  deleteSession,
  deleteSet,
  finishSession,
  liftingMinutes,
  logCardio,
  logSet,
  readLastSetsFor,
  readLatestWeighIn,
  readMovement,
  readMovements,
  readOpenSession,
  readProfile,
  readRecentExerciseIds,
  readSession,
  readSessionSets,
  startSession,
  updateSet,
} from "@/lib/repo";
import { useUi } from "@/lib/store";
import { IconSearch, IconTrash } from "./icons";
import { Button, Card, Chip, n0, NumberField, Sheet } from "./ui";

/** Reps in reserve (EVIDENCE §7.4). 2 is the middle of the productive range. */
const RIR_CHOICES = [0, 1, 2, 3, 4];
const RIR_LABEL: Record<number, string> = {
  0: "failure",
  1: "1 left",
  2: "2 left",
  3: "3 left",
  4: "4+ left",
};
const DEFAULT_RIR = 2;

// ------------------------------------------------------------------ the picker

/**
 * Pick a movement. Opens on what you actually use: the exercises logged in the last month,
 * most-used first. Everything the gym can do is below that, and the rest behind a switch.
 */
export function ExercisePickerSheet({ sport }: { sport: boolean }) {
  const { setSheet } = useUi();
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const profile = useLiveQuery(readProfile, [], null);
  const movements = useLiveQuery(readMovements, [], undefined);
  const recentIds = useLiveQuery(() => readRecentExerciseIds(), [], undefined);

  const have = useMemo(() => ["bodyweight" as const, ...(profile?.equipment ?? [])], [profile?.equipment]);

  const list = useMemo(() => {
    if (!movements) return [];
    let out = movements.filter((m) => (sport ? m.kind === "cardio" : m.kind === "resistance"));
    /* The equipment answer in Setup is a rough sketch; what you have actually logged is a
       fact. An exercise you have done before is never filtered out of your own list,
       whatever the gym was described as having. */
    const done = new Set(recentIds ?? []);
    if (!all) out = out.filter((m) => canDo(m, have) || done.has(m.id));
    if (muscle) out = out.filter((m) => m.primary.includes(muscle) || (m.secondary ?? []).includes(muscle));
    out = searchLibrary(q, out);
    const rank = new Map((recentIds ?? []).map((id, i) => [id, i]));
    return out.sort((a, b) => {
      const ra = rank.get(a.id) ?? 999;
      const rb = rank.get(b.id) ?? 999;
      return ra !== rb ? ra - rb : a.name.localeCompare(b.name);
    });
  }, [movements, sport, all, have, muscle, q, recentIds]);

  const musclesInUse = sport ? [] : (Object.keys(MUSCLE_LABEL) as Muscle[]);

  async function choose(m: Movement) {
    // Starting the session here means "add a sport" works straight from the home screen
    // without a workout already running.
    await startSession();
    setSheet(m.kind === "cardio" ? { kind: "log-cardio", exerciseId: m.id } : { kind: "log-set", exerciseId: m.id });
  }

  return (
    <Sheet title={sport ? "Which sport?" : "Which exercise?"} onClose={() => setSheet(null)}>
      <label className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2">
        <IconSearch className="size-4 shrink-0 text-mute" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={sport ? "Running, football, swimming…" : "Bench, squat, curl…"}
          aria-label="Search exercises"
          className="w-full min-w-0 bg-transparent text-[16px] outline-none"
        />
      </label>

      {!sport && (
        <div className="mt-2 -mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1">
          <Chip on={muscle === null} onClick={() => setMuscle(null)}>
            All
          </Chip>
          {musclesInUse.map((m) => (
            <Chip key={m} on={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>
              {MUSCLE_LABEL[m]}
            </Chip>
          ))}
        </div>
      )}

      <ul className="mt-2 max-h-[46vh] overflow-y-auto">
        {list.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => choose(m)}
              className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line px-1 text-left active:opacity-70"
            >
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold">{m.name}</span>
                <span className="block truncate text-[12.5px] text-mute">
                  {m.kind === "cardio"
                    ? (m.efforts ?? []).map((e) => e.label).join(" · ")
                    : m.primary.map((p) => MUSCLE_LABEL[p]).join(", ")}
                </span>
              </span>
              {m.gear.length === 0 && <span className="shrink-0 text-[12px] text-mute">bodyweight</span>}
            </button>
          </li>
        ))}
        {list.length === 0 && (
          <li className="py-6 text-center text-[14px] text-mute">
            Nothing matches. {!all && "Your gym may not have the kit — try everything."}
          </li>
        )}
      </ul>

      {!all && (
        <Button kind="quiet" onClick={() => setAll(true)} className="mt-2 w-full">
          Show everything, not just my gym
        </Button>
      )}
    </Sheet>
  );
}

// -------------------------------------------------------------- logging a set

export function LogSetSheet({ exerciseId }: { exerciseId: string }) {
  const { setSheet, setRest } = useUi();
  const today = todayLocal();
  const movement = useLiveQuery(() => readMovement(exerciseId), [exerciseId], undefined);
  const session = useLiveQuery(() => readOpenSession(today), [today], undefined);
  const sessionSets = useLiveQuery(
    () => (session ? readSessionSets(session.id) : Promise.resolve([])),
    [session?.id],
    [],
  );
  const lastTime = useLiveQuery(
    () => readLastSetsFor(exerciseId, session?.id),
    [exerciseId, session?.id],
    undefined,
  );

  const mine = sessionSets.filter((s) => s.exerciseId === exerciseId);
  const previous = mine[mine.length - 1];
  const step = movement ? smallestJumpKg({ barbell: !!movement.barbell }) : 2.5;
  const suggestion =
    movement && movement.range && lastTime && lastTime.length > 0
      ? suggestNext({ last: lastTime, range: movement.range, stepKg: step })
      : null;

  // What the fields open on: this session's last set, else last session's suggestion,
  // else the bottom of the rep range. Typing is the exception, not the rule.
  const openWeight = previous?.weightKg ?? suggestion?.weightKg.value ?? "";
  const openReps = previous?.reps ?? suggestion?.reps ?? movement?.range?.lo ?? 8;

  const [weight, setWeight] = useState<string | null>(null);
  const [reps, setReps] = useState<string | null>(null);
  const [rir, setRir] = useState<number>(previous?.rir ?? DEFAULT_RIR);

  if (movement === undefined || session === undefined) return null;
  if (!movement || !session) {
    return (
      <Sheet title="Log a set" onClose={() => setSheet(null)}>
        <p className="text-[15px] text-mute">That exercise is no longer in the library.</p>
      </Sheet>
    );
  }

  const shownWeight = weight ?? (openWeight === "" ? "" : String(openWeight));
  const shownReps = reps ?? String(openReps);
  const kg = Number(shownWeight);
  const n = Number(shownReps);
  const needsWeight = !movement.bodyweight;
  const validWeight = !needsWeight || (shownWeight !== "" && kg > 0 && kg <= 500);
  const validReps = shownReps !== "" && Number.isInteger(n) && n > 0 && n <= 999;
  const valid = validWeight && validReps;
  const plates = movement.barbell && kg > 0 ? loadPlates(kg, DEFAULT_BAR_KG) : null;

  async function save() {
    if (!valid || !movement || !session) return;
    await logSet({
      sessionId: session.id,
      date: session.date,
      movement,
      order: Date.now(),
      weightKg: needsWeight ? kg : undefined,
      reps: n,
      rir,
    });
    const sec = restSecFor(!!movement.compound);
    setRest({ until: Date.now() + sec * 1000, totalSec: sec, label: movement.name });
    setSheet(null);
  }

  return (
    <Sheet title={movement.name} onClose={() => setSheet(null)}>
      {suggestion && mine.length === 0 && (
        <div className="mb-3 rounded-xl bg-brand-soft px-3 py-2">
          <p className="text-[14px] font-bold text-brand-ink">
            {suggestion.action === "add-load"
              ? "Time to go up"
              : suggestion.action === "back-off"
                ? "Take a step back"
                : "One more rep"}
          </p>
          <p className="text-[13.5px] text-mute">{suggestion.why}</p>
        </div>
      )}
      {!suggestion && lastTime && lastTime.length === 0 && (
        <p className="mb-3 text-[14px] text-mute">
          First time logging this. Pick something you can do for {movement.range?.lo}–{movement.range?.hi}{" "}
          {movement.seconds ? "seconds" : "reps"} with two left in the tank.
        </p>
      )}

      <div className={needsWeight ? "grid grid-cols-2 gap-2" : ""}>
        {needsWeight && (
          <NumberField
            id="set-weight"
            label="Weight"
            value={shownWeight}
            onChange={setWeight}
            suffix="kg"
            step={step}
            decimal
            autoFocus
          />
        )}
        <NumberField
          id="set-reps"
          label={movement.seconds ? "Seconds" : "Reps"}
          value={shownReps}
          onChange={setReps}
          autoFocus={!needsWeight}
        />
      </div>
      {!valid && (shownWeight !== "" || shownReps !== "") && (
        <p className="mt-1 text-[13px] font-semibold text-bad">
          {validWeight ? "Reps: a whole number." : "Weight: up to 500 kg."}
        </p>
      )}

      {plates && (
        <button
          type="button"
          onClick={() => setSheet({ kind: "plates", weightKg: kg, barbell: true })}
          className="mt-2 flex w-full items-baseline justify-between gap-2 rounded-xl border border-line px-3 py-2 text-left active:opacity-70"
        >
          <span className="text-[13px] text-mute">Per side, 20 kg bar</span>
          <span className="num text-[14px] font-bold">
            {platesLabel(plates.perSide)}
            {plates.shortByKg > 0 && <span className="font-normal text-mute"> · {plates.total.value} kg</span>}
          </span>
        </button>
      )}

      <p className="mt-3 mb-1.5 text-[13px] font-semibold text-mute">How many reps left in the tank?</p>
      <div className="flex flex-wrap gap-1.5">
        {RIR_CHOICES.map((r) => (
          <Chip key={r} on={rir === r} onClick={() => setRir(r)}>
            {RIR_LABEL[r]}
          </Chip>
        ))}
      </div>

      <Button onClick={save} disabled={!valid} className="mt-4 w-full">
        {mine.length === 0 ? "Log set" : `Log set ${mine.length + 1}`}
      </Button>
    </Sheet>
  );
}

export function EditSetSheet({ setId }: { setId: string }) {
  const { setSheet } = useUi();
  const row = useLiveQuery(() => getDb().setLogs.get(setId), [setId], undefined);
  const [weight, setWeight] = useState<string | null>(null);
  const [reps, setReps] = useState<string | null>(null);
  const [rir, setRir] = useState<number | null>(null);

  if (row === undefined) return null;
  if (!row || row.deleted) {
    return (
      <Sheet title="Set" onClose={() => setSheet(null)}>
        <p className="text-[15px] text-mute">That set is gone.</p>
      </Sheet>
    );
  }
  if (row.kind === "cardio") return <EditCardioSheet row={row} />;

  const shownWeight = weight ?? (row.weightKg === undefined ? "" : String(row.weightKg));
  const shownReps = reps ?? String(row.reps ?? "");
  const shownRir = rir ?? row.rir ?? DEFAULT_RIR;
  const kg = Number(shownWeight);
  const n = Number(shownReps);
  const valid = Number.isInteger(n) && n > 0 && n <= 999 && (shownWeight === "" || (kg > 0 && kg <= 500));

  return (
    <Sheet title={row.exerciseName} onClose={() => setSheet(null)}>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          id="edit-weight"
          label="Weight"
          value={shownWeight}
          onChange={setWeight}
          suffix="kg"
          step={2.5}
          decimal
        />
        <NumberField
          id="edit-reps"
          label={row.seconds ? "Seconds" : "Reps"}
          value={shownReps}
          onChange={setReps}
        />
      </div>
      <p className="mt-3 mb-1.5 text-[13px] font-semibold text-mute">Reps left in the tank</p>
      <div className="flex flex-wrap gap-1.5">
        {RIR_CHOICES.map((r) => (
          <Chip key={r} on={shownRir === r} onClick={() => setRir(r)}>
            {RIR_LABEL[r]}
          </Chip>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          kind="ghost"
          onClick={async () => {
            await deleteSet(row.id);
            setSheet(null);
          }}
          className="flex items-center gap-1.5"
        >
          <IconTrash className="size-5" /> Delete
        </Button>
        <Button
          onClick={async () => {
            if (!valid) return;
            await updateSet({
              ...row,
              weightKg: shownWeight === "" ? undefined : kg,
              reps: n,
              rir: shownRir,
            });
            setSheet(null);
          }}
          disabled={!valid}
          className="flex-1"
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}

function EditCardioSheet({ row }: { row: SetLog }) {
  const { setSheet } = useUi();
  return (
    <Sheet title={row.exerciseName} onClose={() => setSheet(null)}>
      <dl className="flex flex-col gap-1 text-[15px]">
        <Line k="Effort" v={row.effortLabel ?? "—"} />
        <Line k="Time" v={minutesLabel(row.minutes ?? 0)} />
        {row.kcal !== undefined && <Line k="Burned, net" v={`about ${n0(row.kcal)} kcal`} />}
        {row.stepsCovered ? <Line k="Steps it covers" v={n0(row.stepsCovered)} /> : null}
      </dl>
      {row.cite && <p className="mt-2 text-[12.5px] text-mute">Energy cost from {row.cite}.</p>}
      <Button
        kind="ghost"
        onClick={async () => {
          await deleteSet(row.id);
          setSheet(null);
        }}
        className="mt-4 flex w-full items-center justify-center gap-1.5"
      >
        <IconTrash className="size-5" /> Delete
      </Button>
    </Sheet>
  );
}

// ------------------------------------------------------------ logging a sport

export function LogCardioSheet({ exerciseId }: { exerciseId: string }) {
  const { setSheet, setNote } = useUi();
  const today = todayLocal();
  const movement = useLiveQuery(() => readMovement(exerciseId), [exerciseId], undefined);
  const session = useLiveQuery(() => readOpenSession(today), [today], undefined);
  const weigh = useLiveQuery(readLatestWeighIn, [], null);
  const [minutes, setMinutes] = useState("30");
  const [effortIdx, setEffortIdx] = useState(0);

  if (movement === undefined || session === undefined) return null;
  if (!movement || !session) {
    return (
      <Sheet title="Log a sport" onClose={() => setSheet(null)}>
        <p className="text-[15px] text-mute">That activity is no longer in the library.</p>
      </Sheet>
    );
  }

  const efforts: Effort[] = movement.efforts ?? [];
  const effort = efforts[effortIdx] ?? defaultEffort(movement);
  const mins = Number(minutes);
  const valid = minutes !== "" && Number.isInteger(mins) && mins > 0 && mins <= 480;
  const kg = weigh?.weightKg;
  const kcal = effort && kg && valid ? Math.round(netMetKcal(effort.met, kg, mins).value) : null;

  return (
    <Sheet title={movement.name} onClose={() => setSheet(null)}>
      {efforts.length > 1 && (
        <>
          <p className="mb-1.5 text-[13px] font-semibold text-mute">How hard?</p>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {efforts.map((e, i) => (
              <Chip key={e.label} on={effortIdx === i} onClick={() => setEffortIdx(i)}>
                {e.label}
              </Chip>
            ))}
          </div>
        </>
      )}

      <NumberField id="cardio-minutes" label="How long" value={minutes} onChange={setMinutes} suffix="min" autoFocus />
      {!valid && minutes !== "" && <p className="mt-1 text-[13px] font-semibold text-bad">Up to 480 minutes.</p>}

      {kcal !== null && (
        <p className="mt-2 text-[14px] text-mute">
          About <b className="num text-ink">{n0(kcal)} kcal</b>, net of what you would have burned sitting still.
        </p>
      )}
      {!kg && <p className="mt-2 text-[14px] text-mute">Weigh in and GRIT can price this in calories too.</p>}
      {effort && <p className="mt-1 text-[12.5px] text-mute">{effort.met} MET · {effort.cite}</p>}

      <Button
        onClick={async () => {
          if (!valid || !effort || !session) return;
          await logCardio({
            sessionId: session.id,
            date: session.date,
            movement,
            order: Date.now(),
            minutes: mins,
            effort,
          });
          setSheet(null);
          setNote(`${movement.name} logged.`);
        }}
        disabled={!valid}
        className="mt-4 w-full"
      >
        Log it
      </Button>
    </Sheet>
  );
}

// ------------------------------------------------------------------ the plates

export function PlatesSheet({ weightKg }: { weightKg: number }) {
  const { setSheet } = useUi();
  const [target, setTarget] = useState(String(weightKg || 60));
  const [bar, setBar] = useState<BarId>("olympic");
  const barKg = BARS.find((b) => b.id === bar)?.kg ?? DEFAULT_BAR_KG;
  const kg = Number(target);
  const load = loadPlates(Number.isFinite(kg) ? kg : 0, barKg);

  return (
    <Sheet title="What goes on the bar" onClose={() => setSheet(null)}>
      <NumberField id="plate-target" label="Target weight" value={target} onChange={setTarget} suffix="kg" step={2.5} decimal />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {BARS.map((b) => (
          <Chip key={b.id} on={bar === b.id} onClick={() => setBar(b.id)}>
            {b.label} {b.kg > 0 && `· ${b.kg}`}
          </Chip>
        ))}
      </div>

      <Card className="mt-3">
        {load.tooLight ? (
          <p className="text-[15px]">The bar alone is {barKg} kg — heavier than that.</p>
        ) : (
          <>
            <p className="text-[13px] text-mute">Each side</p>
            <p className="display num text-[26px] leading-tight font-extrabold">{platesLabel(load.perSide)}</p>
            <p className="num mt-1 text-[14px] text-mute">
              = {load.total.value} kg on the bar
              {load.shortByKg > 0 && ` · ${load.shortByKg} kg short of ${kg}, which this gym cannot load`}
            </p>
          </>
        )}
      </Card>
      <Button onClick={() => setSheet(null)} className="mt-4 w-full">
        Done
      </Button>
    </Sheet>
  );
}

// ------------------------------------------------------------------- finishing

export function FinishSheet() {
  const { setSheet, setNote } = useUi();
  const today = todayLocal();
  const session = useLiveQuery(() => readOpenSession(today), [today], undefined);
  const sets = useLiveQuery(
    () => (session ? readSessionSets(session.id) : Promise.resolve([])),
    [session?.id],
    [],
  );
  const weigh = useLiveQuery(readLatestWeighIn, [], null);
  const [minutes, setMinutes] = useState<string | null>(null);
  const [met, setMet] = useState(RESISTANCE_MODERATE_MET);
  const [note, setLocalNote] = useState("");

  if (session === undefined) return null;
  if (!session) {
    return (
      <Sheet title="Finish" onClose={() => setSheet(null)}>
        <p className="text-[15px] text-mute">No workout is running.</p>
      </Sheet>
    );
  }

  const lifting = sets.filter((s) => s.kind === "resistance");
  const cardioMin = sets.reduce((s, x) => s + (x.kind === "cardio" ? (x.minutes ?? 0) : 0), 0);
  const suggested = liftingMinutes(session, sets);
  const shown = minutes ?? String(suggested);
  const mins = Number(shown);
  const valid = shown !== "" && Number.isInteger(mins) && mins >= 0 && mins <= 480;
  const kg = weigh?.weightKg;
  const kcal = lifting.length > 0 && kg && valid ? Math.round(netMetKcal(met, kg, mins).value) : 0;

  return (
    <Sheet title="Finish workout" onClose={() => setSheet(null)}>
      {lifting.length === 0 && sets.length === 0 ? (
        <p className="mb-3 text-[15px] text-mute">Nothing was logged, so there is nothing to save.</p>
      ) : (
        <p className="mb-3 text-[15px] text-mute">
          {lifting.length} {lifting.length === 1 ? "set" : "sets"} of lifting
          {cardioMin > 0 && `, plus ${minutesLabel(cardioMin)} of cardio`}.
        </p>
      )}

      {lifting.length > 0 && (
        <>
          <NumberField id="finish-minutes" label="Time lifting" value={shown} onChange={setMinutes} suffix="min" />
          {cardioMin > 0 && (
            <p className="mt-1 text-[12.5px] text-mute">
              Your {minutesLabel(cardioMin)} of cardio is already counted on its own, so it is not in this number.
            </p>
          )}
          <p className="mt-3 mb-1.5 text-[13px] font-semibold text-mute">How did it feel?</p>
          <div className="flex flex-wrap gap-1.5">
            <Chip on={met === RESISTANCE_MODERATE_MET} onClick={() => setMet(RESISTANCE_MODERATE_MET)}>
              Steady
            </Chip>
            <Chip on={met === RESISTANCE_VIGOROUS_MET} onClick={() => setMet(RESISTANCE_VIGOROUS_MET)}>
              Hard, barely rested
            </Chip>
          </div>
          {kcal > 0 && (
            <p className="mt-2 text-[14px] text-mute">
              About <b className="num text-ink">{n0(kcal)} kcal</b> for the lifting, net of resting.
            </p>
          )}
          {!kg && <p className="mt-2 text-[14px] text-mute">Weigh in and GRIT can price your lifting too.</p>}
        </>
      )}

      <label htmlFor="finish-note" className="mt-3 block rounded-xl border border-line bg-card px-3 py-2">
        <span className="block text-[13px] font-semibold text-mute">Anything to remember? (optional)</span>
        <input
          id="finish-note"
          value={note}
          onChange={(e) => setLocalNote(e.target.value)}
          maxLength={200}
          placeholder="Left shoulder felt tight"
          className="w-full min-w-0 bg-transparent text-[16px] outline-none"
        />
      </label>

      <div className="mt-4 flex gap-2">
        <Button
          kind="ghost"
          onClick={async () => {
            await deleteSession(session.id);
            setSheet(null);
            setNote("Workout thrown away.");
          }}
          className="shrink-0"
        >
          Discard
        </Button>
        <Button
          onClick={async () => {
            if (!valid) return;
            const done = await finishSession(session.id, { minutes: mins, met, note });
            setSheet(null);
            setNote(
              done?.kcal
                ? `Workout saved. About ${n0(done.kcal)} kcal of lifting.`
                : "Workout saved.",
            );
          }}
          disabled={!valid}
          className="flex-1"
        >
          Finish
        </Button>
      </div>
    </Sheet>
  );
}

/** A finished session, read back. */
export function SessionSheet({ sessionId }: { sessionId: string }) {
  const { setSheet, setNote } = useUi();
  const session = useLiveQuery(() => readSession(sessionId), [sessionId], undefined);
  const sets = useLiveQuery(() => readSessionSets(sessionId), [sessionId], []);

  if (session === undefined) return null;
  if (!session) {
    return (
      <Sheet title="Session" onClose={() => setSheet(null)}>
        <p className="text-[15px] text-mute">That session is gone.</p>
      </Sheet>
    );
  }

  const groups: { name: string; rows: SetLog[] }[] = [];
  for (const s of sets) {
    const g = groups.find((x) => x.name === s.exerciseName);
    if (g) g.rows.push(s);
    else groups.push({ name: s.exerciseName, rows: [s] });
  }

  return (
    <Sheet title={relativeDay(session.date)} onClose={() => setSheet(null)}>
      <p className="text-[14px] text-mute">
        {session.minutes ? minutesLabel(session.minutes) : "—"}
        {session.kcal ? ` · about ${n0(session.kcal)} kcal lifting` : ""}
        {session.bodyKg ? ` · at ${session.bodyKg} kg` : ""}
      </p>
      {session.note && <p className="mt-1 text-[14px]">{session.note}</p>}

      <div className="mt-3 max-h-[46vh] overflow-y-auto">
        {groups.map((g) => (
          <div key={g.name} className="border-b border-line py-2">
            <p className="text-[15px] font-bold">{g.name}</p>
            <p className="num text-[14px] text-mute">
              {g.rows
                .map((s) =>
                  s.kind === "cardio"
                    ? `${s.minutes} min${s.effortLabel ? ` ${s.effortLabel}` : ""}`
                    : `${s.weightKg ? `${s.weightKg}×` : ""}${s.reps ?? 0}${s.seconds ? "s" : ""}`,
                )
                .join(" · ")}
            </p>
          </div>
        ))}
        {groups.length === 0 && <p className="text-[14px] text-mute">Nothing was logged in it.</p>}
      </div>

      <Button
        kind="ghost"
        onClick={async () => {
          await deleteSession(session.id);
          setSheet(null);
          setNote("Session deleted.");
        }}
        className="mt-4 flex w-full items-center justify-center gap-1.5"
      >
        <IconTrash className="size-5" /> Delete this session
      </Button>
    </Sheet>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-mute">{k}</dt>
      <dd className="num font-bold">{v}</dd>
    </div>
  );
}
