import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * A signed cookie session. No session table: the cookie carries the GitHub login and an HMAC.
 * AUTH_SECRET is a long random string set in Vercel's environment variables.
 */
export const SESSION_COOKIE = "grit_session";
export const STATE_COOKIE = "grit_oauth_state";
const MAX_AGE_S = 400 * 24 * 3600;

export interface Session {
  sub: string;
  login: string;
  iat: number;
}

function secret(): string | null {
  const s = process.env.AUTH_SECRET;
  return s && s.length >= 32 ? s : null;
}

function mac(body: string, key: string): string {
  return createHmac("sha256", key).update(body).digest("base64url");
}

export function signSession(s: Session): string | null {
  const key = secret();
  if (!key) return null;
  const body = Buffer.from(JSON.stringify(s)).toString("base64url");
  return `${body}.${mac(body, key)}`;
}

export function verifySession(token: string | undefined): Session | null {
  const key = secret();
  if (!key || !token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body, key));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Session;
    if (Date.now() / 1000 - s.iat > MAX_AGE_S) return null;
    return allowed(s.login) ? s : null;
  } catch {
    return null;
  }
}

/** Only the owner's GitHub account may sign in. */
export function allowed(login: string): boolean {
  const owner = process.env.ALLOWED_GITHUB_LOGIN?.trim().toLowerCase();
  return !!owner && login.toLowerCase() === owner;
}

export async function getSession(): Promise<Session | null> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE_S,
};
