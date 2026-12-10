import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import { version } from "./package.json";

/**
 * Two builds from one codebase:
 * - web (default): the website on Vercel, for the PC. Server routes + service worker.
 * - apk (BUILD_TARGET=apk, run through `npm run build:apk`): plain files in out/, packed
 *   into the Android app by Capacitor. The script parks the server-only files (api/,
 *   middleware.ts, manifest.ts) during the build; the app calls the website's /api instead.
 */
const apk = process.env.BUILD_TARGET === "apk";
const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA;
// Every web build must change the precache revision of "/", or browsers never see the update.
const revision = sha ?? `local-${Date.now()}`;

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  // Registered by the update bar, so the app controls when a new version takes over.
  register: false,
  reloadOnOnline: false,
  cacheOnNavigation: true,
  disable: apk || process.env.NODE_ENV === "development",
  additionalPrecacheEntries: [{ url: "/", revision }],
});

const nextConfig: NextConfig = {
  ...(apk ? { output: "export" as const, images: { unoptimized: true } } : {}),
  env: {
    NEXT_PUBLIC_APP_VERSION: version,
    NEXT_PUBLIC_COMMIT: sha ? sha.slice(0, 7) : "this PC",
    NEXT_PUBLIC_VERCEL_ENV: process.env.VERCEL_ENV ?? "development",
    // Set by Vercel at build time: the project's production domain.
    NEXT_PUBLIC_PRODUCTION_HOST: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "",
    // The Android app has no server of its own: it calls the website's /api.
    NEXT_PUBLIC_API_ORIGIN: apk ? (process.env.GRIT_API_ORIGIN ?? "https://grit-pink.vercel.app") : "",
    // Where the Android app looks for new versions (GitHub Releases).
    NEXT_PUBLIC_GITHUB_REPO: process.env.GITHUB_REPOSITORY ?? "mail6heatler/GRIT",
  },
};

export default apk ? nextConfig : withSerwist(nextConfig);
