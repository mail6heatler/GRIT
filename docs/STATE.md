# STATE

The resume file. Read at the start of a session, update at the end. Keep it short —
it is cheap context, not a changelog. Git history holds the detail.

---

## Status

**Step 1 built, pushed and deployed (2026-12-10). Not released yet.**

- Test link (always the latest `main`): https://grit-git-main-muzan-vercel.vercel.app/preview
- Real app address (empty until the first promote): https://grit-pink.vercel.app
- Functions run in `sin1` (Singapore), nearest to Bangladesh; Neon should be Singapore too. Setup, Today, weigh-ins, typed steps, GitHub sign-in, cloud
copy (Neon), phone preview, update bar, CI. Checked in the phone preview: every screen in
light and dark, small and big phone, PC layout, the taps (weigh-in, steps, Why, Setup
validation), offline reload, and the full update flow (bar → Update → new version, data kept).
`npm run check` = typecheck + lint + 25 tests, all pass; `npm run build` passes.

Repo: https://github.com/mail6heatler/GRIT — `main`. Plan page: `artifacts/plan.html`.

## Proposed 2026-12-10, waiting for the user's OK

User: "I don't need the preview"; wants to install an **APK** and get in-app update notices
(new / changed / removed / fixed) with download + update, driven by GitHub pushes. Proposal:
- Capacitor APK with the web build **inside** (opens offline). App id `io.github.mail6heatler.grit`.
  APK build = static export with `pageExtensions: ['tsx']` so `route.ts`/`manifest.ts` drop out; no SW.
- GitHub Actions builds + signs the APK when `package.json` version changes (free, public repo)
  and publishes a GitHub Release with the APK + a notes JSON. CI must pass first.
- App checks `api.github.com/repos/mail6heatler/GRIT/releases/latest` on open + every few hours;
  sheet with the notes → small Kotlin plugin downloads the APK and opens Android's installer
  (`REQUEST_INSTALL_PACKAGES`). Android always asks one "Update?" tap. Data kept (same key + origin).
- Sign-in from the app: GitHub login in the browser → deep link back with a token; API accepts
  `Authorization: Bearer` + CORS for `https://localhost`. Neon + OAuth app jobs still needed.
- PC keeps the website; Vercel builds only on a version bump so phone and PC update together.
- Remove `/preview`; keep `?sandbox=1` for Claude's own screenshot checks.
- Signing key: made once, GitHub secrets + the user's backup copy. Before 2027: free Google
  "limited distribution" developer account to register the app (developer verification goes global 2027).
- Release trigger default: a version bump when a feature is done, not every push.

## Next action

1. ~~Vercel project~~ **done 2026-12-10**: project `grit` (`prj_mMNa5X4GURa0weWDNUGyJ19Qu8Dt`),
   team `team_amXYVyLcdjQNwueNkh3NBxmO` (slug `muzan-vercel`), linked to the repo, Node 22,
   `autoAssignCustomDomains: false` (release = promote), `ssoProtection: null` (test links
   open on the phone without a Vercel login; sandbox only). Env (Production): `AUTH_SECRET`
   (sensitive), `ALLOWED_GITHUB_LOGIN=mail6heatler`. If the connector says 403 for this team
   again, `authorize_team_access` gives the user a 10-minute approval link.
2. **The user does two things by hand** (secrets never go through chat):
   - Vercel → Storage → Create Database → Neon → Free → connect to the GRIT project
     (Production). Stop if it asks for a card. This sets `DATABASE_URL`.
   - GitHub → Settings → Developer settings → OAuth Apps → New: homepage = production URL,
     callback = `<production URL>/api/auth/callback`. Paste Client ID and a new Client
     Secret into Vercel env `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` (Production).
   Then redeploy production and test sign-in + sync on phone and PC.
3. When the user says **"release"**: promote the tested deployment to production.
4. Then **Step 2: Workout** (exercise library, sets/reps/kg, rest timer, plates, other sports).

## Blocked on the user

The two manual steps above, then trying the test link / phone preview and saying "release".

## How to check a build

`npm run check && npm run build`, then `npx next start -p 3123` and open `/preview`.
Sandbox URL shortcuts: `/?sandbox=1&seed=1&tab=weight`, `&open=settings`, `&reset=1`,
`&theme=dark`. Headless Edge's `--virtual-time-budget` screenshots stop before IndexedDB
answers (stuck on the splash): drive Edge over the DevTools protocol with real waits instead.

## Decision log

Newest first. One line each. Reasons live in ARCHITECTURE and EVIDENCE.

- `2026-12-10` **Release = promote**, not a `release` branch: the Vercel connector cannot change the
  production branch, but it can turn off production-domain auto-assign. Same "test first" flow.
- `2026-12-10` **Step 1 built.** Goal re-aims when the 14-day step average moves ≥ 1,500 steps
  (`targets.basisSteps`, EVIDENCE §3.5); NEAT baseline fractions + default steps recorded as a
  GRIT choice (§2.2). CLAUDE.md + ARCHITECTURE rewritten for Vercel + Neon and six steps.
- `2026-12-10` **Vercel + Neon instead of Supabase** (user: "yes, go"). Neon from Vercel's Storage
  tab, sign-in written in-house (GitHub OAuth + signed cookie), one generic `records` table,
  outbox sync with last-write-wins. Photo stored small in the profile row.
- `2026-12-10` **Phone preview + update notice** (user asked for both): `/preview` phone frame with
  sandbox data; Vercel test link per push; update bar driven by the service worker, never
  auto-reloads; test first, release on the user's word.
- `2026-12-10` **Simple plan adopted** (user: "keep it straight and plain"): Android, English UI +
  Bangla food names, 6 screens + 9 extras, no Ramadan mode. Six build steps replace Stages 0–7.
  Plan page: `artifacts/plan.html` ("GRIT simple plan"). Story, walkthrough, phone-screens and
  overview pages show the earlier scope.
- `2026-12-10` `site/` renamed `artifacts/` with a README index. "GRIT first 90 days" story page.
- `2026-12-10` No permission prompts at all: committed `.claude/settings.json` allows every tool.
- `2026-12-10` **Totally free is a hard rule:** $0 a month and no card on file anywhere. Paid AI is out.
- `2026-12-10` PC version = same Next.js PWA at desktop breakpoints. Phone remains the main goal.
- `2026-12-10` Git: pull, commit and push without asking (user: "don't ask for my permission").
- `2026-12-09` Online-first: cloud copy + offline phone copy (now built on Neon).
- `2026-12-05` Food logging "full database + barcode", softened by the three-tier cache.
- `2026-12-05` PWA rather than a store app. No store fees, one codebase.
- `2026-12-05` Adaptive TDEE needs ~21 days of real data before it switches on (now Step 4).
- `2026-12-05` Engine kept as pure functions with provenance-typed outputs.

## Housekeeping

- `git log --oneline -20` recovers session history cheaply.
- `.gitignore` excludes `node_modules/`, `.next/`, `.env*`, `.vercel`, loose `*.png`, generated
  `public/sw.js`, and any `*.grit-export.json`. **Never commit a real data export.**
- `.gitattributes` normalises line endings to LF. Do not remove it on Windows.
- Server secrets (`AUTH_SECRET`, GitHub client secret, `DATABASE_URL`, later the USDA key) live
  only in Vercel env vars / `.env.local`, read only by `src/server/` and route handlers.
- Bump `package.json` version and add a `src/lib/changelog.ts` entry for every release: the
  update bar shows those notes.
