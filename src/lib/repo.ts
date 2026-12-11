import { computeTargets, ageOn, DEFAULT_STEPS, type DayActivity, type Goal, type Pace, type Sex } from "./engine";
import { getDb, KEY_FIELD, type BodyLog, type DailyLog, type Equipment, type Profile, type SyncedTable, type Target } from "./db";
import { shiftDate, todayLocal } from "./dates";
import { requestSync } from "./sync";

type Row = Profile | BodyLog | DailyLog | Target;

/** Every write goes through here: stamp updatedAt, store, and queue it in the outbox. */
async function writeRows(entries: { tbl: SyncedTable; row: Row }[]): Promise<void> {
  const db = getDb();
  const now = Date.now();
  await db.transaction("rw", [db.profile, db.bodyLog, db.dailyLog, db.targets, db.outbox], async () => {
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
