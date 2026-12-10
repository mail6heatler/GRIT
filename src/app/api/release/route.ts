import { NextResponse } from "next/server";

/**
 * The newest GitHub Release, mirrored by the website.
 *
 * The Android app used to ask api.github.com directly. Unauthenticated calls there are
 * capped at 60 an hour **per IP address**, and a phone shares its IP with everything else
 * on the same WiFi, and with thousands of strangers behind a carrier's NAT. When that cap
 * is spent by someone else, GitHub answers 403 and the app finds no update through no
 * fault of its own. Going through the website means GitHub sees one request per cache
 * window for every phone and PC together, from Vercel's address, not the user's.
 */
const REPO = process.env.GITHUB_REPOSITORY ?? "mail6heatler/GRIT";
/**
 * Short on purpose. This only has to stop a burst of checks from spending GitHub's hourly
 * allowance; it must never be the reason a phone cannot see a release that is already out.
 * Two minutes is at most 30 calls an hour to GitHub from Vercel, for every device at once.
 */
const CACHE_SECONDS = 120;
const STALE_SECONDS = 60;

export const dynamic = "force-dynamic";

/** Only what the update box needs: no point mirroring 40 kB of GitHub's JSON to a phone. */
interface Asset {
  name?: unknown;
  browser_download_url?: unknown;
  size?: unknown;
}
function trim(rel: Record<string, unknown>) {
  const assets = Array.isArray(rel.assets) ? (rel.assets as Asset[]) : [];
  return {
    tag_name: typeof rel.tag_name === "string" ? rel.tag_name : "",
    body: typeof rel.body === "string" ? rel.body : "",
    draft: rel.draft === true,
    prerelease: rel.prerelease === true,
    assets: assets
      .filter((a) => typeof a?.name === "string" && (a.name as string).endsWith(".apk"))
      .map((a) => ({
        name: a.name as string,
        browser_download_url: typeof a.browser_download_url === "string" ? a.browser_download_url : "",
        size: typeof a.size === "number" ? a.size : 0,
      })),
  };
}

const held = { "cache-control": `public, max-age=0, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${STALE_SECONDS}` };
const notHeld = { "cache-control": "no-store" };

export async function GET() {
  // Optional: a token raises GitHub's cap to 5000/hour. Works fine without one.
  const token = process.env.GITHUB_TOKEN;
  let r: Response;
  try {
    r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: {
        accept: "application/vnd.github+json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      next: { revalidate: CACHE_SECONDS },
    });
  } catch {
    return NextResponse.json({ error: "GitHub could not be reached" }, { status: 502, headers: notHeld });
  }
  // No release yet is an answer, not a failure: the app is already on the newest build.
  if (r.status === 404) return NextResponse.json({ release: null }, { headers: held });
  if (!r.ok) return NextResponse.json({ error: `GitHub answered ${r.status}` }, { status: 502, headers: notHeld });
  const rel = (await r.json()) as Record<string, unknown>;
  return NextResponse.json({ release: trim(rel) }, { headers: held });
}
