/**
 * Where this copy of the app is running.
 * - sandbox: the /preview phone, or any test link. Separate database, never syncs.
 * - real: the released app on its production address (or a local build on this PC).
 */
export const VERCEL_ENV = process.env.NEXT_PUBLIC_VERCEL_ENV ?? "development";
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";
export const COMMIT = process.env.NEXT_PUBLIC_COMMIT ?? "local";
/** The real app's address, e.g. grit-pink.vercel.app. Empty outside Vercel. */
export const PRODUCTION_HOST = process.env.NEXT_PUBLIC_PRODUCTION_HOST ?? "";

/** Pure rule, kept separate so it can be tested without a browser. */
export function sandboxFor(host: string, search: string, vercelEnv = VERCEL_ENV, productionHost = PRODUCTION_HOST): boolean {
  if (new URLSearchParams(search).get("sandbox") === "1") return true;
  if (vercelEnv === "preview") return true;
  // Every Vercel address except the real one is a test link: deployment URLs, branch
  // aliases. Real data typed there would be stranded in a copy nobody opens again.
  if (vercelEnv === "production" && productionHost) return host !== productionHost;
  return false;
}

export function isSandbox(): boolean {
  if (typeof window === "undefined") return false;
  return sandboxFor(window.location.host, window.location.search);
}
