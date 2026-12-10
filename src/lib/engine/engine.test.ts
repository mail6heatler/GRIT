import { describe, expect, it } from "vitest";
import {
  ageOn,
  calorieFloor,
  cmToFtIn,
  computeTargets,
  dayBurn,
  formulaTdee,
  ftInToCm,
  macros,
  mifflinRee,
  neatBaseline,
  netMetKcal,
  stepsKcal,
  tef,
  typicalGymKcalPerDay,
} from "./index";
import * as exercise from "./exercise";

describe("Mifflin–St Jeor (EVIDENCE §1.1)", () => {
  it("matches the textbook male value", () => {
    // 10·80 + 6.25·180 − 5·30 + 5 = 1780
    expect(mifflinRee({ sex: "male", kg: 80, cm: 180, age: 30 }).value).toBe(1780);
  });
  it("matches the textbook female value", () => {
    // 10·60 + 6.25·165 − 5·25 − 161 = 1345.25
    expect(mifflinRee({ sex: "female", kg: 60, cm: 165, age: 25 }).value).toBeCloseTo(1345.25, 2);
  });
  it("is modeled with a ±10% band", () => {
    const r = mifflinRee({ sex: "male", kg: 80, cm: 180, age: 30 });
    expect(r.provenance).toBe("modeled");
    expect(r.band![0]).toBeCloseTo(1602, 0);
    expect(r.band![1]).toBeCloseTo(1958, 0);
  });
});

describe("exercise is net, never gross (EVIDENCE §3.1, rule 1)", () => {
  it("subtracts 1 MET", () => {
    // (3.5 − 1) × 3.5 × 80 / 200 = 3.5 kcal/min → 60 min = 210
    expect(netMetKcal(3.5, 80, 60).value).toBeCloseTo(210, 6);
  });
  it("gives zero for resting-level activity", () => {
    expect(netMetKcal(1, 80, 60).value).toBe(0);
    expect(netMetKcal(0.5, 80, 60).value).toBe(0);
  });
  it("exposes no gross function", () => {
    expect(Object.keys(exercise).some((k) => /gross/i.test(k))).toBe(false);
  });
  it("prices steps at 3 MET per 100 steps/min (EVIDENCE §3.5)", () => {
    // 0.00035 × 78 × 8100 = 221.13
    expect(stepsKcal(8100, 78).value).toBeCloseTo(221.13, 2);
    expect(stepsKcal(-5, 78).value).toBe(0);
  });
  it("averages gym sessions over the week", () => {
    // 45 min at 3.5 MET, 78 kg = 153.56; × 3 / 7 = 65.81
    expect(typicalGymKcalPerDay(3, 78).value).toBeCloseTo(65.81, 2);
    expect(typicalGymKcalPerDay(9, 78).value).toBeCloseTo(153.56, 2);
  });
});

describe("component model (EVIDENCE §2.1, rule 2)", () => {
  it("TEF is 10% of intake", () => {
    expect(tef(2000).value).toBe(200);
    expect(tef(-10).value).toBe(0);
  });
  it("adds the parts of a day", () => {
    const b = dayBurn({ reeKcal: 1730, neatBaselineKcal: 173, stepsKcal: 221, exerciseKcal: 154, intakeKcal: 2000 });
    expect(b.value).toBe(1730 + 173 + 221 + 154 + 200);
  });
  it("solves maintenance TEF without a PAL multiplier", () => {
    const t = formulaTdee({ reeKcal: 1800, neatBaselineKcal: 0, typicalStepsKcal: 0, typicalExerciseKcal: 0 });
    expect(t.value).toBeCloseTo(2000, 6);
  });
  it("keeps everyday moving small because steps are counted separately", () => {
    expect(neatBaseline(1730, "sitting").value).toBeCloseTo(173, 6);
    expect(neatBaseline(1730, "heavy").value).toBeCloseTo(519, 6);
  });
});

