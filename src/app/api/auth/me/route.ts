import { NextResponse } from "next/server";
import { getSession, SESSION_COOKIE } from "@/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSession();
  const setUp = !!(process.env.GITHUB_CLIENT_ID && process.env.AUTH_SECRET);
  const cloud = !!(process.env.DATABASE_URL ?? process.env.POSTGRES_URL);
  return NextResponse.json(
    { login: s?.login ?? null, signInReady: setUp, cloudReady: cloud },
    { status: s ? 200 : 401, headers: { "cache-control": "no-store" } },
  );
}

/** Sign out: drop the session cookie. The phone keeps its data. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
