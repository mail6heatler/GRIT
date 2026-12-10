/**
 * Where this copy of the app is running.
 * - sandbox: the /preview phone, or any test link. Separate database, never syncs.
 * - real: the released app on its production address.
 */
export const VERCEL_ENV = process.env.NEXT_PUBLIC_VERCEL_ENV ?? "development";
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";
export const COMMIT = process.env.NEXT_PUBLIC_COMMIT ?? "local";

export function isSandbox(): boolean {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("sandbox") === "1") return true;
  return VERCEL_ENV === "preview";
}

export function isTestLink(): boolean {
  return VERCEL_ENV === "preview";
}
