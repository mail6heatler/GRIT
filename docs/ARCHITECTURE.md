# GRIT — Architecture

**Re-locked 2026-12-10 for the simple plan** (`artifacts/plan.html`). One user, Android
first, $0 a month with no card. Works offline; a cloud copy keeps phone and PC in step.
Science and formulas live in `docs/EVIDENCE.md`; this file is how they get implemented.

---

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15, App Router, TypeScript strict | Route handlers give sign-in and sync without a server to run |
| Styling | Tailwind CSS v4 + CSS variables, `light-dark()` | Teal + turmeric, light and dark, no component library |
| Phone copy | **Dexie 4** (IndexedDB) + `useLiveQuery` | Every screen reads it, so the app is instant and works at zero signal |
| Cloud copy | **Neon Postgres**, free plan, created from Vercel → Storage | 1 GB free. Vercel has had no database of its own since Dec 2024. Sleeps after 5 idle minutes, wakes on the next request |
| Sign-in | GitHub OAuth, written in `src/server/` | One user; an HMAC-signed cookie, no auth library, no passwords |
| UI state | Zustand | Only ephemeral state: tab, sheet, overlay, online, sync status |
| PWA / SW | **Serwist** | Offline shell + the update bar (§6) |
| Charts | Recharts | From Step 4 |
| Dates | date-fns | §4.3 |
| Tests | Vitest + GitHub Actions CI | Engine tested against textbook values; CI runs typecheck, lint, test, build |
| Hosting | Vercel Hobby, functions in `sin1` | The website (PC) + the `/api` both builds call. Deploys only on a version bump (§6) |
| Android | **Capacitor 9**, APK from GitHub Actions | The static export runs inside the app, so it opens offline. No Play Store; self-updates from GitHub Releases (§6) |

**Non-goals:** no multi-user, no analytics, no telemetry, no paid API, no AI.

---

## 2. Code layout

```
src/lib/engine/     pure formulas, the only place math lives (rule 10). index.ts re-exports.
src/lib/            client: db.ts (Dexie), repo.ts (every read/write), sync.ts, store.ts,
                    api.ts (same call from web or app), nativeAuth.ts, appUpdate.ts,
                    releaseNotes.ts, changelog.json, mode.ts, dates.ts, sample.ts,
                    exercises.ts (the bundled exercise library: data, not formulas),
                    foods.ts (the bundled Bangladesh food table), mealPlan.ts (the week's
                    menu, fitted to targets), meals.ts (eating window, meal times, Sat–Fri week)
src/server/         server-only: session.ts (cookie/Bearer, app codes), appReturn.ts, db.ts (Neon)
src/app/api/        auth/login · auth/callback · auth/exchange · auth/me · sync · version
src/middleware.ts   CORS for the app's origin https://localhost on /api
src/app/sw.ts       service worker source, website only (built to public/sw.js, gitignored)
src/components/     screens: Setup, Today, Food (+ FoodSheets), Workout (+ WorkoutSheets, parked),
                    WeightTab, Settings,
                    Sheets, TabBar, AppUpdate (Android), UpdateBar (website)
android/            Capacitor project. Own code: ApkUpdaterPlugin.java, MainActivity.java,
                    manifest (deep link, install permission), build.gradle (version, signing)
scripts/            build-apk.mjs · release-notes.mjs · vercel-ignore-build.mjs
```

**The two builds.** `npm run build` = website on Vercel (server routes, middleware, service
worker). `npm run build:apk` = static export into `out/` → `cap sync android`; the script
parks `src/app/api`, `src/middleware.ts` and `src/app/manifest.ts` during the export. In the
app, `api()` calls `https://grit-pink.vercel.app/api/…` with a Bearer token.

**Sign-in from the app** (`nativeAuth.ts`): PKCE-style. The app keeps a random verifier and
opens `/api/auth/login?app=1&challenge=sha256(verifier)` in the phone's browser. The callback
page jumps back to `io.github.mail6heatler.grit://auth?code=…` (a signed, 2-minute code bound to
the challenge; a button covers browsers that block the jump). `POST /api/auth/exchange`
{code, verifier} returns the session token. A caught link is useless without the verifier.

---

## 3. Phone copy ↔ cloud copy

