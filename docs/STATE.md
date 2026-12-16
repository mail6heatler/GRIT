# STATE

The resume file. Read at the start of a session, update at the end. Keep it short —
it is cheap context, not a changelog. Git history holds the detail.

---

## Status

**0.5.1 built (2026-12-17): Your data — copy it out, put it back.** Settings → **Your data**
has *Copy my data* (every row of the eight synced tables as one JSON blob, on the clipboard,
with a count of what is in it) and *Put a copy back* (paste → replaces the phone's copy).
`src/lib/backup.ts`, 15 tests. This ships **ahead of the Apex migration below**, because the
data is on the phone: the button has to be in the user's hands before anything replaces the
app. **Restored rows are stamped `updatedAt: now`** on purpose, so a restore wins
last-write-wins and reaches Neon instead of being overwritten by the cloud copy.
`exportAll`/`importAll` are **not covered by automation** — vitest runs in node with no
IndexedDB, and installing `fake-indexeddb` was blocked on this PC. The export reports its own
row counts in the UI, which is the check that matters; the restore half should be tried once
on the phone (copy, put it straight back, confirm the numbers do not move).

**The user has decided to replace GRIT's app with Apex** (`https://github.com/mail6heatler/apex`,
2026-12-17), keeping GRIT's shell: app id, signing key, CI, release-by-version-bump, the
Vercel release mirror and the $0 rule. See **Next action** and the decision log entry.

**0.5.0 built (2026-12-14): Step 3a, Food — plan + tick. Workout is parked.**
The user changed direction (2026-12-14): Workout shows **Coming soon**, Food comes first,
built from their own meal-plan page (https://claude.ai/artifact/WZ4wLQHPKaaPM8nDP5NR9K,
"Recomp meal plan": 7 Bangladeshi menus, no fish, 5 meals in a 1 PM – midnight window).
User's choices: keep the app, **plan with tick**, **GRIT's targets** (not the page's
2,207 kcal). The fasting window was not confirmed; it starts at the page's 1 PM – 12 AM
and is editable in Settings → Meal times. **Ask the user if that window is right.**

**What 3a ships.** Food tab: Sat–Fri week strip with Bangla day names and a dot per day,
kcal ring + P/C/F bars, the day's menu (`mealPlan.ts`) fitted to the day's target by the
engine balancer, five meal cards placed by `meals.ts` around the gym session, **Ate this**
(one tap logs the planned meal), *Something else* (search 42 bundled foods in English,
Bangla or transliteration, with amount steppers), tap an entry to change or remove it,
*Untick*, *Copy yesterday*, and a This-week list. Today: Eaten and Protein are real, and a
**Next meal** card with **Ate it** replaced the Training card — a planned day is five taps.
Past days can be ticked; future days show the plan only.

**New code.** `engine/nutrition.ts` (macros, rescale-from-snapshot, intake ±20%, day
verdict, `balanceAmounts`), `foods.ts`, `meals.ts`, `mealPlan.ts`, `Food.tsx`,
`FoodSheets.tsx`. Dexie **v3** adds `foodEntries` (synced; server table list widened);
`profile.meals` holds meal times, and `saveSetup` keeps it. The plan itself is never
stored. EVIDENCE **§12.1** records the food sources (usda / label / estimate per row), the
±20% band and the ±10% "on target" rule. `npm run check` = **206 tests** (was 159).

**Workout is parked, not deleted.** `Workout.tsx`, `WorkoutSheets.tsx`, the exercise
library, the tables and every logged session are intact; `App.tsx` renders a Placeholder
for the tab and the RestPill and workout sheets are unmounted. Past sessions still count in
Today's burn. Bringing it back = restoring those lines in `App.tsx` and Today's card.

**0.4.0 (2026-12-12) was Step 2, Workout**: live sessions, 45 lifts + 21 sports bundled,
RIR, rest timer, plates, quoted compendium METs, hard sets per muscle, e1RM; `strength.ts`
and `plates.ts` in the engine; EVIDENCE §7.7 holds its judgement calls.

