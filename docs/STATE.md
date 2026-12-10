# STATE

The resume file. Read at the start of a session, update at the end. Keep it short —
it is cheap context, not a changelog. Git history holds the detail.

---

## Status

**0.3.6 pushed (2026-12-11): the greeting, the name on Today, and the motion pass.**
0.3.5 released green (launch screen + light/dark switch). 0.3.0 was the look-and-goals release (dumbbell icon, recomp,
pace, target weight, Hall forecast); 0.3.1–0.3.4 are update-box and layout fixes on top;
0.3.5 adds the launch screen and the light/dark switch.

**Two traps found releasing 0.3.5, both now fixed in CI and the mirror.**
1. *A failed asset upload leaves a draft release.* `gh release create` makes the release a
   draft, uploads, then publishes. 0.3.5's upload dropped, so gh exited 1 and left a draft:
   no tag, invisible on the releases page, but `gh release view` finds it. The next run
   therefore decided the version was already out, skipped everything in 7 seconds and went
   **green while publishing nothing**. CI now asks `--json isDraft`, deletes a draft and
   builds anyway, and retries publishing three times.
2. *The mirror served a stale answer.* `/api/release` had `stale-while-revalidate=86400`,
   so Vercel's edge kept saying "latest is 0.3.4" (`X-Vercel-Cache: HIT, Age: 248`) long
   after 0.3.5 was out, and every phone believed it. Now 120s fresh / 60s stale. **A cache
   meant to protect GitHub's allowance must never hide a release that is already out.**
   Force a website deploy without a release with `[deploy]` in the commit message; that
   also clears the edge cache.

Also: **GitHub serves Actions logs only to signed-in users.** With no `gh` on this PC, the
only readable signal from outside is the run page's annotations, so CI steps that can fail
should echo `::error::` with the reason. Run pages and `releases.atom` on github.com are
not under the API's 60/hour cap; `api.github.com` is, and that cap is shared with the phone.

**Identity and motion (0.3.6).** The app never said its own name between the launch screen
and Settings, and never addressed its one user — that was why it read as a web page. The
dumbbell and GRIT now share Today's date line (no extra height), the heading is
`greeting()` + `firstName()` from `src/lib/dates.ts`, and "Today" is gone (the tab bar
already says it). Motion: `.booted .stagger > *` in globals.css rises the cards 50ms apart;
the `booted` class is added in `App.tsx` as the launch screen starts to fade, because the
app mounts behind it and the entrance would otherwise play unseen. Press feedback on
Button/Chip/Card, `Bar` fills from 0 like `Ring`, the chosen tab icon lifts.
`prefers-reduced-motion` already blanket-disables animation; checked the cards are then
fully visible rather than stuck on the entrance's first frame.

**Launch screen + theme (0.3.5).** Opening GRIT flipped from Android's teal start screen to
a near-white page with a small logo, then the app — that flip was the reported "glitch".
`src/components/Launch.tsx` now matches the native start screen exactly (teal, mark dead
centre at 150dp, GRIT + "Lift. Log. Repeat." hung below so the logo does not move), is in
the server-rendered HTML, and fades after 750 + 300 ms. Android gets its own
`drawable-xxxhdpi/splash_icon.png` (art 0.52) so its circular mask cannot clip it.
`src/lib/theme.ts` holds the system/light/dark choice; a script in `layout.tsx`'s head pins
`data-theme` before the first paint (in React it flashes the phone's theme first). Settings
→ **Look**. Still following the phone: the Android **status bar** — matching it needs
`@capacitor/status-bar`, deliberately not added yet (new native dep, only CI can build it).
v0.3.0, v0.3.1 and v0.3.2 released green.

**Why the phone saw no update box — found, 2026-12-10.** GitHub caps unauthenticated
api.github.com calls at **60 an hour per IP address**, shared by every device on the WiFi.
This PC's own diagnostics spent the whole budget (`X-RateLimit-Remaining: 0`), so the
phone's check got a 403, and a failed automatic check was silent: no box, no message, and
nothing again for six hours. Nothing was wrong with the releases. 0.3.4 fixes it:
`/api/release` on the website mirrors the newest release (CDN-cached 5 min, CORS for
`https://localhost`, optional `GITHUB_TOKEN`), `findUpdate` asks that first and falls back
to api.github.com, a failed check retries at 90s × n up to 4 times, and Settings shows the
failure in red. **Never diagnose this by curling api.github.com from the user's network** —
it causes the bug. Use the mirror, or `gh` (not installed on the ACER PC).

- Phone: install the APK from https://github.com/mail6heatler/GRIT/releases (latest).
  Later versions arrive as an update box in the app (notes + one tap + Android's "Update?").
- Website https://grit-pink.vercel.app: the phone's API (sign-in, sync). PC use is paused.
- Functions in `sin1` (Singapore). Neon should be Singapore too.
- Built: Setup, Today, weigh-ins, typed steps, GitHub sign-in (web + app), cloud copy (Neon),
  update box (APK) / update bar (website), CI that builds + signs + releases the APK.
- `npm run check` = typecheck + lint + **78 tests**, all pass; `npm run build` passes.
  Gradle runs only in CI (no JDK / Android SDK on either PC).
- **`npm run build:apk` would not run on the ACER PC**: it parks `src/app/api` with a rename,
  and the editor's tsserver holds a handle on the folder, so Windows refuses with EPERM. Close
  the editor, or let CI do it. Nothing is left parked when it fails.
- Seen on the real phone: install, in-app update, GitHub sign-in from the app.

Repo: https://github.com/mail6heatler/GRIT — `main`. Plan page: `artifacts/plan.html`.

## Next action

1. **Get 0.3.6 onto the phone.** Versions up to 0.3.3 carry the rate-limit bug, so the box may
   still not appear by itself on those: install the APK from
   https://github.com/mail6heatler/GRIT/releases once, by hand, and updates look after
   themselves from then on. Settings → *Check for updates* forces a check and now names the
   reason when it fails. The launcher icon changes with 0.3.0.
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

Nothing. For **Step 2: Workout** it would help to know which days of the week suit training and
whether the gym has a rack or a Smith machine, but setup already asks for both, so it is not a block.

Still unanswered, and worth a sentence when it next comes up: “duble” was read as **dumbbell**
(G3 on the picker). If it meant the crossed **fork and dumbbell** (G5), say so and the icon swaps
in one version bump — `scripts/make-icons.mjs` and `src/components/Logo.tsx` are the only two files.

## How to check a build

`npm run check && npm run build && npm run build:apk`, then `npx next start -p 3123` and open
`/?sandbox=1&seed=1` (`&tab=weight`, `&open=settings`, `&reset=1`, `&theme=dark`).
Headless Edge's `--virtual-time-budget` screenshots stop before IndexedDB answers (stuck on
the splash): drive Edge over the DevTools protocol with real waits instead. Watch CI at
https://github.com/mail6heatler/GRIT/actions (no `gh` CLI on this PC; the GitHub API with the
stored git credential works).

