import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { apiUrl, setToken } from "./api";

/**
 * GitHub sign-in from the Android app.
 * 1. Make a random secret (verifier); send only its SHA-256 (challenge) with the login.
 * 2. GitHub login runs in the phone's browser; the server's callback page sends the browser
 *    back to the app as io.github.mail6heatler.grit://auth?code=… (one-time, 2 minutes).
 * 3. The app swaps code + verifier for a session token. Another app that catches the link
 *    cannot use the code, because it never saw the verifier.
 */
export const APP_SCHEME = "io.github.mail6heatler.grit";
const VERIFIER_KEY = "grit:signinVerifier";

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function startNativeSignIn(): Promise<void> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  localStorage.setItem(VERIFIER_KEY, verifier);
  await Browser.open({ url: apiUrl(`/api/auth/login?app=1&challenge=${b64url(new Uint8Array(digest))}`) });
}

export type SignInResult = "ok" | "failed" | "not-allowed" | "not-set-up";

/** Listens for the link back from the browser. Returns a function that stops listening. */
export function listenForNativeSignIn(onDone: (r: SignInResult) => void): () => void {
  const handle = App.addListener("appUrlOpen", async ({ url }) => {
    if (!url.startsWith(`${APP_SCHEME}://auth`)) return;
    void Browser.close().catch(() => undefined);
    const params = new URL(url.replace(`${APP_SCHEME}://auth`, "https://app.invalid/auth")).searchParams;
    const error = params.get("error");
    if (error) return onDone((["not-allowed", "not-set-up"].includes(error) ? error : "failed") as SignInResult);
    const code = params.get("code");
    const verifier = localStorage.getItem(VERIFIER_KEY);
    if (!code || !verifier) return onDone("failed");
    try {
      const r = await fetch(apiUrl("/api/auth/exchange"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, verifier }),
        cache: "no-store",
      });
      const j = (await r.json().catch(() => ({}))) as { token?: string };
      if (!r.ok || !j.token) return onDone("failed");
      setToken(j.token);
      localStorage.removeItem(VERIFIER_KEY);
      onDone("ok");
    } catch {
      onDone("failed");
    }
  });
  return () => void handle.then((h) => h.remove());
}
