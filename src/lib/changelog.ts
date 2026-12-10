import data from "./changelog.json";
import type { ReleaseNotes } from "./releaseNotes";

/**
 * What's new, newest first. With every release: bump package.json "version" and add an
 * entry here. The GitHub Release text, the app's update box and Settings all come from it.
 */
export interface Release extends ReleaseNotes {
  version: string;
  date: string;
}

export const CHANGELOG = data as Release[];
