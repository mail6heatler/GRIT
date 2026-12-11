import { fig, roundTo, type Figure } from "./figure";

/**
 * Resistance training maths: effort, volume and estimated strength (EVIDENCE §7).
 * Pure functions only (CLAUDE.md rule 10). Nothing here reads the database or the clock.
 */

/** The muscle groups GRIT counts volume for. Deliberately practical, not anatomical. */
export const MUSCLES = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "quads",
  "hamstrings",
  "glutes",
  "calves",
  "core",
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  quads: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  core: "Core",
};

/** What a movement needs. "bodyweight" needs nothing, so it is always available. */
export type Gear = "bodyweight" | "dumbbells" | "barbell" | "machines" | "cables" | "bench";

export type ExerciseKind = "resistance" | "cardio";

/**
 * How much to trust a reported RIR (EVIDENCE §7.4).
 *
 * Novices systematically underestimate how close to failure they are — they report 3 reps
 * in reserve when there was 1. Everything downstream of RIR (estimated 1RM, whether a set
 * counted as hard, whether the load goes up) therefore reads a novice's RIR one rep lower.
 * It is the conservative direction in all three: a smaller 1RM estimate and a slower
 * progression, rather than a flattering number and a load the lifter cannot handle.
 */
export type TrainingAge = "novice" | "trained";
export const NOVICE_RIR_DISCOUNT = 1;

export function effectiveRir(rir: number, trainingAge: TrainingAge = "novice"): number {
  const r = Math.max(0, rir);
  return trainingAge === "novice" ? Math.max(0, r - NOVICE_RIR_DISCOUNT) : r;
}

// ---------- estimated 1RM (EVIDENCE §7.5) ----------

/**
 * Both formulas degrade badly past ~10 reps, so GRIT refuses to estimate beyond 12
 * effective reps rather than printing a confident wrong number.
 */
export const E1RM_MAX_REPS = 12;

/** Epley: w · (1 + reps/30). */
export function epley1rm(weightKg: number, reps: number): number {
  return weightKg * (1 + reps / 30);
}

/** Brzycki: w / (1.0278 − 0.0278·reps). */
export function brzycki1rm(weightKg: number, reps: number): number {
  return weightKg / (1.0278 - 0.0278 * reps);
}

/**
 * Estimated one-rep max from a working set (EVIDENCE §7.5). Epley, with RIR folded in by
 * treating the set as `reps + RIR` — the reps that were actually available.
 *
 * A true single taken to failure is not an estimate: the load was lifted once, so it comes
 * back as **measured** and untouched by any formula. Everything else is **modeled**.
 *
 * Returns null when there is nothing honest to say: no load, no reps, or too many reps for
 * the formula to hold.
 */
export function e1rm(
  weightKg: number,
  reps: number,
  rir = 0,
  trainingAge: TrainingAge = "novice",
): Figure | null {
  if (!(weightKg > 0) || !(reps >= 1)) return null;
  const effective = reps + effectiveRir(rir, trainingAge);
  if (effective > E1RM_MAX_REPS) return null;
  if (effective <= 1) return fig(weightKg, "kg", "measured", { cite: "EVIDENCE §7.5" });
  return fig(epley1rm(weightKg, effective), "kg", "modeled", { cite: "EVIDENCE §7.5" });
}

// ---------- volume (EVIDENCE §7.2, §7.6) ----------

/**
 * A "hard set" is within about 5 reps of failure (EVIDENCE §7.2) — that is the set the
 * volume literature counts. Easy sets are still logged; they just do not earn volume.
 */
export const HARD_SET_MAX_RIR = 5;

export function isHardSet(rir: number, trainingAge: TrainingAge = "novice"): boolean {
  return effectiveRir(rir, trainingAge) <= HARD_SET_MAX_RIR;
}

/**
 * A set works the muscles it is named for, and gives the helpers about half credit
 * (`secondary` on an exercise). **This fraction is GRIT's convention, not a finding** —
 * the literature counts sets per muscle without saying what a triceps gets out of a bench
 * press. Recorded in EVIDENCE §7.7 so it is visible rather than buried here.
 */
export const SECONDARY_SET_FRACTION = 0.5;

/** EVIDENCE §7.2's dose-response table, in sets per muscle per week. */
export const WEEKLY_SETS = { minimumLo: 4, minimumHi: 6, goodLo: 10, goodHi: 20, tooMuch: 25 } as const;

/**
 * What to aim for this week. A beginner starts near the bottom of §7.2's 10–20 band and
 * builds into it; opening at 20 sets a muscle buys soreness, not muscle (EVIDENCE §7.7).
 */
export function weeklySetTarget(trainingAge: TrainingAge = "novice"): { lo: number; hi: number } {
  return trainingAge === "novice"
    ? { lo: WEEKLY_SETS.goodLo, hi: 14 }
    : { lo: WEEKLY_SETS.goodLo, hi: WEEKLY_SETS.goodHi };
}

export type VolumeTier = "none" | "under" | "minimum" | "good" | "plenty" | "too-much";

/** Where a week's hard sets for one muscle sit against EVIDENCE §7.2. */
export function volumeTier(hardSets: number): VolumeTier {
  if (hardSets <= 0) return "none";
  if (hardSets < WEEKLY_SETS.minimumLo) return "under";
  if (hardSets < WEEKLY_SETS.goodLo) return "minimum";
  if (hardSets <= WEEKLY_SETS.goodHi) return "good";
  if (hardSets <= WEEKLY_SETS.tooMuch) return "plenty";
  return "too-much";
}

