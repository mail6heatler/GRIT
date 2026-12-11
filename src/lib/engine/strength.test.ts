import { describe, expect, it } from "vitest";
import {
  brzycki1rm,
  e1rm,
  effectiveRir,
  epley1rm,
  hardSetsByMuscle,
  HARD_SET_MAX_RIR,
  isHardSet,
  restSecFor,
  REST_COMPOUND_SEC,
  REST_ISOLATION_SEC,
  SECONDARY_SET_FRACTION,
  suggestNext,
  volumeLoad,
  volumeNote,
  volumeTier,
  weeklySetTarget,
} from "./index";

describe("RIR confidence by training age (EVIDENCE §7.4)", () => {
  it("reads a novice's reported RIR one rep closer to failure", () => {
    expect(effectiveRir(3, "novice")).toBe(2);
    expect(effectiveRir(0, "novice")).toBe(0);
  });
  it("takes a trained lifter at their word", () => {
    expect(effectiveRir(3, "trained")).toBe(3);
  });
  it("never goes below zero, and treats a negative entry as failure", () => {
    expect(effectiveRir(-2, "trained")).toBe(0);
    expect(effectiveRir(-2, "novice")).toBe(0);
  });
  it("defaults to novice, which is who GRIT is for", () => {
    expect(effectiveRir(3)).toBe(2);
  });
});

describe("estimated 1RM (EVIDENCE §7.5)", () => {
  it("matches Epley by hand", () => {
    // 100 × (1 + 5/30) = 116.67
    expect(epley1rm(100, 5)).toBeCloseTo(116.667, 3);
  });
  it("matches Brzycki by hand", () => {
    // 100 / (1.0278 − 0.0278×5) = 100 / 0.8888 = 112.51
    expect(brzycki1rm(100, 5)).toBeCloseTo(112.511, 3);
  });
  it("folds RIR into the reps that were available", () => {
    // novice reporting 2 RIR is read as 1: 5 + 1 = 6 effective reps
    expect(e1rm(100, 5, 2)!.value).toBeCloseTo(120, 6);
    // a trained lifter's 2 RIR is taken as 2: 5 + 2 = 7
    expect(e1rm(100, 5, 2, "trained")!.value).toBeCloseTo(123.333, 3);
  });
  it("is modeled, and cites the formula", () => {
    const f = e1rm(100, 5, 0)!;
    expect(f.provenance).toBe("modeled");
    expect(f.unit).toBe("kg");
    expect(f.cite).toBe("EVIDENCE §7.5");
  });
  it("calls a single to failure measured, not estimated", () => {
    const f = e1rm(120, 1, 0)!;
    expect(f.value).toBe(120);
    expect(f.provenance).toBe("measured");
  });
  it("refuses to estimate past 12 effective reps, where the formula fails", () => {
    expect(e1rm(60, 13, 0)).toBeNull();
    expect(e1rm(60, 12, 0)).not.toBeNull();
    // 12 reps with 2 RIR reported by a novice = 13 effective: out of range
    expect(e1rm(60, 12, 2)).toBeNull();
  });
  it("says nothing when there is no set to read", () => {
    expect(e1rm(0, 5)).toBeNull();
    expect(e1rm(100, 0)).toBeNull();
  });
});

describe("hard sets and weekly volume (EVIDENCE §7.2)", () => {
  it("counts a set within ~5 reps of failure", () => {
    expect(HARD_SET_MAX_RIR).toBe(5);
    expect(isHardSet(2)).toBe(true);
    expect(isHardSet(5)).toBe(true);
    expect(isHardSet(9)).toBe(false);
  });
  it("places a week against the dose-response table", () => {
    expect(volumeTier(0)).toBe("none");
    expect(volumeTier(3)).toBe("under");
    expect(volumeTier(4)).toBe("minimum");
    expect(volumeTier(9.5)).toBe("minimum");
    expect(volumeTier(10)).toBe("good");
    expect(volumeTier(20)).toBe("good");
    expect(volumeTier(21)).toBe("plenty");
    expect(volumeTier(25)).toBe("plenty");
    expect(volumeTier(26)).toBe("too-much");
  });
  it("starts a beginner at the bottom of the 10-20 band, not the top", () => {
    expect(weeklySetTarget("novice")).toEqual({ lo: 10, hi: 14 });
    expect(weeklySetTarget("trained")).toEqual({ lo: 10, hi: 20 });
  });
  it("gives helpers half a set and the named muscles a whole one", () => {
    expect(SECONDARY_SET_FRACTION).toBe(0.5);
    const counted = hardSetsByMuscle([
      { kind: "resistance", primary: ["chest"], secondary: ["triceps"], reps: 8, rir: 2 },
      { kind: "resistance", primary: ["chest"], secondary: ["triceps"], reps: 8, rir: 2 },
    ]);
    expect(counted.chest).toBe(2);
    expect(counted.triceps).toBe(1);
  });
  it("ignores cardio, easy sets and sets with no reps", () => {
    const counted = hardSetsByMuscle([
      { kind: "cardio", primary: [], reps: 0 },
      { kind: "resistance", primary: ["back"], reps: 8, rir: 9 },
      { kind: "resistance", primary: ["back"], reps: 0, rir: 1 },
    ]);
    expect(counted.back ?? 0).toBe(0);
  });
  it("writes a line a person can read", () => {
    expect(volumeNote("chest", 0)).toContain("nothing hard yet");
    expect(volumeNote("chest", 12)).toContain("grows muscle");
    expect(volumeNote("chest", 30)).toContain("recovery bill");
  });
});

