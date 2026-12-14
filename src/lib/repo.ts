import {
  computeTargets,
  ageOn,
  macrosFor,
  rescaleMacros,
  type Macros,
  DEFAULT_STEPS,
  netMetKcal,
  RESISTANCE_MODERATE_MET,
  stepsCovered,
  type DayActivity,
  type Goal,
  type Pace,
  type Sex,
} from "./engine";
import {
  getDb,
  KEY_FIELD,
  type BodyLog,
  type CustomExercise,
  type DailyLog,
  type Equipment,
  type FoodEntry,
  type Profile,
  type SetLog,
  type SyncedTable,
  type Target,
  type WorkoutSession,
} from "./db";
import { shiftDate, todayLocal } from "./dates";
import { findMovement, LIBRARY, type Effort, type Movement } from "./exercises";
import { findFood, type Food } from "./foods";
import { defaultMealTimes, SLOTS, type MealTimes, type Slot } from "./meals";
import { requestSync } from "./sync";

type Row = Profile | BodyLog | DailyLog | Target | CustomExercise | WorkoutSession | SetLog | FoodEntry;

/** Every write goes through here: stamp updatedAt, store, and queue it in the outbox. */
async function writeRows(entries: { tbl: SyncedTable; row: Row }[]): Promise<void> {
  const db = getDb();
  const now = Date.now();
  const tables = [db.profile, db.bodyLog, db.dailyLog, db.targets, db.exercises, db.workoutSessions, db.setLogs, db.foodEntries, db.outbox];
  await db.transaction("rw", tables, async () => {
    for (const { tbl, row } of entries) {
      const stamped = { ...row, updatedAt: now };
      await db.table(tbl).put(stamped);
      const key = String((stamped as unknown as Record<string, unknown>)[KEY_FIELD[tbl]]);
      await db.outbox.add({ tbl, key });
    }
  });
  requestSync();
}

// ---------- reads (used inside useLiveQuery) ----------

export async function readProfile(): Promise<Profile | null> {
  const p = await getDb().profile.get("me");
  return p && !p.deleted ? p : null;
}

export async function readLatestTarget(): Promise<Target | null> {
  const t = await getDb()
    .targets.orderBy("createdAt")
    .reverse()
    .filter((r) => !r.deleted)
    .first();
  return t ?? null;
}

export async function readLatestWeighIn(): Promise<BodyLog | null> {
  const w = await getDb()
    .bodyLog.orderBy("date")
    .reverse()
    .filter((r) => !r.deleted)
    .first();
  return w ?? null;
}

export async function readWeighIns(limit = 60): Promise<BodyLog[]> {
  return getDb()
    .bodyLog.orderBy("date")
    .reverse()
    .filter((r) => !r.deleted)
    .limit(limit)
    .toArray();
}

/**
 * The days something was written for, newest first: a weigh-in or typed steps.
 * Only used for the run of days on Today, so a few months is more than enough.
 */
export async function readLoggedDays(limit = 120): Promise<string[]> {
  const db = getDb();
  const [body, daily] = await Promise.all([
    db.bodyLog.orderBy("date").reverse().filter((r) => !r.deleted).limit(limit).toArray(),
    db.dailyLog.orderBy("date").reverse().filter((d) => !d.deleted && typeof d.steps === "number").limit(limit).toArray(),
  ]);
  const days = new Set<string>();
  for (const r of body) days.add(r.date);
  for (const d of daily) days.add(d.date);
  return [...days].sort().reverse();
}

export async function readDay(date: string): Promise<DailyLog | null> {
  const d = await getDb().dailyLog.get(date);
  return d && !d.deleted ? d : null;
}

/** Average of typed steps over the last 14 days, once there are at least 3 days of them. */
export async function readTypicalSteps(today = todayLocal()): Promise<number | undefined> {
  const from = shiftDate(today, -14);
  const days = await getDb()
    .dailyLog.where("date")
    .between(from, today, true, false)
    .filter((d) => !d.deleted && typeof d.steps === "number")
    .toArray();
  if (days.length < 3) return undefined;
  return Math.round(days.reduce((s, d) => s + (d.steps ?? 0), 0) / days.length);
}

// ---------- writes ----------

