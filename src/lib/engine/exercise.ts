import { fig, type Figure } from "./figure";

/**
 * Exercise energy, net of resting (EVIDENCE §3.1, CLAUDE.md rule 1).
 * There is deliberately no gross function in this file or anywhere else.
 */
export function netMetKcal(met: number, kg: number, minutes: number): Figure {
  const perMin = (Math.max(met, 1) - 1) * 3.5 * kg / 200;
  return fig(perMin * minutes, "kcal", "modeled", { cite: "EVIDENCE §3.1" });
}

/** Resistance training, moderate effort (EVIDENCE §3.1 table). */
export const RESISTANCE_MODERATE_MET = 3.5;

/**
 * Steps → net kcal (EVIDENCE §3.5): walking at 100 steps/min ≈ 3 MET, so one step costs
 * (3 − 1) × 3.5 × kg / 200 / 100 kcal net of resting. About 0.027 kcal per step at 78 kg.
 * Steps taken during a logged cardio session must not be counted twice (handled from Step 2).
 */
export const WALK_MET_AT_100_SPM = 3.0;
export const STEPS_PER_MIN_MODERATE = 100;

export function stepsKcal(steps: number, kg: number): Figure {
  const minutes = Math.max(0, steps) / STEPS_PER_MIN_MODERATE;
  return { ...netMetKcal(WALK_MET_AT_100_SPM, kg, minutes), cite: "EVIDENCE §3.5" };
}

/**
 * Average gym kcal per day from the setup answer "gym days a week", for the formula prior only.
 * Logged sessions replace this from Step 2.
 */
export function typicalGymKcalPerDay(daysPerWeek: number, kg: number, minutes = 45): Figure {
  const session = netMetKcal(RESISTANCE_MODERATE_MET, kg, minutes).value;
  return fig((session * Math.min(Math.max(daysPerWeek, 0), 7)) / 7, "kcal", "modeled", {
    cite: "EVIDENCE §3.1",
  });
}

/** Resistance training, vigorous effort / free weights (EVIDENCE §3.1, compendium 02050). */
export const RESISTANCE_VIGOROUS_MET = 6.0;

/**
 * Steps a logged walk or run already accounts for (EVIDENCE §3.5).
 *
 * The day's step count and a logged walk are the same walking, and adding both would pay
 * for it twice. A cardio entry with a cadence reports the steps it covers, and the day
 * subtracts them from the phone's count before pricing what is left.
 */
export function stepsCovered(minutes: number, cadenceSpm: number): Figure {
  return fig(Math.max(0, minutes) * Math.max(0, cadenceSpm), "steps", "modeled", {
    cite: "EVIDENCE §3.5",
  });
}