**Writes:** `repo.ts → writeRows()` stamps `updatedAt`, writes Dexie, and appends
`{tbl, key}` to `outbox` in one transaction, then asks for a sync (debounced 1.5 s).
Deletes are soft (`deleted: true`), so they sync like any other change.

**Sync round** (`sync.ts`, POST `/api/sync`): send up to 300 outbox rows + a cursor;
the server upserts into one table and returns everything newer than the cursor.

```sql
records(owner, tbl, key, data jsonb, updated_at bigint, deleted bool, seq bigint)
  PRIMARY KEY (owner, tbl, key); index (owner, seq); seq from a sequence
```

- Upsert keeps the row with the larger `updated_at` (last write wins). One user on two
  devices makes conflicts rare; the loser is a whole row, never a merged half.
- Pull uses `seq > cursor`, so a device that was offline for a week catches up in pages.
- Triggers: on save, on app open, on visibility, every 5 min, on coming back online.
  Skipped when offline, signed out, or in sandbox mode. 401 → "signed out", 503 → "cloud not set up".
- Server limits: known tables only, ≤ 500 changes a call, ≤ 200 KB a row.

**Synced tables:** `profile`, `bodyLog`, `dailyLog`, `targets`, `exercises`,
`workoutSessions`, `setLogs`. Later steps add their own tables to `SYNCED_TABLES` +
`KEY_FIELD`; the server route needs only its table list.

**Photo:** shrunk to a 256 px JPEG in the browser and stored in `profile.photo` (about
20 KB). No blob storage.

---

## 4. Data model (Dexie schema v1, grows per step)

```ts
profile    // "me": name, photo?, sex, ageYears + ageAsOf, heightCm, goal, dayActivity,
           //   equipment[], gymDaysPerWeek, createdAt
bodyLog    // date(PK), weightKg
dailyLog   // date(PK), steps?, stepsSource 'typed'|'health-connect'
targets    // id, effectiveFrom, kcal, proteinG, fatG, carbG, source, basisKg, basisSteps?,
           //   rationale, citeRefs[], flags[], createdAt
exercises  // id, …Movement: only what the user added. The library is bundled, not stored
workoutSessions // id, date, startedAt, endedAt?, minutes?, met?, bodyKg?, kcal?, note?
setLogs    // id, sessionId, date, exerciseId, exerciseName, kind, order, primary[],
           //   secondary[], compound?, weightKg?, reps?, seconds?, rir?,
           //   minutes?, met?, effortLabel?, stepsCovered?, kcal?, cite?
outbox     // ++seq, tbl, key          (phone only)
meta       // key → value: sync cursor (phone only)
```

Dexie schema **v2** adds the three workout tables, **v3** (0.5.0) adds `foodEntries`
(`id, date`); each earlier declaration stays so a phone that has been away upgrades
through it.

```ts
foodEntries // id, date, slot ('b'|'pre'|'post'|'d'|'n'), foodId, name, nameBn?, amount, unit,
            //   macrosSnapshot {kcal, proteinG, carbG, fatG}, fromPlan, order, createdAt
profile.meals? // MealTimes: eatFrom, eatUntil, gymAt, gymMinutes, trainingDays (0 = Sat)
```

**The plan is not stored.** `planFor(weekday, target)` rebuilds a day from the bundled
menu and the target in force, deterministically, so there is nothing to migrate when the
goal moves. Only what was eaten is stored, and it carries its own macros (§4.1).
A food entry's amount is edited by rescaling its snapshot, never by re-reading the table.

Planned: Step 3b/3c custom `foods` and `recipes` · Step 4 `tdeeEstimates`.

Every synced row carries `updatedAt` (epoch ms) and optional `deleted`.

### 4.1 `macrosSnapshot` is denormalised on purpose
A food entry stores the macros **as computed at log time**. If a food's protein value
is fixed later, history must not rewrite itself (rule 5).

A `setLog` copies in the exercise's **name and muscles**, and a `workoutSession` its
**body weight and kcal**, for the same reason: renaming a movement or stepping on the
scale next month must not re-write a workout you already did.

### 4.2 `targets` is append-only, effective-dated
Never mutate a row (rule 6). A new row is appended, with its plain-English rationale,
when Setup changes, when weight moves > 1.5 kg from `basisKg` (EVIDENCE §1.3), or when
the 14-day step average moves ≥ 1,500 steps from `basisSteps` (§3.5).