export interface SetupInput {
  name: string;
  photo?: string;
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  pace: Pace;
  targetWeightKg?: number;
  dayActivity: DayActivity;
  equipment: Equipment[];
  gymDaysPerWeek: number;
}

export async function saveSetup(input: SetupInput): Promise<void> {
  const today = todayLocal();
  const existing = await readProfile();
  const profile: Profile = {
    id: "me",
    name: input.name.trim(),
    photo: input.photo,
    sex: input.sex,
    ageYears: input.ageYears,
    ageAsOf: existing && existing.ageYears === input.ageYears ? existing.ageAsOf : today,
    heightCm: input.heightCm,
    goal: input.goal,
    pace: input.pace,
    targetWeightKg: input.targetWeightKg,
    dayActivity: input.dayActivity,
    equipment: input.equipment,
    gymDaysPerWeek: input.gymDaysPerWeek,
    // Set in Settings, not in Setup: editing your body answers must not reset your meal times.
    meals: existing?.meals,
    createdAt: existing?.createdAt ?? Date.now(),
    updatedAt: 0,
  };
  const entries: { tbl: SyncedTable; row: Row }[] = [{ tbl: "profile", row: profile }];
  const latest = await readLatestWeighIn();
  if (!latest || Math.abs(latest.weightKg - input.weightKg) >= 0.05) {
    entries.push({ tbl: "bodyLog", row: { date: today, weightKg: input.weightKg, updatedAt: 0 } });
  }
  await writeRows(entries);
  await refreshTargets("setup");
}

/**
 * Append a new target row if the numbers changed (rule 6: never edit an old one).
 * Returns the new row, or null if nothing changed.
 */
export async function refreshTargets(reason: "setup" | "weight" | "steps"): Promise<Target | null> {
  const profile = await readProfile();
  const weight = await readLatestWeighIn();
  if (!profile || !weight) return null;
  const today = todayLocal();
  const typicalSteps = await readTypicalSteps(today);
  const t = computeTargets({
    sex: profile.sex,
    kg: weight.weightKg,
    cm: profile.heightCm,
    age: ageOn(profile.ageYears, profile.ageAsOf, today),
    goal: profile.goal,
    pace: profile.pace,
    dayActivity: profile.dayActivity,
    gymDaysPerWeek: profile.gymDaysPerWeek,
    typicalSteps,
  });
  const prev = await readLatestTarget();
  const same =
    prev &&
    prev.kcal === t.kcal.value &&
    prev.proteinG === t.proteinG.value &&
    prev.fatG === t.fatG.value &&
    prev.carbG === t.carbG.value;
  if (same) return null;
  const row: Target = {
    id: crypto.randomUUID(),
    effectiveFrom: today,
    kcal: t.kcal.value,
    proteinG: t.proteinG.value,
    fatG: t.fatG.value,
    carbG: t.carbG.value,
    source: "formula",
    basisKg: weight.weightKg,
    basisSteps: typicalSteps ?? DEFAULT_STEPS[profile.dayActivity],
    rationale: t.rationale,
    citeRefs: t.citeRefs,
    flags: [...t.flags, `reason:${reason}`],
    createdAt: Date.now(),
    updatedAt: 0,
  };
  await writeRows([{ tbl: "targets", row }]);
  return row;
}

/** Recompute targets when weight has moved more than 1.5 kg from the one they used (EVIDENCE §1.3). */
const RECOMPUTE_KG = 1.5;

export async function saveWeighIn(date: string, weightKg: number): Promise<Target | null> {
  await writeRows([{ tbl: "bodyLog", row: { date, weightKg, updatedAt: 0 } }]);
  const target = await readLatestTarget();
  const latest = await readLatestWeighIn();
  if (target && latest && Math.abs(latest.weightKg - target.basisKg) > RECOMPUTE_KG) {
    return refreshTargets("weight");
  }
  return null;
}

export async function deleteWeighIn(date: string): Promise<void> {
  const row = await getDb().bodyLog.get(date);
  if (!row) return;
  await writeRows([{ tbl: "bodyLog", row: { ...row, deleted: true } }]);
}

export async function saveSteps(date: string, steps: number): Promise<Target | null> {
  const prev = await readDay(date);
  await writeRows([
    { tbl: "dailyLog", row: { ...(prev ?? { date }), date, steps, stepsSource: "typed", updatedAt: 0 } },
  ]);
  return refreshTargetsForSteps();
}

