import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { allowed, SESSION_COOKIE, sessionCookieOptions, signSession, STATE_COOKIE } from "@/server/session";

export const dynamic = "force-dynamic";

/** Step 2 of GitHub sign-in: check state, swap the code for a token, check the account, set the session. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const fail = (why: string) => {
    const res = NextResponse.redirect(`${origin}/?signin=${why}`);
    res.cookies.delete(STATE_COOKIE);
    return res;
  };

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expected = (await cookies()).get(STATE_COOKIE)?.value;
  if (!code || !state || !expected || state !== expected) return fail("failed");

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${origin}/api/auth/callback`,
    }),
    cache: "no-store",
  });
  const token = ((await tokenRes.json().catch(() => ({}))) as { access_token?: string }).access_token;
  if (!token) return fail("failed");

  const userRes = await fetch("https://api.github.com/user", {
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "grit-app" },
    cache: "no-store",
  });
  const user = (await userRes.json().catch(() => ({}))) as { id?: number; login?: string };
  if (!user.id || !user.login) return fail("failed");
  if (!allowed(user.login)) return fail("not-allowed");

  const value = signSession({ sub: String(user.id), login: user.login, iat: Math.floor(Date.now() / 1000) });
  if (!value) return fail("not-set-up");
  const res = NextResponse.redirect(`${origin}/?signin=ok`);
  res.cookies.set(SESSION_COOKIE, value, sessionCookieOptions);
  res.cookies.delete(STATE_COOKIE);
  return res;
}
