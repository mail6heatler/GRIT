import { describe, expect, it } from "vitest";
import { minutesLabel, mmss } from "./dates";
import { liftingMinutes } from "./repo";
import type { SetLog, WorkoutSession } from "./db";

const session = (startedAt: number, endedAt?: number): WorkoutSession => ({
  id: "s1",
  date: "2026-12-12",
  startedAt,
  endedAt,
  createdAt: startedAt,
  updatedAt: 0,
});

const cardio = (minutes: number): SetLog => ({
  id: `c${minutes}`,
  sessionId: "s1",
  date: "2026-12-12",
  exerciseId: "run",
  exerciseName: "Running",
  kind: "cardio",
  order: 0,
  minutes,
  createdAt: 0,
  updatedAt: 0,
});

const lift: SetLog = {
  id: "l1",
  sessionId: "s1",
  date: "2026-12-12",
  exerciseId: "bench-press",
  exerciseName: "Barbell bench press",
  kind: "resistance",
  order: 1,
  weightKg: 50,
  reps: 8,
  rir: 2,
  createdAt: 0,
  updatedAt: 0,
};

describe("durations read as a person would say them", () => {
  it("counts a rest down in minutes and seconds", () => {
    expect(mmss(90)).toBe("1:30");
    expect(mmss(5)).toBe("0:05");
    expect(mmss(0)).toBe("0:00");
    expect(mmss(-10)).toBe("0:00");
    expect(mmss(725)).toBe("12:05");
  });
  it("switches to hours once minutes stop being readable", () => {
    expect(minutesLabel(45)).toBe("45 min");
    expect(minutesLabel(60)).toBe("1 h");
    expect(minutesLabel(80)).toBe("1 h 20 min");
    expect(minutesLabel(0)).toBe("0 min");
  });
});

describe("a session is never charged twice for the same work (EVIDENCE §3.1)", () => {
  const start = Date.parse("2026-12-12T18:00:00Z");
  const hour = 60 * 60_000;

  it("prices lifting by how long the session ran", () => {
    expect(liftingMinutes(session(start, start + hour), [lift])).toBe(60);
  });

  it("takes cardio logged inside the session back off the clock", () => {
    // A 20-minute run inside an hour's session leaves 40 minutes of lifting: the run is
    // already paid for by its own entry.
    expect(liftingMinutes(session(start, start + hour), [lift, cardio(20)])).toBe(40);
  });

  it("never goes negative when the session was nothing but cardio", () => {
    expect(liftingMinutes(session(start, start + 10 * 60_000), [cardio(30)])).toBe(0);
  });

  it("measures an unfinished session up to now", () => {
    expect(liftingMinutes(session(start), [lift], start + 30 * 60_000)).toBe(30);
  });
});