### 4.3 Dates: `YYYY-MM-DD` local strings for day-keyed data
`bodyLog`, `dailyLog`, `foodEntries.date` use a local-date string (rule 7). An 11 pm
meal must not land on tomorrow. Only true instants use epoch ms.

---

## 5. Food: three tiers (Step 3)

```
Tier 0 — INSTANT, OFFLINE   recents, favourites, my dishes, quick-add   ← opens by default
Tier 1 — OFFLINE            Bangladesh food table (bundled) + every food ever logged
Tier 2 — NEEDS NETWORK      Open Food Facts (Bangladesh first) + USDA search, barcode
                            → first use writes the food into Tier 1 forever
```

**Built first (3a, 0.5.0): the plan with a tick.** The Food tab shows the day's five
meals from the user's 7-day menu, fitted to the day's target (EVIDENCE §12.1). "Ate this"
logs a meal in one tap; Today offers the next meal with the same button, so a planned day
is five taps. "Something else" opens Tier 1. The eating window and training days place the
meals (`meals.ts`); a window that crosses midnight keeps its late meal on the day it began.

Your diet is finite: after ~2 weeks Tier 0–1 cover 90%+ of logging. Barcode scans with
no signal are saved as `pending` and filled in on reconnect. The USDA key lives in a
server route (`/api/usda/search`), never the client bundle. Saved dishes ("ma's dal,
1 bowl") are a first-week feature: home cooking is the Bangladeshi diet.

---

## 6. Releases and updates

**A release is a version bump.** Raise `package.json` `version` and add the matching entry
at the top of `src/lib/changelog.json` (`new` / `changed` / `removed` / `fixed`). A test
fails if the two disagree. Push to `main`, then:

| Who | What happens |
|---|---|
| GitHub Actions `check` | typecheck, lint, test, web build (every push) |
| GitHub Actions `android` | Only if release `vX.Y.Z` does not exist yet: `build:apk` → Gradle `assembleRelease`, signed with the key from secrets `ANDROID_KEYSTORE_BASE64` / `ANDROID_KEYSTORE_PASSWORD` → GitHub Release `vX.Y.Z` with `grit-X.Y.Z.apk` and the notes (`scripts/release-notes.mjs`) |
| Vercel | `scripts/vercel-ignore-build.mjs`: builds only when the live `/api/version` differs from `package.json`, or the commit message has `[deploy]`. Auto-assign is on, so a build goes straight to `grit-pink.vercel.app` |

versionCode = major·10000 + minor·100 + patch (`android/app/build.gradle` reads
`package.json`). Never reuse or lower a version.

**Android update box** (`AppUpdate.tsx`, `appUpdate.ts`): checks
`api.github.com/repos/mail6heatler/GRIT/releases/latest` 2.5 s after open, every 6 h, and on
return if the last check is over 1 h old (60 unauthenticated calls/hour is plenty). A newer
version with an `.apk` asset shows the box with its notes. **Update** → native
`ApkUpdaterPlugin` downloads into `cache/updates/` (GitHub URLs only, progress bar) → Android's
installer. The first time, Android asks to allow "Install unknown apps" for GRIT; the box
waits and carries on when the user comes back. **Later** hides it for 24 h. Android itself
refuses an APK signed with a different key, so a fake release cannot replace the app.

**Website update bar** (`UpdateBar.tsx`, PC only): the service worker waits
(`skipWaiting: false`); a bar shows the version + notes from `/api/version`; **Update**
reloads into it. After any update, a one-time "Updated to x.y.z" toast.

**Test copies.** Sandbox (own browser database, never syncs, "Test copy" strip) is on with
`?sandbox=1`, on Vercel preview builds, and on every host except the production domain
(`mode.ts → sandboxFor`). The sandbox URL shortcuts (`seed=1`, `reset=1`, `tab=`,
`open=settings`, `theme=`) exist for screenshot checks before a release.

**Signing key**: `grit-release.p12` (PKCS12, alias `grit`, RSA 4096, 40 years). Copies: the
user's Desktop folder "GRIT signing key - KEEP SAFE" and the two GitHub secrets. Losing it
means the phone must uninstall GRIT (export data first) to take a new key. SHA-256:
`F7:84:8F:1E:D3:40:75:77:12:42:43:0B:C3:D7:70:10:4F:F7:53:54:B6:05:3C:56:5A:73:C0:4F:A7:24:8B:D5`
(needed to register the app with Google's developer verification before 2027).

---

## 7. The engine — pure functions, zero I/O

`src/lib/engine/`: data in, `Figure`s out (rule 4), no DB, no React, no fetch.

| Module | Contents | EVIDENCE |
|---|---|---|
| `figure.ts` | `Figure`, provenance, bands | §13 |
| `units.ts` | ft/in ↔ cm, age from ageYears + date | — |
| `energy.ts` | Mifflin–St Jeor, TEF 10%, NEAT baseline, day burn, formula TDEE | §1, §2 |
| `exercise.ts` | Net MET kcal `(MET−1)·3.5·kg/200`, steps kcal, typical gym day | §3 |
| `targets.ts` | Goal kcal, floors, protein-first macros, rationale text | §4, §6, §11 |
| `strength.ts` | RIR confidence, estimated 1RM, hard sets per muscle, volume load, rest, next-set suggestion | §7 |
| `plates.ts` | Bars, what goes on each side, the smallest load jump available | — |
| `nutrition.ts` | Macros of an amount, day totals, rescale from a snapshot (rule 5), intake as an estimate ±20%, the day verdict, the plan balancer | §12.1 |

Later: `trend.ts` + `adaptive.ts` (Step 4, §5), `rules.ts` safety checks (§11, §13.8).
Keytel is **not implemented**: nothing in GRIT reads heart rate yet, and an unused formula
is a liability. When it arrives it stays type-guarded to cardio (rule 8).

---

## 8. Screens and the 60-second budget

Six screens: **Setup** (once, editable) · **Today** · **Workout** · **Food** · **Weight** ·
**Progress**, plus Settings behind the avatar. Phones get a bottom tab bar; PC (md+) a left rail.

Daily logging must fit in **60 seconds total** (rule 11). Features that add taps to the
daily path get rejected regardless of merit.

---

## 9. Build steps

| Step | Deliverable | State |
|---|---|---|
| 1 | Setup, Today, weigh-ins, typed steps, sign-in, cloud copy, update bar, CI | **Built 2026-12-10** |
| 1b | Android APK (Capacitor), in-app update from GitHub Releases, app sign-in | **Built 2026-12-10** (0.2.0) |
| 2 | Workout: exercise library, sets/reps/kg, rest timer, plates, other sports | **Built 2026-12-12** (0.4.0) |
| 3 | Food: three tiers, Bangladesh table, barcode, dishes, copy yesterday | **3a built 2026-12-14** (0.5.0): plan + tick, Bangladesh table, copy yesterday, meal times. 3b: online search + barcode. 3c: my dishes |
| 4 | Weight prediction: trend + adaptive burn (needs ~21 days of data) | |
| 5 | Progress graphs, personal bests, the extras (water, reminders, backup download) | |
| 6 | Android extras: Health Connect steps (a Capacitor plugin in the app we already ship) | Test on the user's phone first |

---

## 10. Honest risk register

| Risk | Mitigation |
|---|---|
| **The user stops logging by week 3** | 60-second budget; Tier 0 default; quick-add; no streak guilt |
| Neon free plan changes or asks for a card | All data also lives on the phone; backup download in Step 5; sync route is plain SQL, portable |
| Cloud asleep on first open | The app never waits for it: screens read Dexie, sync retries in the background |
| Two devices edit the same day | Last write wins per row; rare for one user |
| A bad release reaches the phone | Checks + screenshots before every bump; CI must pass before the APK builds; fix forward with the next version (Android cannot install a lower one) |
| Signing key lost | Two copies (Desktop folder + GitHub secrets); user backs the folder up to Google Drive |
| Google developer verification (global in 2027) | Free "limited distribution" account; register app id + key fingerprint before it applies in Bangladesh |
| Bangladeshi foods missing from big databases | Bundled Bangladesh table + saved dishes in Step 3 |
| Adaptive burn misleads on thin data | Blend weight, ±10% caps, 14-day minimum, under-report guard (Step 4) |

---

*Rewritten 2026-12-10 for Vercel + Neon and the six-step plan; §6 rewritten the same day for
the APK and GitHub Releases updates. §4 and §7 extended 2026-12-12 for Step 2's workout
tables and the strength engine.*