**Tests on this PC (Node 26):** writing files and then starting vitest can fail every file
with `TypeError: Cannot read properties of undefined (reading 'config')`. It is transient:
run it again (2026-12-14 it took a few runs). `npx vitest run --pool=vmThreads` passes
straight away. Also on 2026-12-14 this PC's `node_modules` was missing packages after the
pull; `npm ci` fixed it (6 min).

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

**The open, finished in 0.3.7** (user: "a flick while opening the app… stay there 2–3 seconds…
smooth like butter"). The flick had **three** causes, all now closed. (1) The launch screen faded on a
750 ms timer while `Main` rendered a *second* `<Launch/>` at full strength until Dexie answered, then
cut hard to the app. `App.tsx` now has one gate — held 2400 ms **and** data **and** `document.fonts.ready`
(1500 ms cap) — and fades once over 450 ms; `Main` reports readiness through `onReady` and renders
`null` until then. A tap anywhere skips the hold (never the loading), so rule 11 is safe. (2) A white
frame: `AppTheme.NoActionBar` set `android:background`, which is not the window background, so
AppCompat's white showed before the WebView painted. Now `android:windowBackground` =
`@drawable/splash` **and** `android.backgroundColor` in `capacitor.config.ts`. (3) Android 12+ zoomed
its own splash icon away while GRIT's identical one sat still: `MainActivity` removes the system
splash with no exit animation. The launch screen itself now reveals its words after the logo (the
logo stays frame-one identical to Android's), which also hides the display font swapping in.
**Status bar**: `ShellPlugin.java` + `src/lib/shell.ts` + `useStatusBar` colour the bar icons —
light over the teal, then with the theme. That closes 0.3.5's "needs `@capacitor/status-bar`" note;
it needed three lines of androidx, not a plugin. Also 0.3.7: `CountUp`, a tab cross-fade, swipe-down
on sheets, `navigator.vibrate(10)` on presses (VIBRATE permission; Settings → Look → Buzz on tap),
the day line under the greeting (`dayNumber`/`streakOf`/`dayLine` in dates.ts, `readLoggedDays`),
and every heading sized in `clamp()` so a long name or weekday cannot be cut — the greeting wraps to
two lines and the offline chip no longer shares its row.

**Identity and motion (0.3.6).** The dumbbell and GRIT share Today's date line, the heading is
`greeting()` + `firstName()`, and "Today" is gone (the tab bar says it). `.booted .stagger > *` in
globals.css rises the cards 50 ms apart; `booted` lands as the launch screen starts to fade, because
the app mounts behind it. Everything animates *in* from a `from` frame, so `prefers-reduced-motion`
(a blanket `animation: none`) leaves every screen complete rather than stuck on frame one.

**Launch screen + theme (0.3.5).** Opening GRIT flipped from Android's teal start screen to
a near-white page with a small logo, then the app — that flip was the reported "glitch".
`src/components/Launch.tsx` now matches the native start screen exactly (teal, mark dead
centre at 150dp, GRIT + "Lift. Log. Repeat." hung below so the logo does not move), is in
the server-rendered HTML, and fades after 750 + 300 ms. Android gets its own
`drawable-xxxhdpi/splash_icon.png` (art 0.52) so its circular mask cannot clip it.
`src/lib/theme.ts` holds the system/light/dark choice; a script in `layout.tsx`'s head pins
`data-theme` before the first paint (in React it flashes the phone's theme first). Settings
→ **Look**. v0.3.0, v0.3.1 and v0.3.2 released green.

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
- Built: Setup, Today, weigh-ins, typed steps, **Food 3a (plan + tick)**, Workout (parked),
  GitHub sign-in (web +
  app), cloud copy (Neon), update box (APK) / update bar (website), CI that builds + signs
  + releases the APK.
- `npm run check` = typecheck + lint + **206 tests**, all pass; `npm run build` passes.
  Gradle runs only in CI (no JDK / Android SDK on either PC).
- **`npm run build:apk` sometimes refuses on the ACER PC**: it parks `src/app/api` with a rename,
  and the editor's tsserver can hold a handle on the folder, so Windows answers EPERM. It ran fine
  on 2026-12-11. If it refuses, close the editor or let CI do it; nothing is left parked either way.
- Seen on the real phone: install, in-app update, GitHub sign-in from the app.

Repo: https://github.com/mail6heatler/GRIT — `main`. Plan page: `artifacts/plan.html`.

## Next action

**The Apex migration. Branch `apex` holds steps 2–5, built and checked 2026-12-17.**
Steps 3b/3c below are superseded unless the user reverses.

**Built on the branch** (`npm run check` = 258 tests, `npm run build`, `npm run build:apk`
and a real headless render all pass): `phone/index.html` is the app, renamed GRIT
throughout; `scripts/build-phone.mjs` packs it into `www/` with Vue, GSAP, confetti and the
three Bengali font families copied in locally; `build:apk` is now build-phone + `cap sync`
(no Next export, no parking — **the EPERM problem on the ACER PC is gone with it**);
`capacitor.config.ts` points at `www`. The updater is ported in full (mirror first, then
api.github.com, 90s × n retries up to 4, visible failure in Settings → About GRIT, a manual
*Check for updates*, minimise-to-pill remembered per version, *Later* for 24 h, recheck on
resume after 5 min and whenever it is stuck on "Waiting for Android"). The rules that decide
whether a release is offered live in **`phone/update-rules.js`**, inlined into the page at
build time and tested in `src/lib/phoneUpdate.test.ts` (17 tests) — one source, so the page
and the tests cannot drift. **`phone/grit-import.js`** converts a 0.5.1 backup into the new
app's shape (20 tests): profile, newest target, eating window, training days, weigh-ins onto
their days, and every food entry as an *extra* carrying the macros exactly as snapshotted
(rule 5) — extras always count as eaten, so totals, dots and streaks come out right. Food is
**not** filed into meal roles on purpose: GRIT's slots and this app's roles are different
sets and guessing would silently misfile history. Gym sessions are not imported (no gym
screen) and the import says how many it left behind. Paste either backup into Settings →
Data → Restore; it recognises which it has by the `app: "GRIT"` marker. The launch screen is
rebuilt as `#boot`: the same teal and the same centred mark as `drawable/splash.xml`, held
2400 ms, faded once over 450 ms, tap to skip — so the app still opens the way 0.3.7 left it.
Status-bar icons follow the phone's light/dark setting through `GritShell`.

**More is known about the `config` flake, but it is not cured.** `npm run check` failing
every test file with `TypeError: Cannot read properties of undefined (reading 'config')` — on
files with nothing to do with the change — behaves like this on the ACER PC:

- It fires on the **first run after any file is written**, a markdown edit included, and
  passes on the next run with nothing else changed. That part matches the original reading.
- With the built `www/` folder present it fired on **four runs in a row**; moving `www/`
  aside made it pass first time. So a second HTML entry in the repo makes it far worse, and
  the Next export's `out/index.html` would have done the same before now.
- `vitest.config.mts` therefore scopes Vite's pre-bundle scan with
  `optimizeDeps.entries: ["src/**/*.{ts,tsx}"]` and excludes `www/**`. That took it back to
  "fails once after an edit", which is liveable but still there.

**So: run it twice before believing it, and do not go hunting for a circular import.**
`npx vitest run --pool=vmThreads` still passes first time, every time, and is the quickest
way to tell a real failure from this one. CI has never hit it: it runs `npm test` on a clean
`npm ci` before anything builds `www/`.

Also: **`npm ci` cannot run on the ACER PC while the editor is open** — Windows file locks,
`EPERM`, and it has already deleted part of `node_modules` by then. `rm
node_modules/.package-lock.json && npm install` repairs the tree in place instead.

**Still to do:**

1. **Get 0.5.1 on the phone and take a backup.** Then the user taps *Copy my data* and keeps
   the text. **Nothing merges to main until that text exists** — 1.0.0 is what replaces the
   app, and the phone's IndexedDB is the only copy of the old log.
2. **Merge `apex` to main as 1.0.0** once the backup exists: bump the version, add the
   changelog entry, push. CI signs and releases; versionCode 10000 installs over 0.5.1 (501),
   and the same key means it installs straight over the top. **A branch push releases
   nothing** — CI publishes only from `main`, so the branch can sit as long as it needs to.
3. Optional, if the user would rather try it first: build it under
   `io.github.mail6heatler.grit.next` so it installs *beside* GRIT instead of over it. The
   working app then keeps running and keeps updating while both are on the phone. A trial
   build cannot update itself, which does not matter for a trial.

**Two Apex features do not work in an APK**, and the user knows. Apex was
born as a Claude artifact and both depend on `window.claude`, which a Capacitor WebView has not
got: (a) **"✨ Estimate with Claude"**, the food text parser — `aiOn` is gated on
`window.claude.use('sample')`, so the tab is simply absent; making it work needs a paid LLM
key, which the **$0 rule forbids** without asking. (b) **"☁️ Synced to your Claude account"** —
`dbCol` stays null, so Settings reads "💾 Saved in this browser only". That second one GRIT can
genuinely fix: re-point it at GRIT's existing `/api/sync` + Neon, which is free and already
built.

**What the swap costs**, decided and accepted by the user. The engine and its tests stop
being reachable from the app (the 258 that pass on the branch cover the website, the backup
and the two new phone modules, not the phone's own arithmetic, which is inline in the page);
Dexie + the Neon cloud copy + GitHub sign-in become dead weight — the phone is the only copy
and *Copy my data* is the only backup; `Figure` provenance (rule 4) and append-only targets
(rule 6) go; and **rule 2 is
already broken in Apex's math** — its estimate is `bmr × (1.2 + 0.075 × gymDays)`, a PAL
multiplier, where GRIT is component-model-only. It does not double-count today (Apex prices no
workouts in METs) but it would the day Workout returns. Its recomp −5% and ~2 g/kg protein do
match EVIDENCE §4.4.

*Superseded by the migration, kept in case the user reverses:*
3b **online food** — Open Food Facts (Bangladesh first) + USDA through a server route, barcode,
first use written into Tier 1 (ARCHITECTURE §5). 3c **my dishes** — save a meal once, let a
changed meal become that weekday's plan. Also: cross-check the `estimate` rows of `foods.ts`
against the Bangladesh FCT 2013 (§12.1).

Before 2027, either way: free Google "limited distribution" developer account; register app id
`io.github.mail6heatler.grit` + key SHA-256 (in ARCHITECTURE §6).

**Deliberately not built in 3a:** the page's auto-balance button (the plan is already fitted
to the target; a tracker records what you ate rather than re-planning it), the bazar list,
food rules, and confetti. Online search, barcode and dishes are 3b/3c.

**Deliberately not built in Step 2**, so it is a decision and not an oversight: workout
templates / saved routines (the picker's most-used-first ordering and the next-set
suggestion cover most of it), supersets, and per-exercise progress graphs — those belong
with the other graphs in Step 5.

Done 2026-12-10: Neon (`grit-db`, Singapore, free, created by Claude via the Vercel CLI already
logged in on this PC: `npx vercel integration add neon … --billing-plan free_v3 -e production`
from a folder linked with `vercel link --project grit --scope muzan-vercel`); GitHub OAuth app
(user; GitHub now calls the callback "Redirect URI"); sign-in on the phone works.

**PC is paused** (user, 2026-12-10): no PC layouts or PC checks. The website still deploys on a
version bump because the phone's sign-in and sync run on it.

## Blocked on the user

Nothing blocks. Open question for the user: is the eating window really 1 PM – 12 AM, and which
days do they train? Both have working defaults and are editable in Settings → Meal times.

Still unanswered, and worth a sentence when it next comes up: “duble” was read as **dumbbell**
(G3 on the picker). If it meant the crossed **fork and dumbbell** (G5), say so and the icon swaps
in one version bump — `scripts/make-icons.mjs` and `src/components/Logo.tsx` are the only two files.

## How to check a build

`npm run check && npm run build && npm run build:apk`.

**The phone app** (branch `apex`) is `www/index.html` after `npm run build:phone`, and it can
be opened straight off disk — it uses localStorage, not IndexedDB, and every path in it is
relative:

```
msedge --headless=new --disable-gpu --allow-file-access-from-files \
       --virtual-time-budget=12000 --dump-dom "file:///E:/Grit/www/index.html"
```

A budget under ~2.4 s shows the launch screen; above it, the dashboard. `id="boot"` gone and
`class="wrap dash"` present means it mounted. Two checks worth keeping: the inline script
should pass `node --check` after extraction, and `www/index.html` should contain no
`@inject`, no `cdn.jsdelivr` and no `fonts.googleapis` (the offline rule).

**The website** is still the Next app: `npx next start -p 3123`, then `/?sandbox=1&seed=1`
(`&tab=weight`, `&open=settings`, `&reset=1`, `&theme=dark`). Its screens wait on IndexedDB,
so headless `--virtual-time-budget` stops on the splash — drive Edge over the DevTools
protocol with real waits for those. Watch CI at
https://github.com/mail6heatler/GRIT/actions (no `gh` CLI on this PC; the GitHub API with the
stored git credential works).

## Decision log

Newest first. One line each. Reasons live in ARCHITECTURE and EVIDENCE.

- `2026-12-17` **GRIT's app is being replaced by Apex, keeping GRIT's shell** (user: "just
  replace the app, other things like the update function … and your rules remain same", then
  picked *Apex as-is* over *Apex's screens on GRIT's engine* once the cost was laid out). What
  stays: app id, signing key, CI, release-by-version-bump, the Vercel release mirror, $0,
  offline-first. What goes: the engine, 221 tests, Dexie, the Neon copy, `Figure` provenance,
  append-only targets. The deciding fact is that **"the update function works like before" is
  a port, not a copy** — Apex's own updater is the silent-failure bug GRIT already paid for.
- `2026-12-17` **A backup button ships before the migration, not with it** (0.5.1). The data
  lives on the phone, so an export written after the swap is an export of nothing. A restore
  stamps `updatedAt: now` so it wins last-write-wins; without that the cloud copy would
  quietly undo it.

- `2026-12-14` **Food before Workout; Step 3a built** (user: "make the workout section coming
  soon… we will work on food… keep the app, plan with tick, use GRIT targets, go"). The plan
  is rebuilt from the bundled menu and the day's target on every read rather than stored, so
  a goal change moves the plan with nothing to migrate; only what was eaten is stored, with
  its own macros (rule 5). Ticking from Today keeps a planned day to five taps (rule 11).
  Workout is parked with its code and data kept.
- `2026-12-12` **Step 2 built: Workout** (user: "yes start step 2"). Library bundled as data
  rather than seeded into the database, so it needs no migration and no network. Cardio METs
  are **quoted with compendium codes**, and an activity with no published cost is left out
  rather than guessed — swimming and outdoor cycling were added only after reading their
  tables. Progression is plain double progression because the user is a beginner, and a
  novice's reported RIR is read one rep closer to failure (§7.4), which makes both the 1RM
  estimate and the load jump conservative. An exercise you have actually logged is never
  hidden by the equipment filter: the Setup answer is a sketch, the history is fact.

- `2026-12-11` **The opening is a screen you read, not a flash** (user: "go with all of it, 2.4s is
  fine"). 2400 ms hold, one gate, one fade, tap to skip; the three flicker causes above. With it:
  count-up numbers, tab cross-fade, swipe-down sheets, buzz on tap, status-bar icons, the day line,
  and `clamp()` headings so nothing is cut on a 320 px phone.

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