/**
 * Re-aim the goal once the two-week step average has moved this far from the steps the
 * current goal used. 1,500 steps is roughly 40–50 kcal a day: big enough to matter,
 * small enough that one busy day does not move the goal.
 */
const RECOMPUTE_STEPS = 1500;

export async function refreshTargetsForSteps(): Promise<Target | null> {
  const [profile, target, typical] = await Promise.all([readProfile(), readLatestTarget(), readTypicalSteps()]);
  if (!profile || !target || typical === undefined) return null;
  const basis = target.basisSteps ?? DEFAULT_STEPS[profile.dayActivity];
  return Math.abs(typical - basis) >= RECOMPUTE_STEPS ? refreshTargets("steps") : null;
}

// ---------- workouts (Step 2) ----------

/**
 * Every movement available: the bundled library, plus anything the user added. A custom
 * row with the same id as a bundled one wins, which is how a built-in gets corrected
 * without touching the app.
 */
export async function readMovements(): Promise<Movement[]> {
  const custom = await getDb().exercises.filter((e) => !e.deleted).toArray();
  if (custom.length === 0) return LIBRARY;
  const byId = new Map<string, Movement>(LIBRARY.map((m) => [m.id, m]));
  for (const c of custom) byId.set(c.id, c);
  return [...byId.values()];
}

/** A movement by id, custom rows included. Falls back to the bundled library. */
export async function readMovement(id: string): Promise<Movement | undefined> {
  const custom = await getDb().exercises.get(id);
  return custom && !custom.deleted ? custom : findMovement(id);
}

export async function saveCustomExercise(m: Movement): Promise<void> {
  const existing = await getDb().exercises.get(m.id);
  const row: CustomExercise = { ...m, createdAt: existing?.createdAt ?? Date.now(), updatedAt: 0 };
  await writeRows([{ tbl: "exercises", row }]);
}

/** The session being logged right now: today's, not yet finished. */
export async function readOpenSession(today = todayLocal()): Promise<WorkoutSession | null> {
  const s = await getDb()
    .workoutSessions.where("date")
    .equals(today)
    .filter((r) => !r.deleted && !r.endedAt)
    .first();
  return s ?? null;
}

export async function readSession(id: string): Promise<WorkoutSession | null> {
  const s = await getDb().workoutSessions.get(id);
  return s && !s.deleted ? s : null;
}

export async function readSessionSets(sessionId: string): Promise<SetLog[]> {
  const sets = await getDb().setLogs.where("sessionId").equals(sessionId).filter((r) => !r.deleted).toArray();
  return sets.sort((a, b) => a.order - b.order);
}

export async function readRecentSessions(limit = 20): Promise<WorkoutSession[]> {
  return getDb()
    .workoutSessions.orderBy("startedAt")
    .reverse()
    .filter((r) => !r.deleted && !!r.endedAt)
    .limit(limit)
    .toArray();
}

/** Every set logged in a date range, for the week's volume (EVIDENCE §7.2). */
export async function readSetsBetween(from: string, toInclusive: string): Promise<SetLog[]> {
  return getDb()
    .setLogs.where("date")
    .between(from, toInclusive, true, true)
    .filter((r) => !r.deleted)
    .toArray();
}

/**
 * The sets of one exercise the last time it was trained, newest session first and not
 * counting the session in hand. This is what the next-set suggestion reads (EVIDENCE §7.3).
 */
export async function readLastSetsFor(exerciseId: string, exceptSessionId?: string): Promise<SetLog[]> {
  const rows = await getDb()
    .setLogs.where("exerciseId")
    .equals(exerciseId)
    .filter((r) => !r.deleted && r.sessionId !== exceptSessionId && (r.reps ?? 0) > 0)
    .toArray();
  if (rows.length === 0) return [];
  const newest = rows.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
  return rows
    .filter((r) => r.sessionId === newest.sessionId)
    .sort((a, b) => a.order - b.order);
}

export async function startSession(today = todayLocal()): Promise<WorkoutSession> {
  const open = await readOpenSession(today);
  if (open) return open;
  const now = Date.now();
  const row: WorkoutSession = {
    id: crypto.randomUUID(),
    date: today,
    startedAt: now,
    createdAt: now,
    updatedAt: 0,
  };
  await writeRows([{ tbl: "workoutSessions", row }]);
  return row;
}

