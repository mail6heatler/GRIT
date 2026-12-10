import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import { version } from "./package.json";

const sha = process.env.VERCEL_GIT_COMMIT_SHA;
// Every build must change the precache revision of "/", or phones never see the update.
const revision = sha ?? `local-${Date.now()}`;

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  // Registered by the update bar, so the app controls when a new version takes over.
  register: false,
  reloadOnOnline: false,
  cacheOnNavigation: true,
  disable: process.env.NODE_ENV === "development",
  additionalPrecacheEntries: [{ url: "/", revision }],
});

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: version,
    NEXT_PUBLIC_COMMIT: sha ? sha.slice(0, 7) : "this PC",
    NEXT_PUBLIC_VERCEL_ENV: process.env.VERCEL_ENV ?? "development",
    // Set by Vercel at build time: the project's production domain.
    NEXT_PUBLIC_PRODUCTION_HOST: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "",
  },
};

export default withSerwist(nextConfig);
