import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/**
 * The cloud copy: one generic table of rows, keyed by owner + table + key, last write wins.
 * The phone's Dexie copy is what every screen reads; this only syncs it between devices.
 */
type Sql = NeonQueryFunction<false, false>;

let client: Sql | null = null;
let ready: Promise<void> | null = null;

export function getSql(): Sql | null {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!url) return null;
  client ??= neon(url);
  return client;
}

export async function ensureSchema(sql: Sql): Promise<void> {
  ready ??= (async () => {
    await sql`create sequence if not exists records_seq`;
    await sql`create table if not exists records (
      owner text not null,
      tbl text not null,
      key text not null,
      data jsonb not null,
      updated_at bigint not null,
      deleted boolean not null default false,
      seq bigint not null,
      primary key (owner, tbl, key)
    )`;
    await sql`create index if not exists records_owner_seq on records (owner, seq)`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}