/**
 * Minutes of lifting a session should be priced at: the time it was open, less any cardio
 * logged inside it. A 20-minute run during the session is already paid for by its own
 * entry, and charging the clock for it as well would count it twice (EVIDENCE §3.1).
 */
export function liftingMinutes(session: WorkoutSession, sets: SetLog[], now = Date.now()): number {
  const elapsed = ((session.endedAt ?? now) - session.startedAt) / 60000;
  const cardio = sets.reduce((s, x) => s + (x.kind === "cardio" ? (x.minutes ?? 0) : 0), 0);
  return Math.max(0, Math.round(elapsed - cardio));
}

/** True when the session has at least one set of lifting in it. */
function hasLifting(sets: SetLog[]): boolean {
  return sets.some((s) => s.kind === "resistance");
}

/**
 * Close a session and price it. The lifting is charged once, net of resting (rule 1), at
 * the body weight on the day (a snapshot, rule 5), and at the effort the user picked.
 */
export async function finishSession(
  id: string,
  opts: { minutes?: number; met?: number; note?: string } = {},
): Promise<WorkoutSession | null> {
  const session = await readSession(id);
  if (!session) return null;
  const sets = await readSessionSets(id);
  const weigh = await readLatestWeighIn();
  const now = Date.now();
  const ended = { ...session, endedAt: now };
  const minutes = opts.minutes ?? liftingMinutes(ended, sets, now);
  const met = opts.met ?? RESISTANCE_MODERATE_MET;
  const bodyKg = weigh?.weightKg;
  const kcal = hasLifting(sets) && bodyKg ? Math.round(netMetKcal(met, bodyKg, minutes).value) : 0;
  const row: WorkoutSession = {
    ...ended,
    minutes,
    met,
    bodyKg,
    kcal,
    note: opts.note?.trim() || undefined,
    updatedAt: 0,
  };
  await writeRows([{ tbl: "workoutSessions", row }]);
  return row;
}

/** Throw away a session and everything in it. */
export async function deleteSession(id: string): Promise<void> {
  const session = await readSession(id);
  if (!session) return;
  const sets = await readSessionSets(id);
  await writeRows([
    { tbl: "workoutSessions", row: { ...session, deleted: true } },
    ...sets.map((s) => ({ tbl: "setLogs" as SyncedTable, row: { ...s, deleted: true } })),
  ]);
}

export interface SetInput {
  sessionId: string;
  date: string;
  movement: Movement;
  order: number;
  weightKg?: number;
  reps?: number;
  rir?: number;
}

/** Log one set of lifting. */
export async function logSet(input: SetInput): Promise<SetLog> {
  const m = input.movement;
  const row: SetLog = {
    id: crypto.randomUUID(),
    sessionId: input.sessionId,
    date: input.date,
    exerciseId: m.id,
    exerciseName: m.name,
    kind: "resistance",
    order: input.order,
    primary: m.primary,
    secondary: m.secondary,
    compound: m.compound,
    weightKg: input.weightKg,
    reps: input.reps,
    seconds: m.seconds,
    rir: input.rir,
    createdAt: Date.now(),
    updatedAt: 0,
  };
  await writeRows([{ tbl: "setLogs", row }]);
  return row;
}

export async function updateSet(row: SetLog): Promise<void> {
  await writeRows([{ tbl: "setLogs", row }]);
}

export async function deleteSet(id: string): Promise<void> {
  const row = await getDb().setLogs.get(id);
  if (!row) return;
  await writeRows([{ tbl: "setLogs", row: { ...row, deleted: true } }]);
}

export interface CardioInput {
  sessionId: string;
  date: string;
  movement: Movement;
  order: number;
  minutes: number;
  effort: Effort;
}

/**
 * Log a bout of cardio or another sport. Priced at log time from the body weight then,
 * net of resting (rule 1), and recording the steps it covers so the day does not pay for
 * the same walking twice (EVIDENCE §3.5).
 */
