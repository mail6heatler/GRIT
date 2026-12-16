import { describe, expect, it } from "vitest";
import { BACKUP_VERSION, BackupError, countRows, parseBackup, totalRows, type Backup } from "./backup";
import { SYNCED_TABLES } from "./db";

/**
 * `exportAll` and `importAll` talk to IndexedDB, which this suite has no harness for
 * (vitest runs in node and nothing else here touches Dexie). What is tested is the part
 * that decides whether a restore is safe: reading the text back.
 */

const good: Backup = {
  app: "GRIT",
  format: BACKUP_VERSION,
  appVersion: "0.5.1",
  exportedAt: 1_766_000_000_000,
  rows: {
    profile: [{ id: "me", name: "Shourobh", updatedAt: 1 }],
    bodyLog: [
      { date: "2026-12-15", weightKg: 80.2, updatedAt: 1 },
      { date: "2026-12-16", weightKg: 80.0, updatedAt: 1 },
    ],
    dailyLog: [{ date: "2026-12-16", steps: 7046, updatedAt: 1 }],
    targets: [{ id: "t1", effectiveFrom: "2026-12-10", kcal: 2300, updatedAt: 1 }],
    exercises: [],
    workoutSessions: [],
    setLogs: [],
    foodEntries: [{ id: "f1", date: "2026-12-16", macrosSnapshot: { kcal: 520 }, updatedAt: 1 }],
  },
};

const text = (b: unknown) => JSON.stringify(b);

describe("reading a backup", () => {
  it("accepts one it wrote itself", () => {
    const b = parseBackup(text(good));
    expect(b.appVersion).toBe("0.5.1");
    expect(b.rows.bodyLog).toHaveLength(2);
    expect(b.rows.foodEntries[0]).toMatchObject({ id: "f1" });
  });

  it("survives whitespace around the paste", () => {
    expect(parseBackup(`\n\n  ${text(good)}  \n`).rows.dailyLog).toHaveLength(1);
  });

  it("keeps the macros snapshot exactly as written (rule 5)", () => {
    const b = parseBackup(text(good));
    expect(b.rows.foodEntries[0]).toEqual({ id: "f1", date: "2026-12-16", macrosSnapshot: { kcal: 520 }, updatedAt: 1 });
  });

  it("reports every table, including the ones a backup leaves out", () => {
    const thin = { ...good, rows: { bodyLog: good.rows.bodyLog } };
    const b = parseBackup(text(thin));
    for (const t of SYNCED_TABLES) expect(Array.isArray(b.rows[t])).toBe(true);
    expect(b.rows.bodyLog).toHaveLength(2);
    expect(b.rows.setLogs).toHaveLength(0);
  });
});

describe("refusing a bad backup", () => {
  const bad = (input: string, why: RegExp) => {
    expect(() => parseBackup(input)).toThrow(BackupError);
    expect(() => parseBackup(input)).toThrow(why);
  };

  it("refuses nothing at all", () => bad("   ", /Nothing was pasted/));
  it("refuses text that is not JSON", () => bad("my weight is 80kg", /not a backup/));
  it("refuses a half-copied paste", () => bad(text(good).slice(0, 40), /from \{ to \}/));
  it("refuses a bare array", () => bad("[1,2,3]", /not a backup/));
  it("refuses another app's backup", () => bad(text({ ...good, app: "Apex" }), /not from GRIT/));
  it("refuses a backup with no rows", () => bad(text({ app: "GRIT", format: 1 }), /no data in it/));
  it("refuses a damaged table", () =>
    bad(text({ ...good, rows: { ...good.rows, bodyLog: { date: "2026-12-16" } } }), /bodyLog part .* is damaged/));

  it("refuses a format from the future rather than guessing", () => {
    bad(text({ ...good, format: BACKUP_VERSION + 1 }), /newer version of GRIT/);
  });

  it("accepts an older format, because the shape only ever grows", () => {
    expect(() => parseBackup(text({ ...good, format: 1 }))).not.toThrow();
  });
});

describe("counting what is in there", () => {
  it("counts each table and the lot", () => {
    const counts = countRows(good);
    expect(counts.bodyLog).toBe(2);
    expect(counts.setLogs).toBe(0);
    expect(totalRows(counts)).toBe(6);
  });

  it("counts an empty backup as nothing, not as broken", () => {
    const empty = parseBackup(text({ app: "GRIT", format: 1, rows: {} }));
    expect(totalRows(countRows(empty))).toBe(0);
  });
});
