import { NextResponse } from "next/server";
import { redeemAppCode, signSession } from "@/server/session";

export const dynamic = "force-dynamic";

/** Android app sign-in, last step: one-time code + PKCE verifier → session token. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { code?: unknown; verifier?: unknown };
  if (typeof body.code !== "string" || typeof body.verifier !== "string" || body.verifier.length > 200) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const session = redeemAppCode(body.code, body.verifier);
  if (!session) return NextResponse.json({ error: "invalid" }, { status: 401 });
  const token = signSession(session);
  if (!token) return NextResponse.json({ error: "not-set-up" }, { status: 503 });
  return NextResponse.json({ token, login: session.login }, { headers: { "cache-control": "no-store" } });
}
