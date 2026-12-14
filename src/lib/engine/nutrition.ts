import { bandOf, fig, type Figure } from "./figure";

/**
 * Food arithmetic: what an amount of a food carries, what a day adds up to, and the
 * balancer that fits a planned day to the targets. Pure, like the rest of the engine.
 */

export interface Macros {
  kcal: number;
  proteinG: number;
  carbG: number;
  fatG: number;
}

/** The macros of `per` units of a food (100 g, 1 piece, 1 tsp…), and the step it moves in. */
export interface FoodFacts {
  per: number;
  kcal: number;
  proteinG: number;
  carbG: number;
  fatG: number;
  /** The smallest sensible change: 10 g of rice, half a ruti, one egg. */
  step: number;
}

export const ZERO_MACROS: Macros = { kcal: 0, proteinG: 0, carbG: 0, fatG: 0 };

/**
 * How sure a logged food number is: ±20%, as an estimate (EVIDENCE §12.1). A plate weighed
 * by eye and a recipe's oil guessed from the pot are not measurements, and the screen must
 * not let them look like one (rule 4).
 */
export const FOOD_ENTRY_BAND = 0.2;

export function macrosFor(food: FoodFacts, amount: number): Macros {
  const r = food.per > 0 ? Math.max(0, amount) / food.per : 0;
  return { kcal: food.kcal * r, proteinG: food.proteinG * r, carbG: food.carbG * r, fatG: food.fatG * r };
}

export function addMacros(list: Iterable<Macros>): Macros {
  const t = { ...ZERO_MACROS };
  for (const m of list) {
    t.kcal += m.kcal;
    t.proteinG += m.proteinG;
    t.carbG += m.carbG;
    t.fatG += m.fatG;
  }
  return t;
}

/**
 * Re-price a logged entry for a new amount from its own snapshot, never from today's food
 * table (rule 5): if a food's numbers are corrected later, an old meal stays as it was.
 */
export function rescaleMacros(snapshot: Macros, fromAmount: number, toAmount: number): Macros {
  if (!(fromAmount > 0)) return { ...ZERO_MACROS };
  const r = Math.max(0, toAmount) / fromAmount;
  return {
    kcal: snapshot.kcal * r,
    proteinG: snapshot.proteinG * r,
    carbG: snapshot.carbG * r,
    fatG: snapshot.fatG * r,
  };
}

/** A logged amount of energy, carried as the estimate it is. */
export function intakeFigure(kcal: number): Figure {
  return fig(kcal, "kcal", "estimated", { band: bandOf(kcal, FOOD_ENTRY_BAND), cite: "EVIDENCE §12.1" });
}

/** Snap an amount to its food's step: 247 g of rice moving in 10s is 250. */
export function roundToStep(amount: number, step: number): number {
  if (!(step > 0)) return amount;
  return +(Math.round(amount / step) * step).toFixed(2);
}

// ---------------------------------------------------------------- the day's verdict

export interface MacroTargets {
  kcal: number;
  proteinG: number;
  carbG: number;
  fatG: number;
}

export type DayVerdict = "empty" | "on" | "under" | "over" | "protein-low";

/**
 * How a logged day went, in one word (EVIDENCE §12.1, a GRIT choice): within ±10% of the
 * calorie goal with at least 90% of the protein is on target. Tighter than ±10% would be
 * false precision, since every entry is itself ±20%.
 */
export const DAY_KCAL_TOLERANCE = 0.1;
export const DAY_PROTEIN_SHARE = 0.9;

export function dayVerdict(eaten: Macros, target: MacroTargets): DayVerdict {
  if (eaten.kcal <= 0) return "empty";
  if (eaten.kcal > target.kcal * (1 + DAY_KCAL_TOLERANCE)) return "over";
  if (eaten.kcal < target.kcal * (1 - DAY_KCAL_TOLERANCE)) return "under";
  if (eaten.proteinG < target.proteinG * DAY_PROTEIN_SHARE) return "protein-low";
  return "on";
}

// ---------------------------------------------------------------- the balancer

/**
 * Which macro an item is the lever for. `x` is fixed: the vegetables, the dal, the banana
 * in the bowl — balancing moves the rice and the chicken, not the shak.
 */
export type Lever = "p" | "c" | "f" | "x";

export interface PlanItem {
  food: FoodFacts;
  /** The amount as written in the menu. Bounds are set from this, not from where it drifted. */
  amount: number;
  lever: Lever;
  /** Oil may go to zero; nothing else may vanish from a dish. */
  canZero?: boolean;
}

/** How far a lever may move from the menu's amount: a third of it up to three and a half times. */
const MIN_SHARE = 0.35;
const MAX_SHARE = 3.5;
const MAX_PASSES = 500;

