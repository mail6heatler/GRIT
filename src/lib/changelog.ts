/** What's new, newest first. Add an entry (and bump package.json) with every release. */
export interface Release {
  version: string;
  date: string;
  notes: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: "0.1.0",
    date: "2026-12-10",
    notes: [
      "First version: Setup, Today, weigh-ins and steps.",
      "Works without internet and keeps your data on the phone.",
      "Sign in with GitHub to copy your data to the cloud, so your PC sees it too.",
      "An update bar appears when a new version is ready.",
    ],
  },
];
