import { computeTargets, DEFAULT_STEPS, ftInToCm } from "./engine";
import { getDb, type BodyLog, type DailyLog, type Profile, type Target } from "./db";
import { shiftDate, todayLocal } from "./dates";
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
    equipment: ["dumbbells", "barbell"],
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

  await db.transaction("rw", [db.profile, db.bodyLog, db.dailyLog, db.targets, db.outbox, db.meta], async () => {
    await Promise.all([db.profile.clear(), db.bodyLog.clear(), db.dailyLog.clear(), db.targets.clear(), db.outbox.clear()]);
    await db.profile.put(profile);
    await db.bodyLog.bulkPut(body);
    await db.dailyLog.bulkPut(days);
    await db.targets.put(target);
  });
  // Four weeks of typed steps: the goal follows them, as it would for a real user.
  await refreshTargetsForSteps();
}

export async function resetSandbox(): Promise<void> {
  const db = getDb();
  if (!db.name.includes("sandbox")) throw new Error("reset is for the preview only");
  await db.transaction("rw", [db.profile, db.bodyLog, db.dailyLog, db.targets, db.outbox, db.meta], async () => {
    await Promise.all([
      db.profile.clear(),
      db.bodyLog.clear(),
      db.dailyLog.clear(),
      db.targets.clear(),
      db.outbox.clear(),
      db.meta.clear(),
    ]);
  });
}
