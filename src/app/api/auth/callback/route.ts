import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appReturnPage } from "@/server/appReturn";
import { allowed, SESSION_COOKIE, sessionCookieOptions, signAppCode, signSession, STATE_COOKIE } from "@/server/session";

export const dynamic = "force-dynamic";

/**
 * Step 2 of GitHub sign-in: check state, swap the code for a token, check the account.
 * Website: set the session cookie. Android app: hand back a one-time code (see nativeAuth.ts).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const [expected, challenge] = ((await cookies()).get(STATE_COOKIE)?.value ?? "").split("~");
  const app = !!challenge;

  const finish = (res: Response) => {
    if (res instanceof NextResponse) res.cookies.delete(STATE_COOKIE);
    else res.headers.append("set-cookie", `${STATE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
    return res;
  };
  const fail = (why: string) => finish(app ? appReturnPage({ error: why }) : NextResponse.redirect(`${origin}/?signin=${why}`));

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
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

  const session = { sub: String(user.id), login: user.login, iat: Math.floor(Date.now() / 1000) };
  if (app) {
    const appCode = signAppCode(session, challenge);
    return appCode ? finish(appReturnPage({ code: appCode })) : fail("not-set-up");
  }
  const value = signSession(session);
  if (!value) return fail("not-set-up");
  const res = NextResponse.redirect(`${origin}/?signin=ok`);
  res.cookies.set(SESSION_COOKIE, value, sessionCookieOptions);
  return finish(res);
}
