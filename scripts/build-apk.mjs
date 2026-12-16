// Builds the Android app's web files (www/) and copies them into android/.
// usage: npm run build:apk     (CI then runs Gradle to make the signed APK)
//
// The app is phone/index.html packed by build-phone.mjs: plain files, no server, no Next
// build. The website is a separate target (`npm run build`) and still serves /api/release,
// which is how the installed app learns about a new version.
import { spawnSync } from "node:child_process";

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  return r.status ?? 1;
};

const built = run("node", ["scripts/build-phone.mjs"]);
if (built !== 0) process.exit(built);
process.exit(run("npx", ["cap", "sync", "android"]));
