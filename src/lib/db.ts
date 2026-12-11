import Dexie, { type EntityTable } from "dexie";
import type { DayActivity, ExerciseKind, Gear, Goal, Muscle, Pace, Sex } from "./engine";
import type { Movement } from "./exercises";
import { isSandbox } from "./mode";

/** Every synced row carries updatedAt (epoch ms) and may be soft-deleted. */
interface Synced {
  updatedAt: number;
  deleted?: boolean;
}

/** What the gym has. The engine's Gear adds "bodyweight", which needs no equipment. */
export type Equipment = Exclude<Gear, "bodyweight">;

export interface Profile extends Synced {
  id: "me";
  name: string;
  /** Small JPEG data URL, about 20–40 KB. */
  photo?: string;
  sex: Sex;
  ageYears: number;
  ageAsOf: string;
  heightCm: number;
  goal: Goal;
  /** Only read for lose and gain. Rows written before 0.3.0 have none: read as steady. */
  pace?: Pace;
  /** Where you want to get to, in kg. Optional: the forecast needs it, nothing else does. */
  targetWeightKg?: number;
  dayActivity: DayActivity;
  equipment: Equipment[];
  gymDaysPerWeek: number;
  createdAt: number;
}

/** One weigh-in per local day (CLAUDE.md rule 7). */
export interface BodyLog extends Synced {
  date: string;
  weightKg: number;
}

export interface DailyLog extends Synced {
  date: string;
  steps?: number;
  stepsSource?: "typed" | "health-connect";
}

/** Append-only and effective-dated (CLAUDE.md rule 6). Never update a row: add a new one. */
export interface Target extends Synced {
  id: string;
  effectiveFrom: string;
  kcal: number;
  proteinG: number;
  fatG: number;
  carbG: number;
  source: "formula" | "adaptive" | "manual";
  basisKg: number;
  /** Daily steps the target was computed with (typed average, or the default guess). */
  basisSteps?: number;
  rationale: string;
  citeRefs: string[];
  flags: string[];
  createdAt: number;
}

/**
 * A movement the user added themselves. The bundled library (`exercises.ts`) ships with the
 * app and is not stored, so this table holds only what is not in it.
 */
export interface CustomExercise extends Movement, Synced {
  createdAt: number;
}

/**
 * One trip to the gym (or one run). Day-keyed by `date` (rule 7); `startedAt` is a true
 * instant, so it is epoch ms.
 */
export interface WorkoutSession extends Synced {
  id: string;
  date: string;
  startedAt: number;
  endedAt?: number;
  /** Minutes the resistance part is priced at, fixed when the session is finished. */
  minutes?: number;
  /** The MET it was priced at: moderate or vigorous effort (EVIDENCE §3.1). */
  met?: number;
  /**
   * Body weight when the session happened, and the net kcal worked out from it.
   *
   * Both are snapshots, for the same reason `foodEntries.macrosSnapshot` is (rule 5):
   * next month's weigh-in must not quietly re-price a workout you did in December.
   */
  bodyKg?: number;
  kcal?: number;
  note?: string;
  createdAt: number;
}

/**
 * One set, or one bout of cardio. The exercise's name and muscles are copied in at log
 * time so that renaming or deleting a custom movement cannot rewrite history (rule 5).
 */
export interface SetLog extends Synced {
  id: string;
  sessionId: string;
  /** Copied from the session, so a week's volume is one indexed range query. */
  date: string;
  exerciseId: string;
  exerciseName: string;
  kind: ExerciseKind;
  order: number;
  primary?: Muscle[];
  secondary?: Muscle[];
  compound?: boolean;
  // ---- resistance
  weightKg?: number;
  /** Reps, or seconds when `seconds` is set (a plank is held, not repeated). */
  reps?: number;
  seconds?: boolean;
  /** Reps in reserve (EVIDENCE §7.4). What makes effort comparable between sessions. */
  rir?: number;
  // ---- cardio
  minutes?: number;
  met?: number;
  effortLabel?: string;
  /** Steps this bout already accounts for, kept off the day's count (EVIDENCE §3.5). */
  stepsCovered?: number;
  /** Net kcal, computed at log time from the body weight then (rule 1: never gross). */
  kcal?: number;
  cite?: string;
  createdAt: number;
}

export interface OutboxItem {
  seq?: number;
  tbl: SyncedTable;
  key: string;
}

export interface Meta {
  key: string;
  value: unknown;
}

export const SYNCED_TABLES = [
  "profile",
  "bodyLog",
  "dailyLog",
  "targets",
  "exercises",
  "workoutSessions",
  "setLogs",
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export const KEY_FIELD: Record<SyncedTable, string> = {
  profile: "id",
  bodyLog: "date",
  dailyLog: "date",
  targets: "id",
  exercises: "id",
  workoutSessions: "id",
  setLogs: "id",
};

export type GritDb = Dexie & {
  profile: EntityTable<Profile, "id">;
  bodyLog: EntityTable<BodyLog, "date">;
  dailyLog: EntityTable<DailyLog, "date">;
  targets: EntityTable<Target, "id">;
  exercises: EntityTable<CustomExercise, "id">;
  workoutSessions: EntityTable<WorkoutSession, "id">;
  setLogs: EntityTable<SetLog, "id">;
  outbox: EntityTable<OutboxItem, "seq">;
  meta: EntityTable<Meta, "key">;
};

let instance: GritDb | null = null;

export function getDb(): GritDb {
  if (instance) return instance;
  const db = new Dexie(isSandbox() ? "grit-sandbox" : "grit") as GritDb;
  db.version(1).stores({
    profile: "id",
    bodyLog: "date",
    dailyLog: "date",
    targets: "id, createdAt",
    outbox: "++seq",
    meta: "key",
  });
  // v2 adds Step 2's workout tables. Dexie keeps the v1 declaration so a phone that has
  // been away upgrades through it rather than being handed a schema it has never seen.
  db.version(2).stores({
    profile: "id",
    bodyLog: "date",
    dailyLog: "date",
    targets: "id, createdAt",
    exercises: "id, createdAt",
    workoutSessions: "id, date, startedAt",
    setLogs: "id, sessionId, date, exerciseId",
    outbox: "++seq",
    meta: "key",
  });
  instance = db;
  return db;
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await getDb().meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await getDb().meta.put({ key, value });
}