/** One line of plain English for a muscle's week. */
export function volumeNote(muscle: Muscle, hardSets: number, trainingAge: TrainingAge = "novice"): string {
  const name = MUSCLE_LABEL[muscle];
  const target = weeklySetTarget(trainingAge);
  const sets = Math.round(hardSets * 10) / 10;
  switch (volumeTier(hardSets)) {
    case "none":
      return `${name}: nothing hard yet this week.`;
    case "under":
      return `${name}: ${sets} hard sets. ${WEEKLY_SETS.minimumLo}–${WEEKLY_SETS.minimumHi} is the least that builds anything.`;
    case "minimum":
      return `${name}: ${sets} hard sets. Growing, and ${target.lo} would be better.`;
    case "good":
      return `${name}: ${sets} hard sets — in the range that grows muscle.`;
    case "plenty":
      return `${name}: ${sets} hard sets. Plenty; more mostly buys fatigue.`;
    case "too-much":
      return `${name}: ${sets} hard sets. Past ${WEEKLY_SETS.tooMuch} the returns stop and the recovery bill does not.`;
  }
}

/**
 * Σ (reps × load) over the sets given (EVIDENCE §7.6).
 *
 * A secondary metric on purpose: it rewards light high-rep work, so it is never the thing
 * that decides whether a week went well.
 */
export function volumeLoad(sets: { weightKg?: number; reps?: number }[]): Figure {
  const value = sets.reduce((s, x) => s + (x.weightKg ?? 0) * (x.reps ?? 0), 0);
  return fig(value, "kg", "measured", { cite: "EVIDENCE §7.6" });
}

// ---------- rest (EVIDENCE §7.3) ----------

/** At least two minutes on compound work; isolation recovers faster. */
export const REST_COMPOUND_SEC = 120;
export const REST_ISOLATION_SEC = 90;

export function restSecFor(compound: boolean): number {
  return compound ? REST_COMPOUND_SEC : REST_ISOLATION_SEC;
}

// ---------- progression (EVIDENCE §7.3, §7.4) ----------

export interface SetDone {
  weightKg?: number;
  reps?: number;
  rir?: number;
}

export interface RepRange {
  lo: number;
  hi: number;
}

export type NextAction = "add-load" | "add-rep" | "hold" | "back-off";

export interface NextSet {
  action: NextAction;
  /** What to put on the bar. Modeled: it is a suggestion from last time, not a measurement. */
  weightKg: Figure;
  reps: number;
  why: string;
}

/**
 * What to do this session, from what happened last session.
 *
 * Double progression: fill the rep range at one load, then add the smallest jump available
 * and start again at the bottom of the range. Linear and dull, which is what suits a
 * beginner — autoregulated block work needs an RIR you can trust (EVIDENCE §7.4, and the
 * novice discount above).
 *
 * Returns null when last session says nothing useful, so the caller shows no advice rather
 * than inventing some.
 */
export function suggestNext(opts: {
  last: SetDone[];
  range: RepRange;
  stepKg: number;
  trainingAge?: TrainingAge;
}): NextSet | null {
  const { range, stepKg } = opts;
  const age = opts.trainingAge ?? "novice";
  const done = opts.last.filter((s) => (s.weightKg ?? 0) > 0 && (s.reps ?? 0) > 0);
  if (done.length === 0) return null;

  const load = Math.max(...done.map((s) => s.weightKg!));
  const atLoad = done.filter((s) => s.weightKg === load);
  const best = Math.max(...atLoad.map((s) => s.reps!));
  const worst = Math.min(...atLoad.map((s) => s.reps!));
  const toFailure = atLoad.some((s) => effectiveRir(s.rir ?? 0, age) <= 0);
  const kg = (v: number) => fig(v, "kg", "modeled", { cite: "EVIDENCE §7.3" });

  // Every set filled the range with something left in the tank: the load goes up.
  if (worst >= range.hi && !toFailure) {
    return {
      action: "add-load",
      weightKg: kg(load + stepKg),
      reps: range.lo,
      why: `Last time every set reached ${range.hi} with something left, so add ${stepKg} kg and start again at ${range.lo}.`,
    };
  }
  // Could not reach the bottom of the range: about 10% off, then build back up.
  if (best < range.lo) {
    return {
      action: "back-off",
      weightKg: kg(Math.max(stepKg, roundTo(load * 0.9, stepKg))),
      reps: range.lo,
      why: `Last time ${load} kg stopped at ${best} reps, short of ${range.lo}. Take about 10% off and build back.`,
    };
  }
  // The usual week: same load, one more rep than last time.
  return {
    action: "add-rep",
    weightKg: kg(load),
    reps: Math.min(range.hi, best + 1),
    why: toFailure
      ? `You hit failure at ${load} kg last time. Same weight, and stop with a rep or two left.`
      : `Same ${load} kg, one more rep than last time.`,
  };
}

/** The shape the volume count needs from a logged set. */
export interface CountableSet {
  kind?: ExerciseKind;
  primary?: Muscle[];
  secondary?: Muscle[];
  rir?: number;
  reps?: number;
}

/**
 * Hard sets per muscle over the sets given (EVIDENCE §7.2), the number the volume
 * literature is written in. Primary muscles earn a whole set, helpers half
 * (`SECONDARY_SET_FRACTION`); easy sets and cardio earn nothing.
 */
export function hardSetsByMuscle(
  sets: CountableSet[],
  trainingAge: TrainingAge = "novice",
): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  for (const s of sets) {
    if (s.kind === "cardio") continue;
    if (!(s.reps && s.reps > 0)) continue;
    if (!isHardSet(s.rir ?? 0, trainingAge)) continue;
    for (const m of s.primary ?? []) out[m] = (out[m] ?? 0) + 1;
    for (const m of s.secondary ?? []) out[m] = (out[m] ?? 0) + SECONDARY_SET_FRACTION;
  }
  return out;
}
