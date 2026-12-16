import { getDb, KEY_FIELD, SYNCED_TABLES, type SyncedTable } from "./db";

/**
 * Copy everything out, and put it back.
 *
 * This exists because the phone is the working copy (ARCHITECTURE §3) and a phone can be
 * lost, wiped, or handed a different app. Uninstalling erases IndexedDB and no update can
 * bring it back, so there has to be one button that hands you every row as text.
 *
 * The shape is a faithful dump of the eight synced tables — no interpretation, no
 * recomputation. Rule 5 applies here too: `foodEntries.macrosSnapshot` travels as it was
 * written, never recomputed from today's food table.
 */

/** Bumped only if the shape changes in a way an older reader would misread. */
export const BACKUP_VERSION = 1;

export interface Backup {
  app: "GRIT";
  /** The backup shape, not the app version. */
  format: number;
  /** The app version that wrote it, for a human reading the file. */
  appVersion: string;
  exportedAt: number;
  rows: Record<SyncedTable, unknown[]>;
}

export type RowCounts = Record<SyncedTable, number>;

function emptyCounts(): RowCounts {
  return Object.fromEntries(SYNCED_TABLES.map((t) => [t, 0])) as RowCounts;
}

/** Every table present and empty, so a caller never meets an undefined table. */
function emptyRows(): Record<SyncedTable, unknown[]> {
  const rows = {} as Record<SyncedTable, unknown[]>;
  for (const t of SYNCED_TABLES) rows[t] = [];
  return rows;
}

export function countRows(b: Backup): RowCounts {
  const counts = emptyCounts();
  for (const t of SYNCED_TABLES) counts[t] = b.rows[t]?.length ?? 0;
  return counts;
}

export function totalRows(counts: RowCounts): number {
  return SYNCED_TABLES.reduce((n, t) => n + counts[t], 0);
}

/** Every row of every synced table, deleted ones included: a backup is not a tidy-up. */
export async function exportAll(appVersion: string, now = Date.now()): Promise<Backup> {
  const db = getDb();
  const rows = emptyRows();
  for (const t of SYNCED_TABLES) rows[t] = await db.table(t).toArray();
  return { app: "GRIT", format: BACKUP_VERSION, appVersion, exportedAt: now, rows };
}

export class BackupError extends Error {}

/**
 * Read text that claims to be a backup. Throws with a sentence the user can act on,
 * because this runs behind a button on a phone and "SyntaxError" helps nobody.
 */
export function parseBackup(text: string): Backup {
  const trimmed = text.trim();
  if (!trimmed) throw new BackupError("Nothing was pasted.");
  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch {
    throw new BackupError("That is not a backup. Paste the whole text, from { to }.");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new BackupError("That is not a backup.");
  }
  const obj = data as Partial<Backup>;
  if (obj.app !== "GRIT") throw new BackupError("That backup is not from GRIT.");
  if (typeof obj.format !== "number" || obj.format > BACKUP_VERSION) {
    throw new BackupError("That backup was written by a newer version of GRIT. Update the app first.");
  }
  if (!obj.rows || typeof obj.rows !== "object") throw new BackupError("That backup has no data in it.");
  const rows = emptyRows();
  for (const t of SYNCED_TABLES) {
    const got = (obj.rows as Record<string, unknown>)[t];
    // A table the backup does not mention is empty, not an error: older backups predate it.
    if (got === undefined || got === null) continue;
    if (!Array.isArray(got)) throw new BackupError(`The ${t} part of that backup is damaged.`);
    rows[t] = got;
  }
  return {
    app: "GRIT",
    format: obj.format,
    appVersion: typeof obj.appVersion === "string" ? obj.appVersion : "unknown",
    exportedAt: typeof obj.exportedAt === "number" ? obj.exportedAt : 0,
    rows,
  };
}

/** A row is usable if it has the key its table is indexed by. */
function keyed(tbl: SyncedTable, row: unknown): row is Record<string, unknown> {
  if (!row || typeof row !== "object" || Array.isArray(row)) return false;
  const v = (row as Record<string, unknown>)[KEY_FIELD[tbl]];
  return typeof v === "string" || typeof v === "number";
}

/**
 * Put a backup back. Restored rows are stamped `updatedAt: now` and queued in the outbox,
 * so the restore wins the last-write-wins comparison (ARCHITECTURE §3) and reaches the
 * cloud copy — a restore you have to redo on every device is not a restore. Everything
 * else about a row, `createdAt` included, travels untouched.
 *
 * `replace` empties each table first. Without it a restore merges, which is what you want
 * after losing one day and not what you want after a bad migration.
 */
export async function importAll(b: Backup, opts: { replace?: boolean } = {}, now = Date.now()): Promise<RowCounts> {
  const db = getDb();
  const counts = emptyCounts();
  const tables = [...SYNCED_TABLES.map((t) => db.table(t)), db.outbox];
  await db.transaction("rw", tables, async () => {
    for (const tbl of SYNCED_TABLES) {
      const incoming = (b.rows[tbl] ?? []).filter((r) => keyed(tbl, r));
      if (opts.replace) await db.table(tbl).clear();
      for (const row of incoming) {
        const stamped: Record<string, unknown> = { ...row, updatedAt: now };
        await db.table(tbl).put(stamped);
        await db.outbox.add({ tbl, key: String(stamped[KEY_FIELD[tbl]]) });
        counts[tbl] += 1;
      }
    }
  });
  return counts;
}

/**
 * Hand the text to the clipboard. Returns false when the browser refuses (an insecure
 * origin, or a WebView with no permission), so the caller can show the text instead —
 * a backup you cannot reach is worse than an ugly one.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the textarea */
  }
  return false;
}
