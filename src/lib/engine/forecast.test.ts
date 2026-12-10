import { describe, expect, it } from "vitest";
import {
  computeTargets,
  FORECAST_BAND,
  forecast,
  GAIN_SURPLUS,
  KCAL_PER_DAY_PER_KG,
  LOSS_PCT_PER_WEEK,
  macros,
  plateauKg,
  PROTEIN_G_PER_KG,
  RECOMP_DEFICIT_FRACTION,
  TAU_DAYS,
  weightAfterDays,
  type Pace,
  type TargetInputs,
} from "./index";

const BASE: TargetInputs = {
  sex: "male",
  kg: 80,
  cm: 178,
  age: 26,
  goal: "lose",
  dayActivity: "sitting",
  gymDaysPerWeek: 4,
  typicalSteps: 6000,
};

describe("pace (EVIDENCE §4.2, §4.4)", () => {
  it("eats less the faster you want to lose", () => {
    const k = (pace: Pace) => computeTargets({ ...BASE, goal: "lose", pace }).kcal.value;
    expect(k("gentle")).toBeGreaterThan(k("steady"));
    expect(k("steady")).toBeGreaterThan(k("fast"));
  });

  it("defaults to the gentle end, which clears the floor for a sedentary beginner", () => {
    expect(LOSS_PCT_PER_WEEK.gentle).toBe(0.5);
    expect(LOSS_PCT_PER_WEEK.steady).toBe(0.75);
    const d = computeTargets({ ...BASE, goal: "lose" });
    expect(d.kcal.value).toBe(computeTargets({ ...BASE, goal: "lose", pace: "gentle" }).kcal.value);
    expect(d.flags).not.toContain("kcal-floor");
  });

  it("eats more the faster you want to gain, inside §4.2's 10–20%", () => {
    const k = (pace: Pace) => computeTargets({ ...BASE, goal: "gain", pace }).kcal.value;
    expect(k("fast")).toBeGreaterThan(k("steady"));
    expect(k("steady")).toBeGreaterThan(k("gentle"));
    expect(GAIN_SURPLUS.gentle).toBe(0.1);
    expect(GAIN_SURPLUS.fast).toBe(0.2);
  });

  it("ignores pace for recomp and maintain, which have no rate", () => {
    for (const goal of ["recomp", "maintain"] as const) {
      const a = computeTargets({ ...BASE, goal, pace: "gentle" }).kcal.value;
      const b = computeTargets({ ...BASE, goal, pace: "fast" }).kcal.value;
      expect(a).toBe(b);
    }
  });
});

describe("recomp (EVIDENCE §4.4)", () => {
  const r = computeTargets({ ...BASE, goal: "recomp" });

  it("sits 5% under maintenance, not in a real deficit", () => {
    expect(r.kcal.value).toBeCloseTo(Math.round((r.maintenance.value * (1 - RECOMP_DEFICIT_FRACTION)) / 10) * 10, 0);
    expect(r.kcal.value).toBeLessThan(r.maintenance.value);
    expect(r.kcal.value).toBeGreaterThan(computeTargets({ ...BASE, goal: "lose" }).kcal.value);
  });

  it("carries the highest protein of any goal", () => {
    expect(PROTEIN_G_PER_KG.recomp).toBe(2.2);
    expect(r.proteinG.value).toBe(Math.round(2.2 * BASE.kg));
    for (const goal of ["lose", "gain", "maintain"] as const) {
      expect(computeTargets({ ...BASE, goal }).proteinG.value).toBeLessThanOrEqual(r.proteinG.value);
    }
  });

  it("cites §4.4 rather than §4.2", () => {
    expect(r.citeRefs).toContain("§4.4");
    expect(r.citeRefs).not.toContain("§4.2");
  });

  it("still obeys the macro floors (rule 9)", () => {
    const m = macros(r.kcal.value, BASE.kg, "recomp");
    expect(m.fatG).toBeGreaterThanOrEqual(Math.round(0.6 * BASE.kg));
    expect(m.proteinG).toBeGreaterThanOrEqual(Math.round(0.8 * BASE.kg));
  });

  it("reports the gap to maintenance so the forecast can use it", () => {
    expect(r.dailyKcalDelta).toBeLessThan(0);
    expect(r.dailyKcalDelta).toBeCloseTo(r.kcal.value - r.maintenance.value, 6);
  });
});

describe("forecast is Hall, never 3500 kcal (EVIDENCE §4.1, rule 3)", () => {
  it("plateaus at 22 kcal a day per kg", () => {
    expect(plateauKg(80, -500)).toBeCloseTo(80 - 500 / KCAL_PER_DAY_PER_KG, 6);
    expect(plateauKg(80, -500)).toBeCloseTo(57.27, 2);
  });

  it("predicts far less than the 3500 rule over a season", () => {
    const naive = (500 * 130) / 7700; // the rule GRIT refuses to ship: ~8.4 kg
    const hall = 80 - weightAfterDays(80, -500, 130);
    expect(hall).toBeLessThan(naive);
    expect(hall).toBeCloseTo(5.0, 1);
  });

  it("flattens instead of running away", () => {
    const oneYear = 80 - weightAfterDays(80, -500, 365);
    const tenYears = 80 - weightAfterDays(80, -500, 3650);
    expect(oneYear).toBeCloseTo(500 / KCAL_PER_DAY_PER_KG / 2, 1); // half the change in year one
    expect(tenYears).toBeLessThan(500 / KCAL_PER_DAY_PER_KG);
  });

  it("gives a range of weeks, never one day", () => {
    const f = forecast({ startKg: 80, targetKg: 75, dailyKcalDelta: -500 });
    expect(f.reachable).toBe(true);
    expect(f.weeks![0]).toBeLessThan(f.weeks![1]);
    expect(f.days!.band![0]).toBeCloseTo(f.days!.value * (1 - FORECAST_BAND), 0);
    expect(f.days!.provenance).toBe("modeled");
    expect(f.summary).toContain("range");
  });

  it("inverts its own curve", () => {
    const f = forecast({ startKg: 80, targetKg: 72, dailyKcalDelta: -400 });
    expect(weightAfterDays(80, -400, f.days!.value)).toBeCloseTo(72, 1);
  });

  it("says so when the target is past the plateau", () => {
    const f = forecast({ startKg: 80, targetKg: 55, dailyKcalDelta: -400 });
    expect(f.reachable).toBe(false);
    expect(f.days).toBeNull();
    expect(f.plateauKg.value).toBeCloseTo(61.8, 1);
    expect(f.summary).toContain("61.8");
  });

  it("says so when the plan goes the other way", () => {
    const f = forecast({ startKg: 80, targetKg: 75, dailyKcalDelta: +300 });
    expect(f.reachable).toBe(false);
    expect(f.summary).toContain("does not move you");
  });

  it("handles gaining as well as losing", () => {
    const f = forecast({ startKg: 60, targetKg: 63, dailyKcalDelta: +250 });
    expect(f.reachable).toBe(true);
    expect(f.plateauKg.value).toBeCloseTo(71.4, 1);
    expect(f.weeks![0]).toBeGreaterThan(0);
  });

  it("is already there at the target", () => {
    const f = forecast({ startKg: 75, targetKg: 75, dailyKcalDelta: -500 });
    expect(f.reachable).toBe(false);
    expect(f.summary).toContain("at your target");
  });

  it("uses a time constant of about 527 days", () => {
    expect(TAU_DAYS).toBeCloseTo(526.6, 1);
  });
});