function bounds(it: PlanItem): [number, number] {
  const s = it.food.step;
  const lo = it.canZero ? 0 : Math.max(s, roundToStep(it.amount * MIN_SHARE, s));
  const hi = Math.max(s * 2, roundToStep(it.amount * MAX_SHARE, s));
  return [lo, hi];
}

function det3(m: number[][]): number {
  return (
    m[0]![0]! * (m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!) -
    m[0]![1]! * (m[1]![0]! * m[2]![2]! - m[1]![2]! * m[2]![0]!) +
    m[0]![2]! * (m[1]![0]! * m[2]![1]! - m[1]![1]! * m[2]![0]!)
  );
}

/**
 * Fit a planned day's amounts to protein, carb and fat targets, and return the new amounts
 * in the same order as the items.
 *
 * Two passes. First the three lever groups (protein foods, starches, fats) are each scaled
 * by one factor, found by solving the 3×3 system exactly; then single-step nudges, one food
 * at a time, close what rounding to real portions left. The error weighs protein ×3 and fat
 * ×2 over carbs, so when not everything can be hit, carbs give way first.
 *
 * It never crosses the bounds, and the targets it aims at are the ones `computeTargets`
 * already floored (rule 9), so it cannot plan below a floor either.
 */
export function balanceAmounts(items: PlanItem[], target: Pick<MacroTargets, "proteinG" | "carbG" | "fatG">): number[] {
  const amounts = items.map((it) => it.amount);
  const levers = items.map((it, i) => i).filter((i) => items[i]!.lever !== "x" && items[i]!.food.kcal > 0);
  if (levers.length === 0) return amounts;

  const at = (i: number) => macrosFor(items[i]!.food, amounts[i]!);
  const fixed = addMacros(items.map((_, i) => i).filter((i) => !levers.includes(i)).map(at));
  const group = (l: Lever) => addMacros(levers.filter((i) => items[i]!.lever === l).map(at));
  const G = { p: group("p"), c: group("c"), f: group("f") };

  const A = [
    [G.p.proteinG, G.c.proteinG, G.f.proteinG],
    [G.p.carbG, G.c.carbG, G.f.carbG],
    [G.p.fatG, G.c.fatG, G.f.fatG],
  ];
  const B = [target.proteinG - fixed.proteinG, target.carbG - fixed.carbG, target.fatG - fixed.fatG];
  const D = det3(A);
  if (Math.abs(D) > 1e-6) {
    const factor = [0, 1, 2].map((j) => {
      const M = A.map((row, r) => row.map((v, c) => (c === j ? B[r]! : v)));
      return Math.min(MAX_SHARE, Math.max(MIN_SHARE, det3(M) / D));
    });
    const by: Record<Exclude<Lever, "x">, number> = { p: factor[0]!, c: factor[1]!, f: factor[2]! };
    for (const i of levers) {
      const it = items[i]!;
      const [lo, hi] = bounds(it);
      amounts[i] = Math.min(hi, Math.max(lo, roundToStep(amounts[i]! * by[it.lever as "p" | "c" | "f"], it.food.step)));
    }
  }

  const err = (t: Macros) =>
    3 * ((t.proteinG - target.proteinG) / target.proteinG) ** 2 +
    ((t.carbG - target.carbG) / target.carbG) ** 2 +
    2 * ((t.fatG - target.fatG) / target.fatG) ** 2;

  let total = addMacros(items.map((_, i) => at(i)));
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let best: { i: number; amount: number; total: Macros } | null = null;
    let bestErr = err(total);
    for (const i of levers) {
      const f = items[i]!.food;
      const [lo, hi] = bounds(items[i]!);
      for (const dir of [1, -1]) {
        const next = +(amounts[i]! + dir * f.step).toFixed(2);
        if (next < lo - 1e-9 || next > hi + 1e-9) continue;
        const d = macrosFor(f, f.step);
        const t: Macros = {
          kcal: total.kcal + dir * d.kcal,
          proteinG: total.proteinG + dir * d.proteinG,
          carbG: total.carbG + dir * d.carbG,
          fatG: total.fatG + dir * d.fatG,
        };
        const e = err(t);
        if (e < bestErr - 1e-12) {
          bestErr = e;
          best = { i, amount: next, total: t };
        }
      }
    }
    if (!best) break;
    amounts[best.i] = best.amount;
    total = best.total;
  }
  return amounts;
}

/** True when protein, carbs and fat each sit within `tolerance` of target: the plan check. */
export function macrosOnTarget(
  t: Macros,
  target: Pick<MacroTargets, "proteinG" | "carbG" | "fatG">,
  tolerance = 0.05,
): boolean {
  return (
    Math.abs(t.proteinG - target.proteinG) <= target.proteinG * tolerance &&
    Math.abs(t.carbG - target.carbG) <= target.carbG * tolerance &&
    Math.abs(t.fatG - target.fatG) <= target.fatG * tolerance
  );
}
