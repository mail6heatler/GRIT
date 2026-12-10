// Prints the GitHub Release text for one version from src/lib/changelog.json.
// usage: node scripts/release-notes.mjs 0.2.0 > notes.md
// The installed app reads these "### Section" + "- item" lines back (src/lib/releaseNotes.ts).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const SECTIONS = [
  ["new", "New"],
  ["changed", "Changed"],
  ["removed", "Removed"],
  ["fixed", "Fixed"],
];

export function toMarkdown(release) {
  const parts = [];
  for (const [key, label] of SECTIONS) {
    const items = release[key] ?? [];
    if (items.length) parts.push(`### ${label}\n${items.map((i) => `- ${i}`).join("\n")}`);
  }
  return parts.join("\n\n") + "\n";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const version = process.argv[2];
  const log = JSON.parse(readFileSync(new URL("../src/lib/changelog.json", import.meta.url), "utf8"));
  const release = log.find((r) => r.version === version);
  if (!release) {
    console.error(`No entry for ${version} in src/lib/changelog.json. Add one before releasing.`);
    process.exit(1);
  }
  process.stdout.write(toMarkdown(release));
}
