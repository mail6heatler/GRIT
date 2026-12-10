import { fig, type Figure } from "./figure";

/**
 * Where a weight target lands in time, the Hall way (EVIDENCE §4.1).
 *
 * The 3500-kcal rule is not used here and must not be (CLAUDE.md rule 3): it
 * assumes a body that never adapts, so it promises loss without end. The real
 * curve flattens, which is why this returns a plateau as well as a date, and a
 * range rather than a day.
 */

/** A sustained change of ~22 kcal/day buys ~1 kg of eventual weight change (EVIDENCE §4.1). */
export const KCAL_PER_DAY_PER_KG = 22;
/** Half of the eventual change arrives in the first year (EVIDENCE §4.1). */
export const HALF_LIFE_DAYS = 365;
/** Time constant of the approach, in days. */
export const TAU_DAYS = HALF_LIFE_DAYS / Math.LN2;
/** How wide the honest range around a projected date is. */
export const FORECAST_BAND = 0.25;

export interface ForecastInput {
  startKg: number;
  targetKg: number;
  /** Daily intake minus maintenance: negative to lose, positive to gain. */
  dailyKcalDelta: number;
}

export interface ForecastResult {
  /** False when this intake plateaus before the target, however long you wait. */
  reachable: boolean;
  /** Where the weight settles at this intake if nothing else changes. */
  plateauKg: Figure;
  /** Days to the target. Null when it is not reachable at this intake. */
  days: Figure | null;
  /** Whole weeks, low and high end of the band. Null when not reachable. */
  weeks: [number, number] | null;
  /** One plain-English sentence for the screen. */
  summary: string;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** The weight this intake eventually settles at. */
export function plateauKg(startKg: number, dailyKcalDelta: number): number {
  return startKg + dailyKcalDelta / KCAL_PER_DAY_PER_KG;
}

/** Weight after `days` at this intake, on the Hall curve. */
export function weightAfterDays(startKg: number, dailyKcalDelta: number, days: number): number {
  const total = dailyKcalDelta / KCAL_PER_DAY_PER_KG;
  return startKg + total * (1 - Math.exp(-days / TAU_DAYS));
}

export function forecast(i: ForecastInput): ForecastResult {
  const settle = plateauKg(i.startKg, i.dailyKcalDelta);
  const plateau = fig(round1(settle), "kg", "modeled", { cite: "EVIDENCE §4.1" });
  const total = settle - i.startKg;
  const need = i.targetKg - i.startKg;

  // Already there, or heading the wrong way, or stalling short of it.
  const wrongWay = need === 0 || total === 0 || Math.sign(need) !== Math.sign(total);
  const short = Math.abs(need) >= Math.abs(total) * 0.98;
  if (wrongWay || short) {
    return {
      reachable: false,
      plateauKg: plateau,
      days: null,
      weeks: null,
      summary:
        need === 0
          ? "You are at your target weight."
          : wrongWay
            ? `This plan does not move you toward ${round1(i.targetKg)} kg.`
            : `Eating this much settles at about ${round1(settle)} kg, short of ${round1(i.targetKg)} kg. ` +
              "To go further you would eat a little less, or move a little more.",
    };
  }

  const days = -TAU_DAYS * Math.log(1 - need / total);
  const low = Math.round((days * (1 - FORECAST_BAND)) / 7);
  const high = Math.round((days * (1 + FORECAST_BAND)) / 7);
  return {
    reachable: true,
    plateauKg: plateau,
    days: fig(Math.round(days), "days", "modeled", {
      band: [days * (1 - FORECAST_BAND), days * (1 + FORECAST_BAND)],
      cite: "EVIDENCE §4.1",
    }),
    weeks: [low, high],
    summary:
      `About ${low} to ${high} weeks to reach ${round1(i.targetKg)} kg, if you keep this up. ` +
      "It is a range because bodies slow down as they lose, and nobody can name the day.",
  };
}
