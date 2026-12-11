import { describe, expect, it } from "vitest";
import { hapticsFrom } from "./haptics";

describe("the buzz-on-tap setting", () => {
  it("is on unless it was switched off", () => {
    expect(hapticsFrom(null)).toBe(true);
    expect(hapticsFrom(undefined)).toBe(true);
    expect(hapticsFrom("1")).toBe(true);
  });

  it("is off only for the stored off value", () => {
    expect(hapticsFrom("0")).toBe(false);
  });
});
