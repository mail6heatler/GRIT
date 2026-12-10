import "server-only";

export const APP_SCHEME = "io.github.mail6heatler.grit";

/**
 * The page the phone's browser shows at the end of an app sign-in. It tries to jump back
 * into GRIT by itself; some browsers only allow that after a tap, so there is a button too.
 */
export function appReturnPage(r: { code: string } | { error: string }): Response {
  const q = "code" in r ? `code=${encodeURIComponent(r.code)}` : `error=${encodeURIComponent(r.error)}`;
  const link = `${APP_SCHEME}://auth?${q}`;
  const ok = "code" in r;
  const title = ok
    ? "Signed in"
    : r.error === "not-allowed"
      ? "This GitHub account is not allowed"
      : r.error === "not-set-up"
        ? "Sign-in is not switched on yet"
        : "Sign-in did not work";
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GRIT</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px system-ui,sans-serif;background:#f3f6f5;color:#14201d}
main{max-width:22rem;padding:2rem;text-align:center}
h1{font-size:1.4rem;margin:0 0 .5rem}
p{color:#4d5c58;margin:0 0 1.5rem}
a{display:block;padding:1rem;border-radius:1rem;background:#0f6b60;color:#fff;font-weight:700;text-decoration:none}
</style></head>
<body><main>
<h1>${title}</h1>
<p>${ok ? "Going back to GRIT…" : "Go back to GRIT and try again."}</p>
<a href="${link}">Back to GRIT</a>
</main>
<script>location.href=${JSON.stringify(link)}</script>
</body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" },
  });
}
