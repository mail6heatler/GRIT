# STATE

The resume file. Read at the start of a session, update at the end. Keep it short —
it is cheap context, not a changelog. Git history holds the detail.

---

## Status

**0.2.1 on the user's phone (2026-12-10).** The in-app update (0.2.0 → 0.2.1) worked end to end on the real phone.

- Phone: install the APK from https://github.com/mail6heatler/GRIT/releases (latest).
  Later versions arrive as an update box in the app (notes + one tap + Android's "Update?").
- Website https://grit-pink.vercel.app: the phone's API (sign-in, sync). PC use is paused.
- Functions in `sin1` (Singapore). Neon should be Singapore too.
- Built: Setup, Today, weigh-ins, typed steps, GitHub sign-in (web + app), cloud copy (Neon),
  update box (APK) / update bar (website), CI that builds + signs + releases the APK.
- `npm run check` = typecheck + lint + 39 tests, all pass; `npm run build` and
  `npm run build:apk` pass locally. Gradle runs only in CI (no JDK / Android SDK on this PC).
- Seen on the real phone: install, in-app update, GitHub sign-in from the app.

Repo: https://github.com/mail6heatler/GRIT — `main`. Plan page: `artifacts/plan.html`.

## Next action

1. **Waiting for the user's picks** on https://claude.ai/artifact/33ZdcxfSTL3PoBA2sJBNbS
   (`artifacts/picks.html`, **v3**; v1 was too basic, v2 too few logos and one fixed setup).
   v3 asks for four things, all multi-pick: a **ranked logo shortlist** of 25 icons in five
   families (G1–G6 gear, B1–B5 body, W1–W5 name, S1–S6 marks, L1–L3 Bangladesh — tap order
   is the ranking, and two can be combined); a **setup style** F1 step by step / F2 one long
   page / F3 Ask GRIT / F4 Express (Claude's pick: F4 + F1, since F4 holds rule 11's 60-second
   path); which of **29 setup questions** to keep (6 locked, 10 take several answers); and free
   notes. Building it needs: goal `recomp` in `engine/targets.ts` (about maintenance, ~5% under,
   protein 2.0 g/kg; EVIDENCE §4/§6 entry first), a pace choice for lose/gain
   (0.5 / 0.75 / 1.0 % body weight a week, §4.2), target weight + forecast range (Hall model,
   rule 3), the `Profile` fields the kept questions imply, and the new launcher icon
   (`android/.../mipmap-*`). Ship as one version bump.
2. Then **Step 2: Workout** (exercise library, sets/reps/kg, rest timer, plates, other sports).
3. Before 2027: free Google "limited distribution" developer account; register app id
   `io.github.mail6heatler.grit` + key SHA-256 (in ARCHITECTURE §6).

Done 2026-12-10: Neon (`grit-db`, Singapore, free, created by Claude via the Vercel CLI already
logged in on this PC: `npx vercel integration add neon … --billing-plan free_v3 -e production`
from a folder linked with `vercel link --project grit --scope muzan-vercel`); GitHub OAuth app
(user; GitHub now calls the callback "Redirect URI"); sign-in on the phone works.

**PC is paused** (user, 2026-12-10): no PC layouts or PC checks. The website still deploys on a
version bump because the phone's sign-in and sync run on it.

## Blocked on the user

Picks on the look picker page.

## How to check a build

`npm run check && npm run build && npm run build:apk`, then `npx next start -p 3123` and open
`/?sandbox=1&seed=1` (`&tab=weight`, `&open=settings`, `&reset=1`, `&theme=dark`).
Headless Edge's `--virtual-time-budget` screenshots stop before IndexedDB answers (stuck on
the splash): drive Edge over the DevTools protocol with real waits instead. Watch CI at
https://github.com/mail6heatler/GRIT/actions (no `gh` CLI on this PC; the GitHub API with the
stored git credential works).

## Decision log

Newest first. One line each. Reasons live in ARCHITECTURE and EVIDENCE.

- `2026-12-10` **APK + GitHub Releases updates** (user: "go"). Capacitor 9 around the static
  export; CI signs + releases on a version bump; in-app box downloads + opens Android's
  installer. App sign-in = browser + deep link + PKCE-style code. `/preview` removed. Vercel
  builds only on a version change, auto-assign back on. Replaces "release = promote".
- `2026-12-10` **Step 1 built.** Goal re-aims when the 14-day step average moves ≥ 1,500 steps
  (`targets.basisSteps`, EVIDENCE §3.5); NEAT baseline fractions + default steps recorded as a
  GRIT choice (§2.2). CLAUDE.md + ARCHITECTURE rewritten for Vercel + Neon and six steps.
- `2026-12-10` **Vercel + Neon instead of Supabase** (user: "yes, go"). Neon from Vercel's Storage
  tab, sign-in written in-house (GitHub OAuth + signed cookie), one generic `records` table,
  outbox sync with last-write-wins. Photo stored small in the profile row.
- `2026-12-10` **Simple plan adopted** (user: "keep it straight and plain"): Android, English UI +
  Bangla food names, 6 screens + 9 extras, no Ramadan mode. Six build steps replace Stages 0–7.
  Plan page: `artifacts/plan.html` ("GRIT simple plan"). Story, walkthrough, phone-screens and
  overview pages show the earlier scope.
- `2026-12-10` `site/` renamed `artifacts/` with a README index. "GRIT first 90 days" story page.
- `2026-12-10` No permission prompts at all: committed `.claude/settings.json` allows every tool.
- `2026-12-10` **Totally free is a hard rule:** $0 a month and no card on file anywhere. Paid AI is out.
- `2026-12-10` PC version = same Next.js app at desktop breakpoints. Phone remains the main goal.
- `2026-12-10` Git: pull, commit and push without asking (user: "don't ask for my permission").
- `2026-12-09` Online-first: cloud copy + offline phone copy (now built on Neon).
- `2026-12-05` Food logging "full database + barcode", softened by the three-tier cache.
- `2026-12-05` Adaptive TDEE needs ~21 days of real data before it switches on (now Step 4).
- `2026-12-05` Engine kept as pure functions with provenance-typed outputs.

## Housekeeping

- `git log --oneline -20` recovers session history cheaply.
- `.gitignore` excludes `node_modules/`, `.next/`, `out/`, `.env*`, `.vercel`, loose `*.png`,
  generated `public/sw.js`, keys (`*.p12`, `*.jks`, `*.keystore`), `*.apk`/`*.aab` and any
  `*.grit-export.json`. **Never commit a real data export or the signing key.**
- `.gitattributes` normalises line endings to LF. Do not remove it on Windows.
- Server secrets (`AUTH_SECRET`, GitHub client secret, `DATABASE_URL`, later the USDA key) live
  only in Vercel env vars / `.env.local`, read only by `src/server/` and route handlers.
- Release = bump `package.json` version + top entry in `src/lib/changelog.json` (a test checks
  they match). Never reuse or lower a version.
