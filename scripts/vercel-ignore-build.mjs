// Vercel's "Ignored Build Step": exit 0 = skip this build, exit 1 = build.
// The website (PC) updates together with the Android app: only when package.json's
// version is different from the one live now. Put "[deploy]" in a commit message to force it.
import { readFileSync } from "node:fs";

const message = process.env.VERCEL_GIT_COMMIT_MESSAGE ?? "";
if (/\[deploy\]/i.test(message)) {
  console.log("Building: [deploy] in the commit message.");
  process.exit(1);
}

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || "grit-pink.vercel.app";
try {
  const r = await fetch(`https://${host}/api/version`, { signal: AbortSignal.timeout(8000) });
  const live = r.ok ? (await r.json()).version : null;
  if (live === version) {
    console.log(`Skipping: ${version} is already live on ${host}.`);
    process.exit(0);
  }
  console.log(`Building: ${version} (live is ${live ?? "nothing yet"}).`);
} catch (e) {
  console.log(`Building: could not read the live version (${e.message}).`);
}
process.exit(1);
