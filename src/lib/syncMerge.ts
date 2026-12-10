/** Pure helpers for the outbox sync. Last write wins, per row, by updatedAt. */

export interface Stamped {
  updatedAt: number;
}

export function shouldApply(local: Stamped | undefined, incoming: Stamped): boolean {
  return !local || incoming.updatedAt > local.updatedAt;
}

/** Keep one entry per table+key, remembering the highest outbox seq seen for it. */
export function dedupeOutbox<T extends { seq?: number; tbl: string; key: string }>(
  items: T[],
): { tbl: string; key: string; maxSeq: number }[] {
  const byKey = new Map<string, { tbl: string; key: string; maxSeq: number }>();
  for (const it of items) {
    const id = `${it.tbl}\u0000${it.key}`;
    const prev = byKey.get(id);
    const seq = it.seq ?? 0;
    if (!prev || seq > prev.maxSeq) byKey.set(id, { tbl: it.tbl, key: it.key, maxSeq: seq });
  }
  return [...byKey.values()];
}
