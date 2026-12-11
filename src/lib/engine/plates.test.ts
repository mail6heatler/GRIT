import { describe, expect, it } from "vitest";
import { DEFAULT_BAR_KG, GYM_PLATES_KG, loadPlates, platesLabel, smallestJumpKg } from "./index";

describe("plate maths", () => {
  it("loads a round number the way a gym does", () => {
    const l = loadPlates(100, 20);
    expect(l.perSide).toEqual([25, 15]);
    expect(l.total.value).toBe(100);
    expect(l.shortByKg).toBe(0);
  });
  it("uses the fewest plates it can", () => {
    expect(loadPlates(60, 20).perSide).toEqual([20]);
    expect(loadPlates(70, 20).perSide).toEqual([25]);
  });
  it("reaches the small jumps", () => {
    // per side 13.75 = 10 + 2.5 + 1.25
    expect(loadPlates(47.5, 20).perSide).toEqual([10, 2.5, 1.25]);
    expect(loadPlates(47.5, 20).total.value).toBe(47.5);
  });
  it("lands under an impossible weight, never over it", () => {
    const l = loadPlates(23, 20);
    expect(l.perSide).toEqual([1.25]);
    expect(l.total.value).toBe(22.5);
    expect(l.shortByKg).toBe(0.5);
  });
  it("handles the bar on its own", () => {
    const l = loadPlates(20, 20);
    expect(l.perSide).toEqual([]);
    expect(l.total.value).toBe(20);
    expect(l.tooLight).toBe(false);
  });
  it("says so when the bar alone is heavier than the target", () => {
    const l = loadPlates(15, 20);
    expect(l.tooLight).toBe(true);
    expect(l.total.value).toBe(20);
  });
  it("works off the bar too", () => {
    expect(loadPlates(40, 0).perSide).toEqual([20]);
  });
  it("is exact for every 2.5 kg step a gym offers", () => {
    for (let w = 22.5; w <= 200; w += 2.5) {
      expect(loadPlates(w, 20).shortByKg).toBe(0);
    }
  });
  it("reads as a plate list", () => {
    expect(platesLabel([25, 15])).toBe("25 + 15");
    expect(platesLabel([])).toBe("bar only");
  });
  it("knows the smallest jump available", () => {
    // the smallest plate goes on both ends
    expect(smallestJumpKg({ barbell: true })).toBe(Math.min(...GYM_PLATES_KG) * 2);
    expect(smallestJumpKg({ barbell: true })).toBe(2.5);
    expect(smallestJumpKg({ barbell: false })).toBe(2);
  });
  it("defaults to the 20 kg bar", () => {
    expect(DEFAULT_BAR_KG).toBe(20);
    expect(loadPlates(100).total.value).toBe(100);
  });
});
