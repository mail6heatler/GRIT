import { Capacitor } from "@capacitor/core";

/**
 * One way to call the server from both builds.
 * - Website: same origin, the session is a cookie.
 * - Android app: the files live on the phone (https://localhost), so calls go to the
 *   website's address and carry the session as a Bearer token.
 */
const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN ?? "";
const TOKEN_KEY = "grit:token";

export function isNativeApp(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

export function apiUrl(path: string): string {
  return isNativeApp() ? `${API_ORIGIN}${path}` : path;
}

export function getToken(): string | null {
  return typeof localStorage === "undefined" ? null : localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function api(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = isNativeApp() ? getToken() : null;
  if (token) headers.set("authorization", `Bearer ${token}`);
  return fetch(apiUrl(path), { ...init, headers, cache: "no-store" });
}
