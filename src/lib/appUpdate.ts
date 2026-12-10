import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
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

/** null when up to date. Throws when GitHub cannot be reached or refuses (e.g. rate limit). */
export async function findUpdate(current: string): Promise<AvailableUpdate | null> {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { accept: "application/vnd.github+json" },
    cache: "no-store",
  });
  if (r.status === 404) return null; // no release yet
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
  const rel = (await r.json()) as GhRelease;
  const version = (rel.tag_name ?? "").replace(/^v/, "");
  if (rel.draft || rel.prerelease || !isNewer(version, current)) return null;
  const apk = rel.assets?.find((a) => a.name.endsWith(".apk"));
  if (!apk || !apk.browser_download_url.startsWith("https://github.com/")) return null;
  return { version, notes: fromMarkdown(rel.body ?? ""), apkUrl: apk.browser_download_url, sizeBytes: apk.size };
}
