// The rules that decide whether a release is offered to the phone at all.
//
// These are the load-bearing lines of the whole update path: get one wrong and a release
// either never appears or appears forever. They were tested in GRIT's TypeScript app and
// they stay tested here — build-phone.mjs inlines this file into the page, and
// src/lib/phoneUpdate.test.ts imports it, so the page and the tests share one source.
//
// Keep this file pure: no fetch, no window, no Vue.

export const SECTIONS = [
  ["new", "New"],
  ["changed", "Changed"],
  ["removed", "Removed"],
  ["fixed", "Fixed"],
];

/** "0.10.0" > "0.9.3". Anything that is not x.y.z counts as 0.0.0. */
export function isNewer(candidate, current) {
  const parse = (v) => {
    const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(v || "").trim());
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
  };
  const a = parse(candidate);
  const b = parse(current);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** Reads "### New\n- item" sections, the shape scripts/release-notes.mjs writes. */
export function fromMarkdown(body) {
  const out = {};
  let current = null;
  for (const raw of String(body || "").split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const name = heading[1].toLowerCase();
      const found = SECTIONS.find((s) => s[1].toLowerCase() === name);
      current = found ? found[0] : null;
      continue;
    }
    const item = /^[-*]\s+(.+)$/.exec(line);
    if (item && current) (out[current] = out[current] || []).push(item[1]);
  }
  return out;
}

export function hasNotes(n) {
  return !!n && SECTIONS.some((s) => (n[s[0]] || []).length > 0);
}

/**
 * What to offer for a release, or null for "nothing to offer".
 *
 * A draft or a pre-release is not a release. An APK hosted anywhere but github.com is not
 * ours. An equal or lower version is not an update — Android would refuse it anyway, and
 * offering it is how an update box gets stuck on screen forever.
 */
export function pickRelease(rel, current) {
  if (!rel || typeof rel !== "object") return null;
  const version = String(rel.tag_name || "").replace(/^v/, "");
  if (rel.draft || rel.prerelease || !isNewer(version, current)) return null;
  const apk = (rel.assets || []).find((a) => a && typeof a.name === "string" && a.name.endsWith(".apk"));
  if (!apk || !String(apk.browser_download_url || "").startsWith("https://github.com/")) return null;
  return { version, notes: fromMarkdown(rel.body || ""), url: apk.browser_download_url, size: apk.size || 0 };
}
