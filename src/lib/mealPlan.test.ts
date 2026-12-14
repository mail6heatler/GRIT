import { describe, expect, it } from "vitest";
import { computeTargets, macrosOnTarget } from "./engine";
import { findFood } from "./foods";
import { planFor, WEEK_MENU } from "./mealPlan";
import { SLOTS } from "./meals";

describe("the week's menu", () => {
  it("has seven days of five meals, every food in the table", () => {
    expect(WEEK_MENU).toHaveLength(7);
    for (const day of WEEK_MENU) {
      for (const slot of SLOTS) {
        const meal = day.meals[slot];
        expect(meal.items.length, `${day.title} ${slot}`).toBeGreaterThan(0);
        for (const [id] of meal.items) expect(findFood(id), id).toBeDefined();
      }
    }
  });
  it("uses no fish", () => {
    const ids = WEEK_MENU.flatMap((d) => SLOTS.flatMap((s) => d.meals[s].items.map(([id]) => id)));
    expect(ids.some((id) => /fish|mach|ilish|rui/.test(id))).toBe(false);
  });
});

describe("the plan fitted to GRIT's targets", () => {
  // The meal-plan page's own numbers, and a GRIT user losing weight (Rafi, engine tests).
  const page = { proteinG: 152.78, carbG: 288.58, fatG: 50.93 };
  const rafi = computeTargets({ sex: "male", kg: 78, cm: 170.2, age: 24, goal: "lose", dayActivity: "sitting", gymDaysPerWeek: 3 });
  const grit = { proteinG: rafi.proteinG.value, carbG: rafi.carbG.value, fatG: rafi.fatG.value };

  for (const [name, target] of [
    ["the page's numbers", page],
    ["a GRIT cut", grit],
  ] as const) {
    it(`lands every day within ±5% for ${name}`, () => {
      for (let d = 0; d < 7; d++) {
        const p = planFor(d, target);
        expect(macrosOnTarget(p.total, target), `${p.title}: ${JSON.stringify(p.total)}`).toBe(true);
      }
    });
  }

  it("keeps the menu as written when there are no targets yet", () => {
    const p = planFor(0, null);
    expect(p.meals.b.items.find((i) => i.food.id === "rice")!.amount).toBe(250);
  });
  it("gives the same plan for the same day and targets", () => {
    expect(planFor(3, grit)).toBe(planFor(3, grit));
  });
  it("totals each meal and the day", () => {
    const p = planFor(2, grit);
    const sum = SLOTS.reduce((s, x) => s + p.meals[x].macros.kcal, 0);
    expect(p.total.kcal).toBeCloseTo(sum);
  });
});
