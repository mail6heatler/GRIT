import { describe, expect, it } from "vitest";
import { dayLine, dayNumber, firstName, greeting, streakOf } from "./dates";

const at = (h: number) => new Date(2026, 11, 10, h, 30);

describe("the Today greeting", () => {
  it("runs morning, afternoon, evening through the day", () => {
    expect(greeting(at(7))).toBe("Good morning");
    expect(greeting(at(13))).toBe("Good afternoon");
    expect(greeting(at(19))).toBe("Good evening");
  });

  it("does not say good morning in the middle of the night", () => {
    expect(greeting(at(2))).toBe("Good evening");
    expect(greeting(at(4))).toBe("Good evening");
    expect(greeting(at(5))).toBe("Good morning");
  });

  it("changes exactly on the hour boundaries", () => {
    expect(greeting(new Date(2026, 11, 10, 11, 59))).toBe("Good morning");
    expect(greeting(new Date(2026, 11, 10, 12, 0))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 11, 10, 16, 59))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 11, 10, 17, 0))).toBe("Good evening");
  });

  it("covers every hour with one of the three", () => {
    for (let h = 0; h < 24; h++) expect(greeting(at(h))).toMatch(/^Good (morning|afternoon|evening)$/);
  });
});

describe("the name in the greeting", () => {
  it("takes the first name only", () => {
    expect(firstName("Rafi Ahmed")).toBe("Rafi");
    expect(firstName("Rafi")).toBe("Rafi");
  });

  it("copes with spacing and with no name at all", () => {
    expect(firstName("  Rafi   Ahmed ")).toBe("Rafi");
    expect(firstName("")).toBe("");
    expect(firstName(undefined)).toBe("");
    expect(firstName(null)).toBe("");
  });
});

describe("which day of GRIT it is", () => {
  const madeOn = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9, 15).getTime();

  it("calls the day you set it up day 1", () => {
    expect(dayNumber(madeOn(2026, 12, 11), "2026-12-11")).toBe(1);
    expect(dayNumber(madeOn(2026, 12, 11), "2026-12-12")).toBe(2);
    expect(dayNumber(madeOn(2026, 12, 11), "2027-01-10")).toBe(31);
  });

  it("counts calendar days, not 24-hour blocks", () => {
    // Set up late last night, read early this morning: that is day 2, not day 1.
    expect(dayNumber(new Date(2026, 11, 10, 23, 50).getTime(), "2026-12-11")).toBe(2);
  });

  it("never goes below 1, whatever the clock says", () => {
    expect(dayNumber(madeOn(2026, 12, 20), "2026-12-11")).toBe(1);
  });
});

describe("the run of logged days", () => {
  it("counts back from today", () => {
    expect(streakOf(["2026-12-11", "2026-12-10", "2026-12-09"], "2026-12-11")).toBe(3);
  });

  it("does not break a run just because today is not logged yet", () => {
    expect(streakOf(["2026-12-10", "2026-12-09"], "2026-12-11")).toBe(2);
  });

  it("is broken by a missed day", () => {
    expect(streakOf(["2026-12-11", "2026-12-09", "2026-12-08"], "2026-12-11")).toBe(1);
    expect(streakOf(["2026-12-09", "2026-12-08"], "2026-12-11")).toBe(0);
  });

  it("is 0 with nothing logged, and ignores repeats and order", () => {
    expect(streakOf([], "2026-12-11")).toBe(0);
    expect(streakOf(["2026-12-10", "2026-12-11", "2026-12-10"], "2026-12-11")).toBe(2);
  });
});

describe("the line under the greeting", () => {
  it("names the run once there is one", () => {
    expect(dayLine({ day: 9, streak: 4, loggedToday: true })).toBe("Day 9 · 4 days in a row");
  });

  it("says where a single logged day was", () => {
    expect(dayLine({ day: 9, streak: 1, loggedToday: true })).toBe("Day 9 · logged today");
    expect(dayLine({ day: 9, streak: 1, loggedToday: false })).toBe("Day 9 · logged yesterday");
  });

  it("welcomes the first day instead of telling you off", () => {
    expect(dayLine({ day: 1, streak: 0, loggedToday: false })).toBe("Day 1 · your first numbers go in today");
  });

  it("states a quiet day plainly", () => {
    expect(dayLine({ day: 9, streak: 0, loggedToday: false })).toBe("Day 9 · nothing logged yet");
  });
});
