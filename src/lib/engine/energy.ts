import { bandOf, fig, type Figure } from "./figure";

export type Sex = "male" | "female";
export type DayActivity = "sitting" | "walking" | "heavy";

/** Mifflin–St Jeor resting energy (EVIDENCE §1.1), ±10% for ~82% of adults. */
export function mifflinRee(p: { sex: Sex; kg: number; cm: number; age: number }): Figure {
  const base = 10 * p.kg + 6.25 * p.cm - 5 * p.age;
  const value = p.sex === "male" ? base + 5 : base - 161;
  return fig(value, "kcal", "modeled", { band: bandOf(value, 0.1), cite: "EVIDENCE §1.1" });
}

/** Thermic effect of food ≈ 10% of intake (EVIDENCE §2.1). */
export const TEF_FRACTION = 0.1;

export function tef(intakeKcal: number): Figure {
  return fig(TEF_FRACTION * Math.max(0, intakeKcal), "kcal", "modeled", { cite: "EVIDENCE §2.1" });
}

/**
 * Everyday moving that the step count does not see (EVIDENCE §2.1–2.2), as a fraction of REE.
 * Steps are added separately, so these stay small to avoid counting walking twice.
 */
export const NEAT_BASELINE_FRACTION: Record<DayActivity, number> = {
  sitting: 0.1,
  walking: 0.15,
  heavy: 0.3,
};

/** Steps assumed for a day with no step count yet, by "most of my day" (EVIDENCE §2.2). */
export const DEFAULT_STEPS: Record<DayActivity, number> = {
  sitting: 5000,
  walking: 9000,
  heavy: 8000,
};

export function neatBaseline(reeKcal: number, activity: DayActivity): Figure {
  return fig(reeKcal * NEAT_BASELINE_FRACTION[activity], "kcal", "modeled", { cite: "EVIDENCE §2.2" });
}

/**
 * One day's burn, component model only: REE + TEF + NEAT + EAT (EVIDENCE §2.1, CLAUDE.md rule 2).
 * No PAL multiplier is ever combined with logged activity.
 */
export function dayBurn(c: {
  reeKcal: number;
  neatBaselineKcal: number;
  stepsKcal: number;
  exerciseKcal: number;
  intakeKcal: number;
}): Figure {
  const value = c.reeKcal + c.neatBaselineKcal + c.stepsKcal + c.exerciseKcal + tef(c.intakeKcal).value;
  return fig(value, "kcal", "modeled", { band: bandOf(value, 0.1), cite: "EVIDENCE §2.1" });
}

/**
 * Formula TDEE prior at maintenance. At maintenance intake = TDEE, so TEF = 0.1 × TDEE and
 * TDEE = (REE + NEAT + steps + exercise) / (1 − 0.1).
 */
export function formulaTdee(c: {
  reeKcal: number;
  neatBaselineKcal: number;
  typicalStepsKcal: number;
  typicalExerciseKcal: number;
}): Figure {
  const nonFood = c.reeKcal + c.neatBaselineKcal + c.typicalStepsKcal + c.typicalExerciseKcal;
  const value = nonFood / (1 - TEF_FRACTION);
  return fig(value, "kcal", "modeled", { band: bandOf(value, 0.1), cite: "EVIDENCE §2.1" });
}
