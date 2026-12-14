import { describe, expect, it } from "vitest";
import {
  bdWeekday,
  clockLabel,
  defaultMealTimes,
  defaultTrainingDays,
  eatingWindow,
  foodDay,
  hoursLabel,
  mealToOffer,
  scheduleDay,
  weekDates,
  weekStart,
  type Slot,
} from "./meals";

const times = defaultMealTimes(6);

describe("the Bangladesh week", () => {
  it("starts on Saturday", () => {
    expect(bdWeekday("2026-12-12")).toBe(0); // a Saturday
    expect(bdWeekday("2026-12-18")).toBe(6); // a Friday
    expect(weekStart("2026-12-16")).toBe("2026-12-12");
    expect(weekStart("2026-12-12")).toBe("2026-12-12");
  });
  it("lists seven dates, Saturday first", () => {
    const w = weekDates("2026-12-14");
    expect(w).toHaveLength(7);
    expect(w[0]).toBe("2026-12-12");
    expect(w[6]).toBe("2026-12-18");
  });
  it("spreads training days and leaves Friday last", () => {
    expect(defaultTrainingDays(3)).toEqual([0, 2, 4]);
    expect(defaultTrainingDays(6)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(defaultTrainingDays(0)).toEqual([]);
    expect(defaultTrainingDays(9)).toHaveLength(7);
  });
});

describe("clock", () => {
  it("reads like a phone", () => {
    expect(clockLabel(780)).toBe("1:00 PM");
    expect(clockLabel(1440)).toBe("12:00 AM");
    expect(clockLabel(1395)).toBe("11:15 PM");
    expect(hoursLabel(780)).toBe("13 h");
    expect(hoursLabel(90)).toBe("1 h 30 min");
  });
  it("knows a window that ends at midnight", () => {
    const w = eatingWindow(times);
    expect(w).toEqual({ from: 780, until: 1440, fastMinutes: 780 });
  });
});

describe("meal times (the meal-plan page's layout)", () => {
  it("puts pre- and post-workout around a 6 PM session", () => {
    const s = scheduleDay(times, true);
    const at = Object.fromEntries(s.meals.map((m) => [m.slot, m.minute]));
    expect(at).toEqual({ b: 780, pre: 990, post: 1170, d: 1290, n: 1395 });
    expect(s.meals.find((m) => m.slot === "pre")!.label).toBe("Pre-workout");
    expect(s.gymAt).toBe(1080);
    expect(s.note).toBe("");
  });
  it("spreads a rest day evenly and calls the snacks snacks", () => {
    const s = scheduleDay(times, false);
    expect(s.meals.map((m) => m.minute)).toEqual([780, 930, 1095, 1245, 1395]);
    expect(s.meals[1]!.label).toBe("Afternoon snack");
    expect(s.gymAt).toBeNull();
  });
  it("lets the shake break the fast when training is before the window", () => {
    const s = scheduleDay({ ...times, gymAt: "10:00" }, true);
    expect(s.meals[0]!.slot).toBe("post");
    expect(s.meals[0]!.label).toBe("Post-workout break-fast");
    expect(s.note).toContain("fasting");
  });
  it("says so when training runs into the last bite", () => {
    const s = scheduleDay({ ...times, gymAt: "22:30" }, true);
    expect(s.note).toContain("close to the last bite");
  });
  it("keeps the meals in time order", () => {
    for (const gymAt of ["14:00", "15:00", "18:00", "20:00", "09:00"]) {
      const m = scheduleDay({ ...times, gymAt }, true).meals.map((x) => x.minute);
      expect([...m].sort((a, b) => a - b), gymAt).toEqual(m);
    }
  });
});

describe("which day food belongs to (rule 7)", () => {
  it("is today for a window that ends at midnight", () => {
    expect(foodDay("2026-12-15", 30, times)).toBe("2026-12-15");
  });
  it("keeps a meal after midnight on the day its window started", () => {
    const late = { ...times, eatUntil: "02:00" };
    expect(foodDay("2026-12-15", 60, late)).toBe("2026-12-14");
    expect(foodDay("2026-12-15", 180, late)).toBe("2026-12-15");
  });
});

describe("the meal Today offers", () => {
  const s = scheduleDay(times, true);
  const none = new Set<Slot>();
  it("offers break-fast while still fasting", () => {
    expect(mealToOffer(s, 600, none)!.slot).toBe("b");
  });
  it("offers the latest meal whose time has come", () => {
    expect(mealToOffer(s, 1000, none)!.slot).toBe("pre");
  });
  it("skips what is logged, and is done when all is", () => {
    expect(mealToOffer(s, 1000, new Set<Slot>(["pre", "b"]))!.slot).toBe("post");
    expect(mealToOffer(s, 1000, new Set<Slot>(["b", "pre", "post", "d", "n"]))).toBeNull();
  });
});