export async function logCardio(input: CardioInput): Promise<SetLog> {
  const weigh = await readLatestWeighIn();
  const kg = weigh?.weightKg;
  const { movement: m, effort, minutes } = input;
  const row: SetLog = {
    id: crypto.randomUUID(),
    sessionId: input.sessionId,
    date: input.date,
    exerciseId: m.id,
    exerciseName: m.name,
    kind: "cardio",
    order: input.order,
    minutes,
    met: effort.met,
    effortLabel: effort.label,
    kcal: kg ? Math.round(netMetKcal(effort.met, kg, minutes).value) : undefined,
    stepsCovered: effort.cadenceSpm ? Math.round(stepsCovered(minutes, effort.cadenceSpm).value) : undefined,
    cite: effort.cite,
    createdAt: Date.now(),
    updatedAt: 0,
  };
  await writeRows([{ tbl: "setLogs", row }]);
  return row;
}

export interface DayExercise {
  /** Net kcal from everything logged that day: finished lifting plus every cardio bout. */
  kcal: number;
  /** Steps already paid for by a logged walk or run, to come off the day's count. */
  stepsCovered: number;
  sessions: number;
  /** A workout is running right now, so its lifting is not priced yet. */
  open: boolean;
}

/**
 * What the day's training costs, for Today's burn.
 *
 * A session still open contributes its cardio but not its lifting: the lifting is priced
 * from how long it ran, which is not known until it is finished. The number therefore
 * arrives when the session closes rather than creeping up all afternoon.
 */
export async function readDayExercise(date: string): Promise<DayExercise> {
  const db = getDb();
  const [sessions, sets] = await Promise.all([
    db.workoutSessions.where("date").equals(date).filter((r) => !r.deleted).toArray(),
    db.setLogs.where("date").equals(date).filter((r) => !r.deleted).toArray(),
  ]);
  const lifting = sessions.reduce((s, x) => s + (x.endedAt ? (x.kcal ?? 0) : 0), 0);
  const cardio = sets.reduce((s, x) => s + (x.kind === "cardio" ? (x.kcal ?? 0) : 0), 0);
  return {
    kcal: lifting + cardio,
    stepsCovered: sets.reduce((s, x) => s + (x.stepsCovered ?? 0), 0),
    sessions: sessions.filter((x) => !!x.endedAt).length,
    open: sessions.some((x) => !x.endedAt),
  };
}

/**
 * Movement ids used lately, most-used first. The picker opens on these: after a fortnight
 * the same handful of lifts covers almost every session, which is the whole reason the
 * picker is not an alphabetical list of ninety exercises.
 */
