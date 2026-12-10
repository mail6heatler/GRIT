/**
 * Release notes travel as Markdown in the GitHub Release body (written by
 * scripts/release-notes.mjs) and are read back here by the installed app.
 * Pure functions: tested in releaseNotes.test.ts.
 */
export interface ReleaseNotes {
  new?: string[];
  changed?: string[];
  removed?: string[];
  fixed?: string[];
}

export const SECTIONS = [
  ["new", "New"],
  ["changed", "Changed"],
  ["removed", "Removed"],
  ["fixed", "Fixed"],
] as const;

/** Reads "### New\n- item" sections. Unknown headings and other text are ignored. */
export function fromMarkdown(body: string): ReleaseNotes {
  const out: ReleaseNotes = {};
  let current: keyof ReleaseNotes | null = null;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const name = heading[1].toLowerCase();
      current = SECTIONS.find(([, label]) => label.toLowerCase() === name)?.[0] ?? null;
      continue;
    }
    const item = /^[-*]\s+(.+)$/.exec(line);
    if (item && current) (out[current] ??= []).push(item[1]);
  }
  return out;
}

/** "0.10.0" > "0.9.3". Anything that is not x.y.z counts as 0.0.0. */
export function isNewer(candidate: string, current: string): boolean {
  const parse = (v: string) => {
    const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(v.trim());
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
  };
  const a = parse(candidate);
  const b = parse(current);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

export function hasNotes(n: ReleaseNotes): boolean {
  return SECTIONS.some(([k]) => (n[k]?.length ?? 0) > 0);
}
