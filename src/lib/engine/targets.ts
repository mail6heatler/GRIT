import { DEFAULT_STEPS, formulaTdee, mifflinRee, neatBaseline, type DayActivity, type Sex } from "./energy";
import { stepsKcal, typicalGymKcalPerDay } from "./exercise";
import { bandOf, fig, roundTo, type Figure } from "./figure";

export type Goal = "lose" | "gain" | "maintain";

/** Fat loss at 0.5% of body weight a week, the gentle end of 0.5–1.0% (EVIDENCE §4.2). */
export const LOSS_RATE_PCT_PER_WEEK = 0.5;
/** Muscle gain from a 10% surplus, the low end of 10–20% (EVIDENCE §4.2). */
export const GAIN_SURPLUS_FRACTION = 0.1;
/** Short-horizon tissue energy, valid only for ≤12-week planning (EVIDENCE §4.1, CLAUDE.md rule 3). */
export const KCAL_PER_KG_SHORT_HORIZON = 7700;

/** Protein g per kg body weight (EVIDENCE §6.1): 1.6 practical target, higher in a deficit. */
export const PROTEIN_G_PER_KG: Record<Goal, number> = { lose: 2.0, gain: 1.6, maintain: 1.6 };
export const PROTEIN_FLOOR_G_PER_KG = 0.8;
export const FAT_FLOOR_G_PER_KG = 0.6;
export const CARB_MIN_G_PER_KG = 2;

/** Never below the greater of REE or 1500 kcal (male) / 1200 kcal (female) (EVIDENCE §4.2). */
export function calorieFloor(sex: Sex, reeKcal: number): number {
  return Math.max(reeKcal, sex === "male" ? 1500 : 1200);
}

export type TargetFlag = "kcal-floor" | "fat-reduced" | "carb-low";

export interface MacroResult {
  proteinG: number;
  fatG: number;
  carbG: number;
  flags: TargetFlag[];
}

/** Macros in the exact order of EVIDENCE §6.5, with hard floors (CLAUDE.md rule 9). */
export function macros(kcal: number, kg: number, goal: Goal): MacroResult {
  const flags: TargetFlag[] = [];
  const proteinG = Math.max(PROTEIN_G_PER_KG[goal], PROTEIN_FLOOR_G_PER_KG) * kg;
  const fatFloor = FAT_FLOOR_G_PER_KG * kg;
  let fatG = Math.max(fatFloor, (0.2 * kcal) / 9);
  let carbG = (kcal - 4 * proteinG - 9 * fatG) / 4;
  const carbMin = CARB_MIN_G_PER_KG * kg;
  if (carbG < carbMin && fatG > fatFloor) {
    const fatCut = Math.min(fatG - fatFloor, ((carbMin - carbG) * 4) / 9);
    fatG -= fatCut;
    carbG += (fatCut * 9) / 4;
    flags.push("fat-reduced");
  }
  if (carbG < carbMin) flags.push("carb-low");
  return {
    proteinG: Math.round(proteinG),
    fatG: Math.round(fatG),
    carbG: Math.max(0, Math.round(carbG)),
    flags,
  };
}

export interface TargetInputs {
  sex: Sex;
  kg: number;
  cm: number;
  age: number;
  goal: Goal;
  dayActivity: DayActivity;
  gymDaysPerWeek: number;
  /** Average typed steps, if there are any yet. */
  typicalSteps?: number;
}

export interface TargetResult {
  kcal: Figure;
  proteinG: Figure;
  fatG: Figure;
  carbG: Figure;
  maintenance: Figure;
  ree: Figure;
  flags: TargetFlag[];
  /** Plain-English "why this number", shown in the app. */
  rationale: string;
  citeRefs: string[];
}

const n = (v: number) => Math.round(v).toLocaleString("en-US");

export function computeTargets(i: TargetInputs): TargetResult {
  const ree = mifflinRee({ sex: i.sex, kg: i.kg, cm: i.cm, age: i.age });
  const neat = neatBaseline(ree.value, i.dayActivity);
  const steps = i.typicalSteps ?? DEFAULT_STEPS[i.dayActivity];
  const stepK = stepsKcal(steps, i.kg);
  const gymK = typicalGymKcalPerDay(i.gymDaysPerWeek, i.kg);
  const maintenance = formulaTdee({
    reeKcal: ree.value,
    neatBaselineKcal: neat.value,
    typicalStepsKcal: stepK.value,
    typicalExerciseKcal: gymK.value,
  });

  let raw = maintenance.value;
  let change = "";
  if (i.goal === "lose") {
    const kgPerWeek = (LOSS_RATE_PCT_PER_WEEK / 100) * i.kg;
    const deficit = (kgPerWeek * KCAL_PER_KG_SHORT_HORIZON) / 7;
    raw -= deficit;
    change = `Losing ${LOSS_RATE_PCT_PER_WEEK}% of your weight a week (about ${kgPerWeek.toFixed(1)} kg) means eating about ${n(roundTo(deficit, 10))} less.`;
  } else if (i.goal === "gain") {
    const surplus = maintenance.value * GAIN_SURPLUS_FRACTION;
    raw += surplus;
    change = `Building muscle needs about ${n(roundTo(surplus, 10))} more than that.`;
  } else {
    change = "Your goal is to stay the same, so you eat about that much.";
  }

  const flags: TargetFlag[] = [];
  const floor = calorieFloor(i.sex, ree.value);
  let kcalValue = roundTo(raw, 10);
  if (kcalValue < floor) {
    kcalValue = Math.ceil(floor / 10) * 10;
    flags.push("kcal-floor");
    change += ` That would go below your safe minimum, so GRIT keeps you at ${n(kcalValue)}.`;
  }

  const m = macros(kcalValue, i.kg, i.goal);
  flags.push(...m.flags);

  const stepsWord = i.typicalSteps === undefined ? `about ${n(steps)} steps (a guess until you add yours)` : `your usual ${n(steps)} steps`;
  const rationale =
    `Your body at rest uses about ${n(ree.value)} kcal a day. Everyday moving adds ${n(neat.value)}, ` +
    `${stepsWord} add ${n(stepK.value)}, and ${i.gymDaysPerWeek} gym days a week add about ${n(gymK.value)} a day on average. ` +
    `With digesting food, that is about ${n(roundTo(maintenance.value, 10))} a day to stay the same. ${change}`;

  const cite = "EVIDENCE §1.1, §2.1, §3.1, §4.2, §6.5";
  return {
    kcal: fig(kcalValue, "kcal", "modeled", { band: bandOf(kcalValue, 0.1), cite }),
    proteinG: fig(m.proteinG, "g", "modeled", { cite: "EVIDENCE §6.1" }),
    fatG: fig(m.fatG, "g", "modeled", { cite: "EVIDENCE §6.2" }),
    carbG: fig(m.carbG, "g", "modeled", { cite: "EVIDENCE §6.3" }),
    maintenance,
    ree,
    flags,
    rationale,
    citeRefs: ["§1.1", "§2.1", "§2.2", "§3.1", "§3.5", "§4.2", "§6.5"],
  };
}