export async function readRecentExerciseIds(days = 30, today = todayLocal()): Promise<string[]> {
  const sets = await readSetsBetween(shiftDate(today, -days), today);
  const count = new Map<string, number>();
  for (const s of sets) count.set(s.exerciseId, (count.get(s.exerciseId) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Hard sets per muscle over the last 7 days (EVIDENCE §7.2). */
export async function readWeekSets(today = todayLocal()): Promise<SetLog[]> {
  return readSetsBetween(shiftDate(today, -6), today);
}

// ---------- food (Step 3) ----------

/** The eating window and training days, or the meal-plan page's defaults until they are set. */
export function mealTimesOf(p: Profile): MealTimes {
  return p.meals ?? defaultMealTimes(p.gymDaysPerWeek);
}

export async function saveMealTimes(t: MealTimes): Promise<void> {
  const p = await readProfile();
  if (!p) return;
  await writeRows([{ tbl: "profile", row: { ...p, meals: t } }]);
}

/**
 * The targets in force on a day: the newest row that had taken effect by then (rule 6 keeps
 * the old ones, which is what makes last Tuesday judged by last Tuesday's goal).
 */
export async function readTargetOn(date: string): Promise<Target | null> {
  return targetOn(await readTargets(), date);
}

/** Every target row, newest first. */
export async function readTargets(): Promise<Target[]> {
  return getDb()
    .targets.orderBy("createdAt")
    .reverse()
    .filter((r) => !r.deleted)
    .toArray();
}

/** From rows newest first: the one in force on a day, or the oldest for a day before any. */
export function targetOn(newestFirst: Target[], date: string): Target | null {
  return newestFirst.find((t) => t.effectiveFrom <= date) ?? newestFirst[newestFirst.length - 1] ?? null;
}

const slotRank = (s: Slot) => SLOTS.indexOf(s);

function sortEntries(rows: FoodEntry[]): FoodEntry[] {
  return rows.sort((a, b) => slotRank(a.slot) - slotRank(b.slot) || a.order - b.order || a.createdAt - b.createdAt);
}

export async function readFoodDay(date: string): Promise<FoodEntry[]> {
  const rows = await getDb().foodEntries.where("date").equals(date).filter((r) => !r.deleted).toArray();
  return sortEntries(rows);
}

export async function readFoodBetween(from: string, toInclusive: string): Promise<FoodEntry[]> {
  return getDb()
    .foodEntries.where("date")
    .between(from, toInclusive, true, true)
    .filter((r) => !r.deleted)
    .toArray();
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const tidy = (m: Macros): Macros => ({ kcal: r1(m.kcal), proteinG: r1(m.proteinG), carbG: r1(m.carbG), fatG: r1(m.fatG) });

function entryOf(food: Food, amount: number, date: string, slot: Slot, order: number, fromPlan: boolean): FoodEntry {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    date,
    slot,
    foodId: food.id,
    name: food.name,
    nameBn: food.bn,
    amount,
    unit: food.unit,
    macrosSnapshot: tidy(macrosFor(food, amount)),
    fromPlan,
    order,
    createdAt: now,
    updatedAt: 0,
  };
}

async function nextOrder(date: string, slot: Slot): Promise<number> {
  const rows = await readFoodDay(date);
  return rows.filter((r) => r.slot === slot).reduce((m, r) => Math.max(m, r.order + 1), 0);
}

/** "I ate this": the planned meal, as planned, in one write. */
export async function logPlannedMeal(date: string, slot: Slot, items: { food: Food; amount: number }[]): Promise<void> {
  const start = await nextOrder(date, slot);
  await writeRows(items.map((it, i) => ({ tbl: "foodEntries" as SyncedTable, row: entryOf(it.food, it.amount, date, slot, start + i, true) })));
}

export async function addFoodEntry(date: string, slot: Slot, foodId: string, amount: number): Promise<FoodEntry | null> {
  const food = findFood(foodId);
  if (!food || !(amount > 0)) return null;
  const row = entryOf(food, amount, date, slot, await nextOrder(date, slot), false);
  await writeRows([{ tbl: "foodEntries", row }]);
  return row;
}

/** A new amount, re-priced from the entry's own snapshot (rule 5), never the food table. */
export async function setEntryAmount(id: string, amount: number): Promise<void> {
  const row = await getDb().foodEntries.get(id);
  if (!row || row.deleted || !(amount > 0)) return;
  const macrosSnapshot = tidy(rescaleMacros(row.macrosSnapshot, row.amount, amount));
  await writeRows([{ tbl: "foodEntries", row: { ...row, amount, macrosSnapshot } }]);
}

export async function deleteFoodEntry(id: string): Promise<void> {
  const row = await getDb().foodEntries.get(id);
  if (!row) return;
  await writeRows([{ tbl: "foodEntries", row: { ...row, deleted: true } }]);
}

/** Untick a meal: everything logged in it goes. */
export async function clearMeal(date: string, slot: Slot): Promise<void> {
  const rows = (await readFoodDay(date)).filter((r) => r.slot === slot);
  if (rows.length === 0) return;
  await writeRows(rows.map((r) => ({ tbl: "foodEntries" as SyncedTable, row: { ...r, deleted: true } })));
}

/**
 * Copy one day's food into another, meal by meal. A meal already logged on the target day
 * is left alone, so copying twice never doubles anything. The snapshots travel as they are.
 * Returns how many foods were copied.
 */
export async function copyFoodDay(from: string, to: string): Promise<number> {
  const [src, dst] = await Promise.all([readFoodDay(from), readFoodDay(to)]);
  const taken = new Set(dst.map((r) => r.slot));
  const now = Date.now();
  const rows: FoodEntry[] = src
    .filter((r) => !taken.has(r.slot))
    .map((r) => ({ ...r, id: crypto.randomUUID(), date: to, createdAt: now, updatedAt: 0 }));
  if (rows.length) await writeRows(rows.map((row) => ({ tbl: "foodEntries" as SyncedTable, row })));
  return rows.length;
}
