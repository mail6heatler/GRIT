import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { STATE_COOKIE, validChallenge } from "@/server/session";
import { appReturnPage } from "@/server/appReturn";

export const dynamic = "force-dynamic";

/**
 * Step 1 of GitHub sign-in: send the user to GitHub with a one-time state value.
 * `?app=1&challenge=…` marks a sign-in started from the Android app (PKCE, see nativeAuth.ts).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const app = url.searchParams.get("app") === "1";
  const challenge = url.searchParams.get("challenge");
  if (app && !validChallenge(challenge)) return appReturnPage({ error: "failed" });

  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId || !process.env.AUTH_SECRET) {
    return app ? appReturnPage({ error: "not-set-up" }) : NextResponse.redirect(`${origin}/?signin=not-set-up`);
  }
  const state = randomBytes(24).toString("base64url");
  const gh = new URL("https://github.com/login/oauth/authorize");
  gh.searchParams.set("client_id", clientId);
  gh.searchParams.set("redirect_uri", `${origin}/api/auth/callback`);
  gh.searchParams.set("state", state);
  gh.searchParams.set("allow_signup", "false");
  const res = NextResponse.redirect(gh.toString());
  // "state~challenge" for the app, plain "state" for the website.
  const value = app ? `${state}~${challenge}` : state;
  res.cookies.set(STATE_COOKIE, value, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
