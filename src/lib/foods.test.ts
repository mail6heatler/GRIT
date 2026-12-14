import { describe, expect, it } from "vitest";
import { amountLabel, findFood, FOODS, searchFoods, shortName } from "./foods";

describe("the bundled food table", () => {
  it("has 42 foods with unique ids", () => {
    expect(FOODS).toHaveLength(42);
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
  });
  it("gives every food a Bangla name, a source and sane numbers", () => {
    for (const f of FOODS) {
      expect(f.bn.length, f.id).toBeGreaterThan(0);
      expect(["usda", "label", "estimate"], f.id).toContain(f.source);
      expect(f.per, f.id).toBeGreaterThan(0);
      expect(f.step, f.id).toBeGreaterThan(0);
      expect(f.usual, f.id).toBeGreaterThan(0);
      for (const v of [f.kcal, f.proteinG, f.carbG, f.fatG]) expect(v, f.id).toBeGreaterThanOrEqual(0);
    }
  });
  it("has energy that agrees with its macros (Atwater 4/4/9, within 15%)", () => {
    // Vegetables are left out: their carbs are mostly fibre, which 4 kcal/g overstates.
    // A typo in one column shows up here: 22.5 g protein typed as 225 would be miles off.
    for (const f of FOODS) {
      if (f.kcal < 10 || f.group === "veg") continue;
      const atwater = 4 * f.proteinG + 4 * f.carbG + 9 * f.fatG;
      expect(Math.abs(atwater - f.kcal) / f.kcal, f.id).toBeLessThan(0.15);
    }
  });
  it("finds by id", () => {
    expect(findFood("rice")?.bn).toBe("সাদা ভাত");
    expect(findFood("nope")).toBeUndefined();
  });
});

describe("food search", () => {
  it("finds by English, Bangla and how it is said", () => {
    expect(searchFoods("rice").map((f) => f.id)).toContain("rice");
    expect(searchFoods("ভাত").map((f) => f.id)).toContain("rice");
    expect(searchFoods("bhaat").map((f) => f.id)).toContain("rice");
    expect(searchFoods("deem").map((f) => f.id)).toEqual(expect.arrayContaining(["egg", "egg_white"]));
    expect(searchFoods("kola").map((f) => f.id)).toContain("banana");
  });
  it("needs every word", () => {
    expect(searchFoods("chicken breast").map((f) => f.id)).toEqual(["chk_breast"]);
  });
  it("returns everything for an empty search", () => {
    expect(searchFoods("  ")).toHaveLength(FOODS.length);
  });
});

describe("labels", () => {
  it("says amounts the way a person would", () => {
    expect(amountLabel(250, "g")).toBe("250 g");
    expect(amountLabel(1.5, "tsp")).toBe("1.5 tsp");
    expect(amountLabel(2.04, "pc")).toBe("2 pc");
  });
  it("shortens a name for a list", () => {
    expect(shortName("White rice (cooked)")).toBe("White rice");
    expect(shortName("Chicken breast, skinless (raw)")).toBe("Chicken breast");
  });
});
