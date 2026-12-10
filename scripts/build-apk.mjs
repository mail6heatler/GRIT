// Builds the Android app's web files (out/) and copies them into android/.
// usage: npm run build:apk     (CI then runs Gradle to make the signed APK)
//
// A static export cannot contain server code, so the server-only files are parked for the
// build and always put back. Folders starting with "_" are private in Next.js: not routes.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";

const PARK = [
  ["src/app/api", "src/app/_apk-parked-api"],
  ["src/middleware.ts", "src/_apk-parked-middleware.ts"],
  ["src/app/manifest.ts", "src/app/_apk-parked-manifest.ts"],
];

const run = (cmd, args, env = {}) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32", env: { ...process.env, ...env } });
  return r.status ?? 1;
};

// Put back anything a crashed earlier run left parked.
for (const [from, to] of PARK) if (existsSync(to) && !existsSync(from)) renameSync(to, from);

rmSync("out", { recursive: true, force: true });
// A web build leaves its service worker files in public/; the app must not ship them.
for (const f of readdirSync("public")) if (/^(sw|swe-worker)/.test(f)) rmSync(`public/${f}`, { force: true });

let status = 1;
try {
  for (const [from, to] of PARK) renameSync(from, to);
  status = run("npx", ["next", "build"], { BUILD_TARGET: "apk" });
} finally {
  for (const [from, to] of PARK) if (existsSync(to)) renameSync(to, from);
  // The web build's .next cache would otherwise mix with the export's.
  rmSync(".next", { recursive: true, force: true });
}
if (status !== 0) process.exit(status);
process.exit(run("npx", ["cap", "sync", "android"]));
