import { fig, type Figure } from "./figure";

/**
 * What to hang on the bar. Not physiology, but it is arithmetic done under a loaded bar
 * with a rest timer running, which is exactly when people get it wrong — so it lives here
 * with the other formulas (CLAUDE.md rule 10) and is tested.
 */

/** Bars, in kg. A gym's "standard" bar is the 20 kg Olympic one. */
export const BARS = [
  { id: "olympic", label: "Olympic bar", kg: 20 },
  { id: "womens", label: "Women's bar", kg: 15 },
  { id: "short", label: "Short / fixed bar", kg: 10 },
  { id: "none", label: "No bar", kg: 0 },
] as const;

export type BarId = (typeof BARS)[number]["id"];

export const DEFAULT_BAR_KG = 20;

/**
 * A normal metric gym's plates. Every size is a multiple of the smallest, which is what
 * makes the greedy pick below optimal rather than merely close.
 */
export const GYM_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

export interface PlateLoad {
  /** Plates for **one** side of the bar, heaviest first. */
  perSide: number[];
  /** What that actually comes to, bar included. */
  total: Figure;
  /** How far short of the asking weight it lands. 0 when it is exact. */
  shortByKg: number;
  /** True when the bar alone is already more than the target. */
  tooLight: boolean;
}

/**
 * The plates for a target weight: heaviest first, one side only, because that is how a bar
 * is loaded. Unreachable weights come back as the closest loadable one **below** the
 * target, never above it — the lifter asked for a weight they can handle.
 */
export function loadPlates(
  targetKg: number,
  barKg: number = DEFAULT_BAR_KG,
  plates: readonly number[] = GYM_PLATES_KG,
): PlateLoad {
  const bar = Math.max(0, barKg);
  if (!(targetKg > bar)) {
    return {
      perSide: [],
      total: fig(bar, "kg", "measured"),
      shortByKg: 0,
      tooLight: targetKg < bar,
    };
  }
  let remaining = (targetKg - bar) / 2;
  const perSide: number[] = [];
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (remaining >= p - 1e-9) {
      perSide.push(p);
      remaining -= p;
    }
  }
  const loaded = bar + 2 * perSide.reduce((s, p) => s + p, 0);
  return {
    perSide,
    total: fig(loaded, "kg", "measured"),
    shortByKg: Math.round((targetKg - loaded) * 100) / 100,
    tooLight: false,
  };
}

/** "25 + 15 + 2.5" — one side of the bar, for reading at a glance. */
export function platesLabel(perSide: number[]): string {
  if (perSide.length === 0) return "bar only";
  return perSide.join(" + ");
}

/**
 * The smallest load jump available for an exercise, which is what progression steps by
 * (EVIDENCE §7.3). A bar takes the smallest plate on **both** ends, so it moves in 2.5 kg
 * with 1.25s; dumbbells and most machines come in 2 kg or 2.5 kg stops.
 */
export function smallestJumpKg(opts: { barbell: boolean; plates?: readonly number[] }): number {
  if (!opts.barbell) return 2;
  const smallest = Math.min(...(opts.plates ?? GYM_PLATES_KG));
  return smallest * 2;
}
