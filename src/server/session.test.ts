import { beforeEach, describe, expect, it, vi } from "vitest";
import { pkceChallenge, redeemAppCode, signAppCode, signSession, validChallenge, verifySession } from "./session";

const me = { sub: "42", login: "mail6heatler", iat: Math.floor(Date.now() / 1000) };
const verifier = "a-random-verifier-made-by-the-app-0123456789";

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "x".repeat(43));
  vi.stubEnv("ALLOWED_GITHUB_LOGIN", "mail6heatler");
});

describe("sessions", () => {
  it("round-trip, and reject tampering", () => {
    const t = signSession(me)!;
    expect(verifySession(t)?.login).toBe("mail6heatler");
    expect(verifySession(t.slice(0, -2) + "xx")).toBeNull();
    expect(verifySession(`${t}.extra`)).toBeNull();
  });
  it("only the allowed account", () => {
    expect(verifySession(signSession({ ...me, login: "someone-else" }))).toBeNull();
  });
});

describe("app sign-in codes", () => {
  it("redeem only with the verifier that made the challenge", () => {
    const code = signAppCode(me, pkceChallenge(verifier))!;
    expect(redeemAppCode(code, verifier)?.login).toBe("mail6heatler");
    expect(redeemAppCode(code, "a-different-verifier")).toBeNull();
  });
  it("are never accepted as a session", () => {
    expect(verifySession(signAppCode(me, pkceChallenge(verifier)))).toBeNull();
  });
  it("expire after two minutes", () => {
    const code = signAppCode(me, pkceChallenge(verifier))!;
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 121_000);
    expect(redeemAppCode(code, verifier)).toBeNull();
    vi.useRealTimers();
  });
  it("challenges must look like a SHA-256", () => {
    expect(validChallenge(pkceChallenge(verifier))).toBe(true);
    expect(validChallenge("short")).toBe(false);
    expect(validChallenge(null)).toBe(false);
  });
});