describe("volume load is secondary (EVIDENCE §7.6)", () => {
  it("sums reps × load and calls it measured", () => {
    const f = volumeLoad([
      { weightKg: 50, reps: 10 },
      { weightKg: 60, reps: 8 },
    ]);
    expect(f.value).toBe(980);
    expect(f.provenance).toBe("measured");
  });
  it("treats a bodyweight set as no external load", () => {
    expect(volumeLoad([{ reps: 12 }]).value).toBe(0);
  });
});

describe("rest between sets (EVIDENCE §7.3)", () => {
  it("gives compound work at least two minutes", () => {
    expect(restSecFor(true)).toBe(REST_COMPOUND_SEC);
    expect(REST_COMPOUND_SEC).toBeGreaterThanOrEqual(120);
    expect(restSecFor(false)).toBe(REST_ISOLATION_SEC);
  });
});

describe("what to do next session (EVIDENCE §7.3, §7.4)", () => {
  const range = { lo: 6, hi: 10 };

  it("adds load once every set fills the range with something left", () => {
    const next = suggestNext({
      last: [
        { weightKg: 50, reps: 10, rir: 2 },
        { weightKg: 50, reps: 10, rir: 2 },
      ],
      range,
      stepKg: 2.5,
    });
    expect(next!.action).toBe("add-load");
    expect(next!.weightKg.value).toBe(52.5);
    expect(next!.reps).toBe(6);
    expect(next!.weightKg.provenance).toBe("modeled");
  });

  it("holds the load when the range was filled only by going to failure", () => {
    // A novice reporting 1 RIR is read as 0: that was failure, so the load stays.
    const next = suggestNext({ last: [{ weightKg: 50, reps: 10, rir: 1 }], range, stepKg: 2.5 });
    expect(next!.action).toBe("add-rep");
    expect(next!.weightKg.value).toBe(50);
    expect(next!.why).toContain("failure");
  });

  it("asks for one more rep in the usual week", () => {
    const next = suggestNext({ last: [{ weightKg: 50, reps: 7, rir: 2 }], range, stepKg: 2.5 });
    expect(next!.action).toBe("add-rep");
    expect(next!.weightKg.value).toBe(50);
    expect(next!.reps).toBe(8);
  });

  it("never asks for more reps than the range holds", () => {
    const next = suggestNext({ last: [{ weightKg: 50, reps: 10, rir: 0 }], range, stepKg: 2.5 });
    expect(next!.reps).toBe(10);
  });

  it("backs off about 10% when the load stopped short of the range", () => {
    const next = suggestNext({ last: [{ weightKg: 50, reps: 4, rir: 0 }], range, stepKg: 2.5 });
    expect(next!.action).toBe("back-off");
    // 50 × 0.9 = 45, already on a 2.5 kg step
    expect(next!.weightKg.value).toBe(45);
    expect(next!.reps).toBe(6);
  });

  it("keeps a back-off on a weight the gym can actually load", () => {
    const next = suggestNext({ last: [{ weightKg: 20, reps: 3, rir: 0 }], range, stepKg: 2.5 });
    // 20 × 0.9 = 18 → rounded to the nearest 2.5 kg step
    expect(next!.weightKg.value % 2.5).toBe(0);
  });

  it("reads the heaviest set as the working load", () => {
    const next = suggestNext({
      last: [
        { weightKg: 40, reps: 10, rir: 4 },
        { weightKg: 50, reps: 7, rir: 2 },
      ],
      range,
      stepKg: 2.5,
    });
    expect(next!.weightKg.value).toBe(50);
    expect(next!.reps).toBe(8);
  });

  it("suggests nothing at all the first time, rather than guessing", () => {
    expect(suggestNext({ last: [], range, stepKg: 2.5 })).toBeNull();
    expect(suggestNext({ last: [{ reps: 10 }], range, stepKg: 2.5 })).toBeNull();
  });
});
