import { NextResponse } from "next/server";
import { ensureSchema, getSql } from "@/server/db";
import { getSession } from "@/server/session";

export const dynamic = "force-dynamic";

const TABLES = new Set(["profile", "bodyLog", "dailyLog", "targets", "exercises", "workoutSessions", "setLogs", "foodEntries"]);
const MAX_CHANGES = 500;
const MAX_ROW_BYTES = 200_000;
const PAGE = 500;

interface Change {
  tbl: string;
  key: string;
  data: unknown;
  updatedAt: number;
  deleted: boolean;
}

function valid(c: unknown): c is Change {
  if (!c || typeof c !== "object") return false;
  const x = c as Record<string, unknown>;
  return (
    typeof x.tbl === "string" &&
    TABLES.has(x.tbl) &&
    typeof x.key === "string" &&
    x.key.length > 0 &&
    x.key.length <= 100 &&
    typeof x.updatedAt === "number" &&
    Number.isFinite(x.updatedAt) &&
    typeof x.deleted === "boolean" &&
    !!x.data &&
    typeof x.data === "object" &&
    JSON.stringify(x.data).length <= MAX_ROW_BYTES
  );
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  const sql = getSql();
  if (!sql) return NextResponse.json({ error: "no-database" }, { status: 503 });

  let body: { cursor?: unknown; changes?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad-json" }, { status: 400 });
  }
  const cursor = typeof body.cursor === "number" && body.cursor >= 0 ? Math.floor(body.cursor) : 0;
  const changes = Array.isArray(body.changes) ? body.changes : [];
  if (changes.length > MAX_CHANGES || !changes.every(valid)) {
    return NextResponse.json({ error: "bad-changes" }, { status: 400 });
  }

  await ensureSchema(sql);
  const owner = session.sub;

  if (changes.length > 0) {
    const rows = JSON.stringify(
      changes.map((c) => ({ tbl: c.tbl, key: c.key, data: c.data, updated_at: c.updatedAt, deleted: c.deleted })),
    );
    // Last write wins: an incoming row replaces the stored one only if it is newer.
    await sql`
      insert into records (owner, tbl, key, data, updated_at, deleted, seq)
      select ${owner}, r.tbl, r.key, r.data, r.updated_at, r.deleted, nextval('records_seq')
      from jsonb_to_recordset(${rows}::jsonb) as r(tbl text, key text, data jsonb, updated_at bigint, deleted boolean)
      on conflict (owner, tbl, key) do update
        set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, seq = excluded.seq
        where records.updated_at < excluded.updated_at`;
  }

  const found = (await sql`
    select tbl, key, data, updated_at, deleted, seq from records
    where owner = ${owner} and seq > ${cursor}
    order by seq
    limit ${PAGE + 1}`) as { tbl: string; key: string; data: Record<string, unknown>; updated_at: string; deleted: boolean; seq: string }[];

  const more = found.length > PAGE;
  const page = more ? found.slice(0, PAGE) : found;
  const next = page.length ? Number(page[page.length - 1].seq) : cursor;
  return NextResponse.json(
    {
      rows: page.map((r) => ({ tbl: r.tbl, key: r.key, data: r.data, updatedAt: Number(r.updated_at), deleted: r.deleted })),
      cursor: next,
      more,
      login: session.login,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
