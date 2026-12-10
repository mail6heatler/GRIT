import { NextResponse, type NextRequest } from "next/server";

/**
 * The Android app runs at https://localhost and calls this website's /api, so the API
 * answers cross-origin requests from that one origin. No cookies cross over (no
 * Allow-Credentials): the app proves who it is with a Bearer token.
 */
const APP_ORIGIN = "https://localhost";

function cors(origin: string): Record<string, string> {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "86400",
    vary: "Origin",
  };
}

export function middleware(req: NextRequest) {
  const origin = req.headers.get("origin");
  const fromApp = origin === APP_ORIGIN;
  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: fromApp ? cors(APP_ORIGIN) : {} });
  }
  const res = NextResponse.next();
  if (fromApp) for (const [k, v] of Object.entries(cors(APP_ORIGIN))) res.headers.set(k, v);
  return res;
}

export const config = { matcher: "/api/:path*" };
