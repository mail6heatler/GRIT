import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { STATE_COOKIE } from "@/server/session";

export const dynamic = "force-dynamic";

/** Step 1 of GitHub sign-in: send the user to GitHub with a one-time state value. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId || !process.env.AUTH_SECRET) {
    return NextResponse.redirect(`${origin}/?signin=not-set-up`);
  }
  const state = randomBytes(24).toString("base64url");
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${origin}/api/auth/callback`);
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "false");
  const res = NextResponse.redirect(url.toString());
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