## Decision log

Newest first. One line each. Reasons live in ARCHITECTURE and EVIDENCE.

- `2026-12-10` **Settings' version box folds, closed by default** (user, who meant this box rather
  than the floating update card in 0.3.2). Chevron toggles it, `grit:whatsNewOpen` remembers it,
  and the version line plus a full-width *Check for updates* stay visible either way — the button
  used to sit beside the version text and wrap into a mess on a phone. The Today ring also grew to
  124 px with the label inset past the stroke, because a four-digit kcal number touched it.
- `2026-12-10` **The update box can be made small, and goes away for good once you are current**
  (user). A − button shrinks it to a pill above the tab bar; the choice is remembered per version
  in `grit:updateMinimised`, so a reopen does not blow it back up, while *Later* still hides it for
  24 h. When a check finds nothing newer the box is cleared rather than left sitting there, and
  reopening while stuck on “Waiting for Android” forces a check whatever the 5-minute clock says,
  so backing out of Android's installer no longer freezes the card. `appUpdate.test.ts` pins the
  rule itself: equal, older, draft, pre-release, no APK, or an APK hosted off GitHub all offer
  nothing, and a GitHub error throws rather than claiming you are up to date.
- `2026-12-10` **Reopening the app checks for updates again after 5 minutes, not 60.** Android
  keeps the WebView alive, so reopening rarely remounts `AppUpdate` and its 2.5-second first
  check never runs twice. With the old hour-long gate a release could land and stay invisible
  for an hour of reopening the app — reported as "not getting the update notification", and
  indistinguishable from a broken updater. Capacitor's `appStateChange` now backs up
  `visibilitychange`, which Android does not always fire.
- `2026-12-10` **0.3.0, the look-and-goals release** (user: "i like the duble logo and the rest you
  go with all in compacts and release a new version"). Logo = the dumbbell (G3 on the look picker),
  drawn once in `scripts/make-icons.mjs` (a dependency-free PNG rasteriser) and by hand in
  `Logo.tsx`; run the script after changing either. "Compact" read as: setup stays **one screen**
  with the plan live at the top and updating on every tap, rather than an 8-screen wizard — so the
  picker's F2-compact, not F1. The other 29 questions were not added; the screen asks what the
  formulas actually need.
- `2026-12-10` **Recomp, pace and the forecast** (EVIDENCE §4.4, new). Recomp = maintenance −5% with
  protein at 2.2 g/kg. Pace offers §4.2's whole range (loss 0.5 / 0.75 / 1.0 %bw/wk, gain 10 / 15 /
  20% surplus) but **defaults to gentle**: steady puts a sedentary 80 kg beginner under his REE, and
  a default that trips the rule-9 floor on every first run teaches people to ignore it. Target weight
  drives `engine/forecast.ts`, which is Hall (plateau at Δintake/22 kg, half the change in year one)
  and reports a ±25% week range, never a date — and says plainly when a target is past the plateau.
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
