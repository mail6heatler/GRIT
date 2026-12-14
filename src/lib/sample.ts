import { computeTargets, DEFAULT_STEPS, ftInToCm, macrosFor, netMetKcal, RESISTANCE_MODERATE_MET, roundToStep, stepsCovered } from "./engine";
import { getDb, type BodyLog, type DailyLog, type FoodEntry, type Profile, type SetLog, type Target, type WorkoutSession } from "./db";
import { shiftDate, todayLocal } from "./dates";
import { findMovement } from "./exercises";
import { planFor } from "./mealPlan";
import { bdWeekday, SLOTS, type Slot } from "./meals";
import { refreshTargetsForSteps } from "./repo";

/**
 * Fills the sandbox database (phone preview only) with four weeks of a sample user,
 * so every screen can be checked without typing. Never runs on the real database.
 */
export async function seedSample(): Promise<void> {
  const db = getDb();
  if (!db.name.includes("sandbox")) throw new Error("sample data is for the preview only");
  const today = todayLocal();
  const start = shiftDate(today, -27);
  const now = Date.now();
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const profile: Profile = {
    id: "me",
    name: "Rafi",
    sex: "male",
    ageYears: 24,
    ageAsOf: start,
    heightCm: ftInToCm(5, 7),
    goal: "lose",
    dayActivity: "sitting",
    equipment: ["dumbbells", "barbell", "bench", "machines", "cables"],
    gymDaysPerWeek: 3,
    createdAt: now - 27 * 864e5,
    updatedAt: now,
  };

  const body: BodyLog[] = [];
  const days: DailyLog[] = [];
  for (let i = 0; i < 28; i++) {
    const date = shiftDate(start, i);
    const noise = (rnd() - 0.5) * 0.6;
    const steps = Math.round(4500 + rnd() * 5500);
    if (![5, 12, 16, 23].includes(i)) {
      body.push({ date, weightKg: Math.round((78 - i * 0.043 + (i === 0 ? 0 : noise)) * 10) / 10, updatedAt: now });
    }
    if (i < 27) days.push({ date, steps, stepsSource: "typed", updatedAt: now });
  }

  const t = computeTargets({
    sex: "male",
    kg: 78,
    cm: profile.heightCm,
    age: 24,
    goal: "lose",
    dayActivity: "sitting",
    gymDaysPerWeek: 3,
  });
  const target: Target = {
    id: "sample-target-1",
    effectiveFrom: start,
    kcal: t.kcal.value,
    proteinG: t.proteinG.value,
    fatG: t.fatG.value,
    carbG: t.carbG.value,
    source: "formula",
    basisKg: 78,
    basisSteps: DEFAULT_STEPS.sitting,
    rationale: t.rationale,
    citeRefs: t.citeRefs,
    flags: ["reason:setup"],
    createdAt: now - 27 * 864e5,
    updatedAt: now,
  };

  const { sessions, sets } = sampleWorkouts(start, 78);
  const food = sampleFood(today, target, rnd);

  const tables = [db.profile, db.bodyLog, db.dailyLog, db.targets, db.exercises, db.workoutSessions, db.setLogs, db.foodEntries, db.outbox, db.meta];
  await db.transaction("rw", tables, async () => {
    await Promise.all([
      db.profile.clear(),
      db.bodyLog.clear(),
      db.dailyLog.clear(),
      db.targets.clear(),
      db.exercises.clear(),
      db.workoutSessions.clear(),
      db.setLogs.clear(),
      db.foodEntries.clear(),
      db.outbox.clear(),
    ]);
    await db.profile.put(profile);
    await db.bodyLog.bulkPut(body);
    await db.dailyLog.bulkPut(days);
    await db.targets.put(target);
    await db.workoutSessions.bulkPut(sessions);
    await db.setLogs.bulkPut(sets);
    await db.foodEntries.bulkPut(food);
  });
  // Four weeks of typed steps: the goal follows them, as it would for a real user.
  await refreshTargetsForSteps();
}

export async function resetSandbox(): Promise<void> {
  const db = getDb();
  if (!db.name.includes("sandbox")) throw new Error("reset is for the preview only");
  const tables = [db.profile, db.bodyLog, db.dailyLog, db.targets, db.exercises, db.workoutSessions, db.setLogs, db.foodEntries, db.outbox, db.meta];
  await db.transaction("rw", tables, async () => {
    await Promise.all([
      db.profile.clear(),
      db.bodyLog.clear(),
      db.dailyLog.clear(),
      db.targets.clear(),
      db.exercises.clear(),
      db.workoutSessions.clear(),
      db.setLogs.clear(),
      db.foodEntries.clear(),
      db.outbox.clear(),
      db.meta.clear(),
    ]);
  });
}

/**
 * Four weeks of a three-day rotation, loads creeping up a plate at a time, plus a run in
 * the last week so the step de-duplication on Today has something to subtract.
 */
