import { NextResponse } from "next/server";
import { CHANGELOG } from "@/lib/changelog";

export const dynamic = "force-dynamic";

/** The deployed build's version and notes. The update bar reads this from the new version. */
export async function GET() {
  return NextResponse.json(
    {
      version: process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0",
      commit: process.env.NEXT_PUBLIC_COMMIT ?? "local",
      releases: CHANGELOG.slice(0, 5),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
