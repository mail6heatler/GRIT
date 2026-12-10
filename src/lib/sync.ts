import { api } from "./api";
import { getDb, getMeta, SYNCED_TABLES, type SyncedTable } from "./db";
import { isSandbox } from "./mode";
import { isOffline, useUi, type SyncStatus } from "./store";
import { dedupeOutbox, shouldApply } from "./syncMerge";

/** Wire format shared with /api/sync. */
export interface SyncChange {
  tbl: SyncedTable;
  key: string;
  data: Record<string, unknown>;
  updatedAt: number;
  deleted: boolean;
}

interface SyncResponse {
  rows: SyncChange[];
  cursor: number;
  more: boolean;
  login: string;
}

class SyncStop extends Error {
  constructor(public status: SyncStatus) {
    super(status);
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let again = false;

/** Debounced: many quick writes become one sync. */
export function requestSync(delayMs = 1500): void {
  if (typeof window === "undefined") return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delayMs);
}

export async function syncNow(): Promise<void> {
  const ui = useUi.getState();
  if (isSandbox()) return ui.setSync({ status: "sandbox" });
  if (isOffline()) return ui.setSync({ status: "offline" });
  if (running) {
    again = true;
    return;
  }
  running = true;
  ui.setSync({ status: "syncing" });
  try {
    for (let round = 0; round < 20; round++) {
      if (!(await syncRound())) break;
    }
    ui.setSync({ status: "ok", at: Date.now() });
  } catch (e) {
    ui.setSync({ status: e instanceof SyncStop ? e.status : "error" });
  } finally {
    running = false;
    if (again) {
      again = false;
      requestSync(500);
    }
  }
}

const BATCH = 300;

async function syncRound(): Promise<boolean> {
  const db = getDb();
  const raw = await db.outbox.orderBy("seq").limit(BATCH).toArray();
  const pending = dedupeOutbox(raw);
  const maxSeq = raw.reduce((m, r) => Math.max(m, r.seq ?? 0), 0);
  const changes: SyncChange[] = [];
  for (const p of pending) {
    const row = (await db.table(p.tbl).get(p.key)) as Record<string, unknown> | undefined;
    if (!row) continue;
    changes.push({
      tbl: p.tbl as SyncedTable,
      key: p.key,
      data: row,
      updatedAt: Number(row.updatedAt) || 0,
      deleted: row.deleted === true,
    });
  }
  const cursor = (await getMeta<number>("cursor")) ?? 0;
  const res = await api("/api/sync", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ cursor, changes }),
  });
  if (res.status === 401) throw new SyncStop("signed-out");
  if (res.status === 503) throw new SyncStop("not-set-up");
  if (!res.ok) throw new Error(`sync ${res.status}`);
  const body = (await res.json()) as SyncResponse;
  useUi.getState().setSync({ login: body.login });

  const tables = SYNCED_TABLES.map((t) => db.table(t));
  await db.transaction("rw", [...tables, db.outbox, db.meta], async () => {
    if (maxSeq > 0) await db.outbox.where("seq").belowOrEqual(maxSeq).delete();
    for (const r of body.rows) {
      if (!(SYNCED_TABLES as readonly string[]).includes(r.tbl)) continue;
      const local = (await db.table(r.tbl).get(r.key)) as { updatedAt: number } | undefined;
      if (shouldApply(local, r)) {
        const { deleted: _ignored, ...data } = r.data;
        void _ignored;
        await db.table(r.tbl).put({ ...data, updatedAt: r.updatedAt, ...(r.deleted ? { deleted: true } : {}) });
      }
    }
    await db.meta.put({ key: "cursor", value: body.cursor });
  });
  return body.more || raw.length === BATCH;
}
