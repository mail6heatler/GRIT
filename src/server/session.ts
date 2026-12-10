import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

/**
 * Signed sessions, no session table. The value carries the GitHub login and an HMAC keyed
 * by AUTH_SECRET (a long random string in Vercel's environment variables).
 * - Website: the value lives in an httpOnly cookie.
 * - Android app: the same value is sent as `Authorization: Bearer …`.
 */
export const SESSION_COOKIE = "grit_session";
export const STATE_COOKIE = "grit_oauth_state";
const MAX_AGE_S = 400 * 24 * 3600;
const APP_CODE_TTL_S = 120;

export interface Session {
  sub: string;
  login: string;
  iat: number;
}

/** One-time sign-in code for the Android app, bound to its PKCE challenge. */
interface AppCode extends Session {
  typ: "app-code";
  challenge: string;
}

function secret(): string | null {
  const s = process.env.AUTH_SECRET;
  return s && s.length >= 32 ? s : null;
}

function mac(body: string, key: string): string {
  return createHmac("sha256", key).update(body).digest("base64url");
}

function sign(payload: object): string | null {
  const key = secret();
  if (!key) return null;
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${mac(body, key)}`;
}

function open(token: string | undefined | null): Record<string, unknown> | null {
  const key = secret();
  if (!key || !token) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const want = Buffer.from(mac(body, key));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function signSession(s: Session): string | null {
  return sign(s);
}

export function verifySession(token: string | undefined | null): Session | null {
  const p = open(token);
  if (!p || p.typ !== undefined) return null; // an app code is never a session
  const s = p as unknown as Session;
  if (typeof s.login !== "string" || typeof s.iat !== "number") return null;
  if (Date.now() / 1000 - s.iat > MAX_AGE_S) return null;
  return allowed(s.login) ? s : null;
}

export function signAppCode(s: Session, challenge: string): string | null {
  const code: AppCode = { ...s, iat: Math.floor(Date.now() / 1000), typ: "app-code", challenge };
  return sign(code);
}

/** Checks the code and that the verifier hashes to the challenge it was issued for. */
export function redeemAppCode(code: string, verifier: string): Session | null {
  const p = open(code) as Partial<AppCode> | null;
  if (!p || p.typ !== "app-code" || typeof p.challenge !== "string" || typeof p.iat !== "number") return null;
  if (Date.now() / 1000 - p.iat > APP_CODE_TTL_S) return null;
  if (pkceChallenge(verifier) !== p.challenge) return null;
  if (typeof p.login !== "string" || !allowed(p.login)) return null;
  return { sub: String(p.sub), login: p.login, iat: Math.floor(Date.now() / 1000) };
}

export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

/** A PKCE challenge is a base64url SHA-256: exactly 43 characters. */
export function validChallenge(c: string | null): c is string {
  return !!c && /^[A-Za-z0-9_-]{43}$/.test(c);
}

/** Only the owner's GitHub account may sign in. */
export function allowed(login: string): boolean {
  const owner = process.env.ALLOWED_GITHUB_LOGIN?.trim().toLowerCase();
  return !!owner && login.toLowerCase() === owner;
}

export async function getSession(): Promise<Session | null> {
  const auth = (await headers()).get("authorization");
  if (auth?.startsWith("Bearer ")) return verifySession(auth.slice(7).trim());
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE_S,
};
