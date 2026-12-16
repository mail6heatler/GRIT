import { describe, expect, it } from "vitest";
import { convertGritBackup, newestTarget, parseGritBackup } from "../../phone/grit-import.js";
import { BACKUP_VERSION } from "./backup";

/**
 * The one-way door: after the swap, this conversion is the only route the old app's data
 * has into the new one. A wrong mapping is silent, so the mapping is pinned here.
 */

const backup = {
  app: "GRIT",
  format: BACKUP_VERSION,
  appVersion: "0.5.1",
  exportedAt: 1_766_000_000_000,
  rows: {
    profile: [
      {
        id: "me",
        name: "Shourobh",
        sex: "male",
        heightCm: 173.4,
        ageYears: 22,
        meals: { eatFrom: "13:00", eatUntil: "00:00", gymAt: "21:00", trainingDays: [0, 1, 3, 5] },
      },
    ],
    bodyLog: [
      { date: "2026-12-15", weightKg: 80.26, updatedAt: 1 },
      { date: "2026-12-16", weightKg: 80.0, updatedAt: 1 },
    ],
    dailyLog: [{ date: "2026-12-16", steps: 7046 }],
    targets: [
      { id: "t1", effectiveFrom: "2026-12-10", kcal: 2200, proteinG: 170, carbG: 210, fatG: 60 },
      { id: "t2", effectiveFrom: "2026-12-14", kcal: 2300, proteinG: 176, carbG: 220, fatG: 64 },
    ],
    exercises: [],
    workoutSessions: [{ id: "s1", date: "2026-12-12" }],
    setLogs: [{ id: "l1", sessionId: "s1" }],
    foodEntries: [
      { id: "f2", date: "2026-12-16", name: "Dal", amount: 1, unit: "bowl", order: 2, macrosSnapshot: { kcal: 180, proteinG: 9, carbG: 26, fatG: 4 } },
      { id: "f1", date: "2026-12-16", name: "Bhaat", amount: 250, unit: "g", order: 1, macrosSnapshot: { kcal: 325, proteinG: 6, carbG: 71, fatG: 1 } },
    ],
  },
};

const text = JSON.stringify(backup);

describe("reading a GRIT backup", () => {
  it("accepts one GRIT wrote", () => {
    expect(parseGritBackup(text).appVersion).toBe("0.5.1");
  });
  it("refuses nothing, rubbish, and another app's backup", () => {
    expect(() => parseGritBackup("")).toThrow(/Nothing was pasted/);
    expect(() => parseGritBackup("hello")).toThrow(/not a backup/);
    expect(() => parseGritBackup(JSON.stringify({ app: "Apex", rows: {} }))).toThrow(/not from GRIT/);
    expect(() => parseGritBackup(JSON.stringify({ app: "GRIT" }))).toThrow(/no data in it/);
  });
});

describe("the newest target wins, because targets are append-only", () => {
  it("picks the latest effective date, not the first row", () => {
    expect(newestTarget(backup.rows)?.id).toBe("t2");
  });
  it("copes with no targets at all", () => {
    expect(newestTarget({ targets: [] })).toBeNull();
    expect(newestTarget({})).toBeNull();
  });
});

describe("converting it", () => {
  const got = convertGritBackup(backup);

  it("brings the profile across", () => {
    expect(got.prof).toEqual({ name: "Shourobh", sex: "m", height: 173, age: 22 });
  });

  it("takes the targets from the newest row", () => {
    expect(got.st).toMatchObject({ K: 2300, P: 176, C: 220, F: 64 });
  });

  it("brings the eating window and gym time across", () => {
    expect(got.st).toMatchObject({ ws: "13:00", we: "00:00", wt: "21:00" });
  });

  it("turns training days into the week array, Saturday first", () => {
    expect(got.st.gym).toEqual([true, true, false, true, false, true, false]);
  });

  it("files each weigh-in on its own day", () => {
    expect(got.days["2026-12-15"].weight).toBe(80.3);
    expect(got.days["2026-12-16"].weight).toBe(80);
    expect(got.counts.weights).toBe(2);
  });

  it("carries food in with the macros exactly as they were snapshotted (rule 5)", () => {
    const extras = got.days["2026-12-16"].extras;
    expect(extras).toHaveLength(2);
    expect(extras[0].q).toEqual({ n: "Bhaat, 250 g", k: 325, p: 6, c: 71, f: 1 });
    expect(extras[1].q).toEqual({ n: "Dal, 1 bowl", k: 180, p: 9, c: 26, f: 4 });
  });

  it("puts food in order, not in the order the backup happened to list it", () => {
    expect(got.days["2026-12-16"].extras.map((x) => x.q.n.split(",")[0])).toEqual(["Bhaat", "Dal"]);
  });

  it("sets amount 1, because the portion is already in the snapshot", () => {
    for (const x of got.days["2026-12-16"].extras) expect(x.a).toBe(1);
  });

  it("marks everything it brought in as eaten", () => {
    for (const x of got.days["2026-12-16"].extras) expect(x.e).toBe(true);
  });

  it("says how many workouts it could not bring, rather than dropping them quietly", () => {
    expect(got.counts.skippedWorkouts).toBe(1);
  });

  it("counts the days it touched", () => {
    expect(got.counts.days).toBe(2);
    expect(got.counts.foods).toBe(2);
  });
});

describe("converting an awkward backup", () => {
  it("skips soft-deleted rows", () => {
    const got = convertGritBackup({
      rows: {
        bodyLog: [{ date: "2026-12-16", weightKg: 80, deleted: true }],
        foodEntries: [{ id: "f", date: "2026-12-16", name: "X", macrosSnapshot: { kcal: 1 }, deleted: true }],
      },
    });
    expect(got.counts.weights).toBe(0);
    expect(got.counts.foods).toBe(0);
  });

  it("skips rows with a date that is not a day (rule 7)", () => {
    const got = convertGritBackup({ rows: { bodyLog: [{ date: 1766000000000, weightKg: 80 }, { date: "", weightKg: 81 }] } });
    expect(got.counts.weights).toBe(0);
  });

  it("skips a weigh-in with no weight rather than writing zero", () => {
    const got = convertGritBackup({ rows: { bodyLog: [{ date: "2026-12-16", weightKg: 0 }] } });
    expect(got.days["2026-12-16"]).toBeUndefined();
  });

  it("reads a missing macro as zero instead of NaN", () => {
    const got = convertGritBackup({ rows: { foodEntries: [{ id: "f", date: "2026-12-16", name: "Cha", macrosSnapshot: {} }] } });
    expect(got.days["2026-12-16"].extras[0].q).toEqual({ n: "Cha", k: 0, p: 0, c: 0, f: 0 });
  });

  it("comes back empty for an empty backup rather than throwing", () => {
    const got = convertGritBackup({ rows: {} });
    expect(got.counts).toEqual({ weights: 0, foods: 0, days: 0, skippedWorkouts: 0 });
    expect(got.prof).toEqual({});
  });
});
