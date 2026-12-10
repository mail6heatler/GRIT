import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { apiUrl } from "./api";
import { fromMarkdown, isNewer, type ReleaseNotes } from "./releaseNotes";

/**
 * Android app updates from GitHub Releases. Each release (made by CI when package.json's
 * version changes) holds the signed APK and the notes. The native half lives in
 * android/app/src/main/java/io/github/mail6heatler/grit/ApkUpdaterPlugin.java.
 */
interface ApkUpdaterPlugin {
  /** Has the user let GRIT install updates? (Android asks once.) */
  canInstall(): Promise<{ allowed: boolean }>;
  /** Opens Android's "Install unknown apps" switch for GRIT. */
  openInstallSettings(): Promise<void>;
  download(o: { url: string }): Promise<{ path: string }>;
  /** Hands the file to Android's installer, which asks "Update GRIT?". */
  install(o: { path: string }): Promise<void>;
  addListener(event: "progress", cb: (p: { percent: number }) => void): Promise<PluginListenerHandle>;
}

export const ApkUpdater = registerPlugin<ApkUpdaterPlugin>("ApkUpdater");

export interface AvailableUpdate {
  version: string;
  notes: ReleaseNotes;
  apkUrl: string;
  sizeBytes: number;
}

const REPO = process.env.NEXT_PUBLIC_GITHUB_REPO ?? "mail6heatler/GRIT";

interface GhRelease {
  tag_name?: string;
  body?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: { name: string; browser_download_url: string; size: number }[];
}

/**
 * Two ways to the same answer, best first.
 *
 * 1. The website's own mirror. GitHub's cap of 60 calls an hour is **per IP**, so a phone
 *    shares it with every other device on the WiFi and with everyone behind the carrier's
 *    NAT. Spent by someone else, the app's check fails and no update ever appears. The
 *    mirror is cached, so GitHub counts one call for all of them.
 * 2. api.github.com, in case the website is down or the deploy predates the mirror.
 */
function sources(): { url: string; mirror: boolean }[] {
  return [
    { url: apiUrl("/api/release"), mirror: true },
    { url: `https://api.github.com/repos/${REPO}/releases/latest`, mirror: false },
  ];
}

/** The newest release, or null when the repo has none. Throws when the source cannot answer. */
async function load(src: { url: string; mirror: boolean }): Promise<GhRelease | null> {
  const r = await fetch(src.url, {
    headers: { accept: src.mirror ? "application/json" : "application/vnd.github+json" },
    cache: "no-store",
  });
  if (!src.mirror && r.status === 404) return null; // no release yet
  if (!r.ok) throw new Error(`${src.mirror ? "The website" : "GitHub"} answered ${r.status}`);
  if (!src.mirror) return (await r.json()) as GhRelease;
  const body = (await r.json()) as { release?: GhRelease | null };
  return body.release ?? null;
}

function pick(rel: GhRelease, current: string): AvailableUpdate | null {
  const version = (rel.tag_name ?? "").replace(/^v/, "");
  if (rel.draft || rel.prerelease || !isNewer(version, current)) return null;
  const apk = rel.assets?.find((a) => a.name.endsWith(".apk"));
  if (!apk || !apk.browser_download_url.startsWith("https://github.com/")) return null;
  return { version, notes: fromMarkdown(rel.body ?? ""), apkUrl: apk.browser_download_url, sizeBytes: apk.size };
}

/** null when up to date. Throws only when no source could answer, so "up to date" is never a guess. */
export async function findUpdate(current: string): Promise<AvailableUpdate | null> {
  let last: Error | null = null;
  for (const src of sources()) {
    let rel: GhRelease | null;
    try {
      rel = await load(src);
    } catch (e) {
      last = e instanceof Error ? e : new Error(String(e));
      continue;
    }
    return rel ? pick(rel, current) : null;
  }
  throw last ?? new Error("GitHub could not be reached");
}