describe("macros in §6.5 order with floors (rule 9)", () => {
  it("sets protein first, then fat, then carbs", () => {
    const m = macros(2000, 80, "maintain");
    expect(m.proteinG).toBe(128); // 1.6 × 80
    expect(m.fatG).toBe(48); // max(0.6 × 80, 0.2 × 2000 / 9 = 44.4)
    expect(m.carbG).toBe(264); // (2000 − 512 − 432) / 4
    expect(m.flags).toEqual([]);
  });
  it("uses the higher protein rate in a deficit", () => {
    const m = macros(1500, 60, "lose");
    expect(m.proteinG).toBe(120); // 2.0 × 60
    expect(m.fatG).toBe(36); // floor 0.6 × 60 beats 0.2 × 1500 / 9
    expect(m.carbG).toBe(174);
  });
  it("never drops fat below 0.6 g/kg or carbs below zero", () => {
    const m = macros(1200, 120, "lose");
    expect(m.fatG).toBe(72);
    expect(m.carbG).toBe(0);
    expect(m.flags).toContain("carb-low");
  });
});

describe("calorie targets (EVIDENCE §4.2)", () => {
  const rafi = {
    sex: "male" as const,
    kg: 78,
    cm: ftInToCm(5, 7),
    age: 24,
    goal: "lose" as const,
    dayActivity: "sitting" as const,
    gymDaysPerWeek: 3,
  };

  it("works out a gentle deficit for fat loss", () => {
    const t = computeTargets(rafi);
    // REE 1728.6 · NEAT 172.9 · steps 136.5 · gym 65.8 → /0.9 = 2337.6
    // gentle = 0.5%/wk of 78 kg = 0.39 kg → −429 → 1910
    expect(t.maintenance.value).toBeCloseTo(2337.6, 0);
    expect(t.kcal.value).toBe(1910);
    expect(t.proteinG.value).toBe(156);
    expect(t.flags).toEqual([]);
    expect(t.rationale).toContain("1,729");
    expect(t.rationale).toContain("0.5%");
    expect(t.rationale).toContain("0.4 kg");
  });

  it("holds a faster pace at the floor rather than going under it (rule 9)", () => {
    // steady = 0.75%/wk = 0.585 kg → −643.5 → 1694, which is under this man's REE
    const t = computeTargets({ ...rafi, pace: "steady" });
    expect(t.kcal.value).toBe(1730);
    expect(t.flags).toContain("kcal-floor");
    expect(t.rationale).toContain("safe minimum");
  });

  it("adds 10% for muscle gain and nothing for maintenance", () => {
    const m = computeTargets({ ...rafi, goal: "maintain" }).kcal.value;
    const g = computeTargets({ ...rafi, goal: "gain" }).kcal.value;
    expect(m).toBe(2340);
    expect(g).toBe(2570);
    // the faster paces are opt-in, and reach §4.2's 20% ceiling
    expect(computeTargets({ ...rafi, goal: "gain", pace: "fast" }).kcal.value).toBe(2810);
  });

  it("uses typed steps when there are some", () => {
    const more = computeTargets({ ...rafi, typicalSteps: 10000 }).kcal.value;
    expect(more).toBeGreaterThan(1910);
  });

  it("never sets a goal below the safe floor (rule 9)", () => {
    const small = computeTargets({
      sex: "female",
      kg: 45,
      cm: 150,
      age: 60,
      goal: "lose",
      dayActivity: "sitting",
      gymDaysPerWeek: 0,
    });
    expect(small.kcal.value).toBeGreaterThanOrEqual(1200);
    expect(small.flags).toContain("kcal-floor");
  });

  it("floors at REE when REE is above the fixed minimum", () => {
    expect(calorieFloor("male", 1729)).toBe(1729);
    expect(calorieFloor("female", 1100)).toBe(1200);
  });
});

describe("units", () => {
  it("converts feet and inches", () => {
    expect(ftInToCm(5, 7)).toBeCloseTo(170.18, 2);
    expect(cmToFtIn(170.18)).toEqual({ ft: 5, inch: 7 });
    expect(cmToFtIn(182.88)).toEqual({ ft: 6, inch: 0 });
  });
  it("ages from the day the age was typed", () => {
    expect(ageOn(24, "2026-12-10", "2026-12-10")).toBe(24);
    expect(ageOn(24, "2026-12-10", "2027-12-09")).toBe(24);
    expect(ageOn(24, "2026-12-10", "2027-12-10")).toBe(25);
  });
});
