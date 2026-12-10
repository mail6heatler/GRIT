import Dexie, { type EntityTable } from "dexie";
import type { DayActivity, Goal, Pace, Sex } from "./engine";
import { isSandbox } from "./mode";

/** Every synced row carries updatedAt (epoch ms) and may be soft-deleted. */
interface Synced {
  updatedAt: number;
  deleted?: boolean;
}

export type Equipment = "dumbbells" | "barbell" | "machines" | "cables" | "bench";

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

export interface OutboxItem {
  seq?: number;
  tbl: SyncedTable;
  key: string;
}

export interface Meta {
  key: string;
  value: unknown;
}

export const SYNCED_TABLES = ["profile", "bodyLog", "dailyLog", "targets"] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export const KEY_FIELD: Record<SyncedTable, string> = {
  profile: "id",
  bodyLog: "date",
  dailyLog: "date",
  targets: "id",
};

export type GritDb = Dexie & {
  profile: EntityTable<Profile, "id">;
  bodyLog: EntityTable<BodyLog, "date">;
  dailyLog: EntityTable<DailyLog, "date">;
  targets: EntityTable<Target, "id">;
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
  instance = db;
  return db;
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await getDb().meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await getDb().meta.put({ key, value });
}
