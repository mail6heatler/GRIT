/**
 * Every number GRIT shows is a Figure, never a bare number (CLAUDE.md rule 4, EVIDENCE §13.1).
 * measured = scale reading, typed step count, logged reps
 * estimated = food entries, body-fat guesses (carry a band)
 * modeled = anything a formula produced (energy, targets, projections)
 */
export type Provenance = "measured" | "estimated" | "modeled";

export interface Figure {
  value: number;
  unit: string;
  provenance: Provenance;
  band?: [number, number];
  cite?: string;
}

export function fig(
  value: number,
  unit: string,
  provenance: Provenance,
  extra: Pick<Figure, "band" | "cite"> = {},
): Figure {
  return { value, unit, provenance, ...extra };
}

/** A ± fraction band around a value, e.g. ±10% for Mifflin–St Jeor. */
export function bandOf(value: number, fraction: number): [number, number] {
  return [value * (1 - fraction), value * (1 + fraction)];
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}
