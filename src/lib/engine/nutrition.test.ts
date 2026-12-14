import { describe, expect, it } from "vitest";
import {
  addMacros,
  balanceAmounts,
  dayVerdict,
  FOOD_ENTRY_BAND,
  intakeFigure,
  macrosFor,
  macrosOnTarget,
  rescaleMacros,
  roundToStep,
  type FoodFacts,
  type PlanItem,
} from "./index";

const rice: FoodFacts = { per: 100, kcal: 130, proteinG: 2.7, carbG: 28.2, fatG: 0.3, step: 10 };
const chicken: FoodFacts = { per: 100, kcal: 120, proteinG: 22.5, carbG: 0, fatG: 2.6, step: 10 };
const oil: FoodFacts = { per: 1, kcal: 40, proteinG: 0, carbG: 0, fatG: 4.5, step: 0.5 };
const sabji: FoodFacts = { per: 100, kcal: 28, proteinG: 1.3, carbG: 5.5, fatG: 0.2, step: 25 };

describe("food arithmetic", () => {
  it("scales a food by its unit", () => {
    const m = macrosFor(rice, 250);
    expect(m.kcal).toBeCloseTo(325);
    expect(m.carbG).toBeCloseTo(70.5);
    expect(macrosFor(oil, 2).fatG).toBe(9);
  });
  it("never goes negative", () => {
    expect(macrosFor(rice, -50).kcal).toBe(0);
  });
  it("adds a day up", () => {
    const t = addMacros([macrosFor(rice, 200), macrosFor(chicken, 150)]);
    expect(t.kcal).toBeCloseTo(260 + 180);
    expect(t.proteinG).toBeCloseTo(5.4 + 33.75);
  });
  it("snaps to a food's step", () => {
    expect(roundToStep(247, 10)).toBe(250);
    expect(roundToStep(2.3, 0.5)).toBe(2.5);
    expect(roundToStep(3, 0)).toBe(3);
  });
});

describe("rule 5: a logged entry re-prices from its own snapshot", () => {
  it("scales the snapshot, not the food table", () => {
    const snap = { kcal: 300, proteinG: 30, carbG: 10, fatG: 15 };
    const r = rescaleMacros(snap, 150, 200);
    expect(r.kcal).toBeCloseTo(400);
    expect(r.proteinG).toBeCloseTo(40);
  });
  it("gives nothing for a zero starting amount rather than dividing by it", () => {
    expect(rescaleMacros({ kcal: 100, proteinG: 1, carbG: 1, fatG: 1 }, 0, 5).kcal).toBe(0);
  });
});

describe("rule 4: intake is an estimate with a band", () => {
  it("carries ±20% and says where that comes from", () => {
    const f = intakeFigure(1000);
    expect(f.provenance).toBe("estimated");
    expect(f.band).toEqual([1000 * (1 - FOOD_ENTRY_BAND), 1000 * (1 + FOOD_ENTRY_BAND)]);
    expect(f.cite).toContain("12.1");
  });
});

describe("the day's verdict", () => {
  const goal = { kcal: 2000, proteinG: 150, carbG: 200, fatG: 60 };
  const day = (kcal: number, proteinG: number) => ({ kcal, proteinG, carbG: 0, fatG: 0 });
  it("is empty when nothing is logged", () => expect(dayVerdict(day(0, 0), goal)).toBe("empty"));
  it("is on target inside ±10% with the protein in", () => {
    expect(dayVerdict(day(1850, 140), goal)).toBe("on");
    expect(dayVerdict(day(2200, 150), goal)).toBe("on");
  });
  it("says over and under outside ±10%", () => {
    expect(dayVerdict(day(2250, 160), goal)).toBe("over");
    expect(dayVerdict(day(1700, 160), goal)).toBe("under");
  });
  it("flags protein that fell short even when calories landed", () => {
    expect(dayVerdict(day(2000, 120), goal)).toBe("protein-low");
  });
});

describe("the balancer", () => {
  const menu: PlanItem[] = [
    { food: rice, amount: 250, lever: "c" },
    { food: chicken, amount: 150, lever: "p" },
    { food: sabji, amount: 150, lever: "x" },
    { food: oil, amount: 2, lever: "f", canZero: true },
  ];
  const at = (amounts: number[]) => addMacros(menu.map((it, i) => macrosFor(it.food, amounts[i]!)));

  it("lands protein, carbs and fat within 5% when it can", () => {
    // Real portions move in steps (half a teaspoon of oil is 2.25 g of fat), so the target is one they can reach.
    const target = { proteinG: 60, carbG: 110, fatG: 16 };
    const a = balanceAmounts(menu, target);
    expect(macrosOnTarget(at(a), target)).toBe(true);
  });
  it("leaves the fixed items alone", () => {
    const a = balanceAmounts(menu, { proteinG: 80, carbG: 90, fatG: 20 });
    expect(a[2]).toBe(150);
  });
  it("keeps every amount on its food's step and inside its bounds", () => {
    const a = balanceAmounts(menu, { proteinG: 500, carbG: 5, fatG: 1 });
    expect(a[0]! % 10).toBe(0);
    expect(a[1]! % 10).toBe(0);
    // chicken may not pass 3.5× the menu's 150 g; rice may not drop under a third of 250 g
    expect(a[1]).toBeLessThanOrEqual(525);
    expect(a[0]).toBeGreaterThanOrEqual(80);
    expect(a.every((x) => x >= 0)).toBe(true);
  });
  it("is deterministic", () => {
    const t = { proteinG: 70, carbG: 100, fatG: 18 };
    expect(balanceAmounts(menu, t)).toEqual(balanceAmounts(menu, t));
  });
  it("returns the menu untouched when nothing is a lever", () => {
    const fixed = menu.map((m) => ({ ...m, lever: "x" as const }));
    expect(balanceAmounts(fixed, { proteinG: 1, carbG: 1, fatG: 1 })).toEqual([250, 150, 150, 2]);
  });
});