function sampleWorkouts(start: string, kg: number): { sessions: WorkoutSession[]; sets: SetLog[] } {
  const rotation: { id: string; startKg: number; stepKg: number; reps: number }[][] = [
    [
      { id: "bench-press", startKg: 40, stepKg: 2.5, reps: 8 },
      { id: "db-shoulder-press", startKg: 12, stepKg: 2, reps: 10 },
      { id: "triceps-pushdown", startKg: 20, stepKg: 2.5, reps: 12 },
    ],
    [
      { id: "lat-pulldown", startKg: 35, stepKg: 2.5, reps: 10 },
      { id: "barbell-row", startKg: 35, stepKg: 2.5, reps: 8 },
      { id: "db-curl", startKg: 10, stepKg: 2, reps: 12 },
    ],
    [
      { id: "back-squat", startKg: 45, stepKg: 5, reps: 8 },
      { id: "romanian-deadlift", startKg: 40, stepKg: 2.5, reps: 8 },
      { id: "machine-calf-raise", startKg: 50, stepKg: 5, reps: 15 },
    ],
  ];

  const sessions: WorkoutSession[] = [];
  const sets: SetLog[] = [];
  let n = 0;

  for (let i = 0; i < 27; i++) {
    if (![0, 2, 4].includes(i % 7)) continue;
    const date = shiftDate(start, i);
    const week = Math.floor(i / 7);
    const plan = rotation[n % rotation.length]!;
    const startedAt = new Date(`${date}T18:00:00`).getTime();
    const minutes = 48;
    const id = `sample-session-${n}`;
    sessions.push({
      id,
      date,
      startedAt,
      endedAt: startedAt + minutes * 60_000,
      minutes,
      met: RESISTANCE_MODERATE_MET,
      bodyKg: kg,
      kcal: Math.round(netMetKcal(RESISTANCE_MODERATE_MET, kg, minutes).value),
      createdAt: startedAt,
      updatedAt: Date.now(),
    });

    let order = 0;
    for (const ex of plan) {
      const m = findMovement(ex.id)!;
      const weightKg = ex.startKg + week * ex.stepKg;
      for (let setNo = 0; setNo < 3; setNo++) {
        sets.push({
          id: `sample-set-${n}-${order}`,
          sessionId: id,
          date,
          exerciseId: m.id,
          exerciseName: m.name,
          kind: "resistance",
          order,
          primary: m.primary,
          secondary: m.secondary,
          compound: m.compound,
          weightKg,
          // The last set of the day is the one that slips a rep, as it does in a gym.
          reps: setNo === 2 ? ex.reps - 1 : ex.reps,
          rir: setNo === 2 ? 1 : 2,
          createdAt: startedAt + order * 180_000,
          updatedAt: Date.now(),
        });
        order++;
      }
    }

    // One easy run, in the last week, inside its own session.
    if (i === 25) {
      const run = findMovement("run")!;
      const effort = run.efforts![0]!;
      const runMin = 28;
      const runId = `sample-session-run`;
      const runStart = new Date(`${date}T07:00:00`).getTime();
      sessions.push({
        id: runId,
        date,
        startedAt: runStart,
        endedAt: runStart + runMin * 60_000,
        minutes: 0,
        met: effort.met,
        bodyKg: kg,
        kcal: 0,
        createdAt: runStart,
        updatedAt: Date.now(),
      });
      sets.push({
        id: "sample-set-run",
        sessionId: runId,
        date,
        exerciseId: run.id,
        exerciseName: run.name,
        kind: "cardio",
        order: 0,
        minutes: runMin,
        met: effort.met,
        effortLabel: effort.label,
        kcal: Math.round(netMetKcal(effort.met, kg, runMin).value),
        stepsCovered: Math.round(stepsCovered(runMin, effort.cadenceSpm!).value),
        cite: effort.cite,
        createdAt: runStart,
        updatedAt: Date.now(),
      });
    }
    n++;
  }

  return { sessions, sets };
}

/**
 * Twelve days of the plan, ticked the way a real week goes: most meals as planned, a bigger
 * plate of rice here, a closing meal skipped there, and today only part-way through.
 */
function sampleFood(today: string, target: Target, rnd: () => number): FoodEntry[] {
  const out: FoodEntry[] = [];
  const skip: Record<number, Slot> = { 3: "n", 7: "pre", 9: "n" };
  for (let back = 11; back >= 0; back--) {
    const date = shiftDate(today, -back);
    const plan = planFor(bdWeekday(date), target);
    const slots: Slot[] = back === 0 ? ["b", "pre"] : SLOTS.filter((x) => skip[back] !== x);
    for (const slot of slots) {
      plan.meals[slot].items.forEach((it, order) => {
        // Now and then the plate is bigger or smaller than planned.
        const wobble = rnd() < 0.25 ? 0.8 + rnd() * 0.45 : 1;
        const amount = Math.max(it.food.step, roundToStep(it.amount * wobble, it.food.step));
        const m = macrosFor(it.food, amount);
        const r1 = (x: number) => Math.round(x * 10) / 10;
        out.push({
          id: `sample-food-${date}-${slot}-${order}`,
          date,
          slot,
          foodId: it.food.id,
          name: it.food.name,
          nameBn: it.food.bn,
          amount,
          unit: it.food.unit,
          macrosSnapshot: { kcal: r1(m.kcal), proteinG: r1(m.proteinG), carbG: r1(m.carbG), fatG: r1(m.fatG) },
          fromPlan: wobble === 1,
          order,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      });
    }
  }
  return out;
}
