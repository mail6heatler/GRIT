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
| Hosting | Vercel Hobby | A deployment + test link per push; production changes only by promotion (§6) |
| Android | Capacitor shell (Step 6) | Loads the live web app; Health Connect steps; APK from GitHub Actions, no Play Store |

**Non-goals:** no multi-user, no analytics, no telemetry, no paid API, no AI.

---

## 2. Code layout

```
src/lib/engine/     pure formulas, the only place math lives (rule 10). index.ts re-exports.
src/lib/            client: db.ts (Dexie), repo.ts (every read/write), sync.ts, store.ts,
                    mode.ts (sandbox / version), dates.ts, sample.ts (preview data), changelog.ts
src/server/         server-only: session.ts (cookie, allowed login), db.ts (Neon, schema)
src/app/api/        auth/login · auth/callback · auth/me · sync · version
src/app/preview/    the phone-frame preview page
src/app/sw.ts       service worker source (built to public/sw.js, gitignored)
src/components/     screens: Setup, Today, WeightTab, Settings, Sheets, TabBar, UpdateBar
```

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

**Synced tables:** `profile`, `bodyLog`, `dailyLog`, `targets`. Later steps add their
own tables to `SYNCED_TABLES` + `KEY_FIELD`; the server route needs only its table list.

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
outbox     // ++seq, tbl, key          (phone only)
meta       // key → value: sync cursor (phone only)
```

Planned: Step 2 `exercises`, `workoutSessions`, `setLogs` · Step 3 `foods`, `recipes`,
`foodEntries` · Step 4 `tdeeEstimates`.

Every synced row carries `updatedAt` (epoch ms) and optional `deleted`.

### 4.1 `macrosSnapshot` is denormalised on purpose
A food entry stores the macros **as computed at log time**. If a food's protein value
is fixed later, history must not rewrite itself (rule 5).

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

Your diet is finite: after ~2 weeks Tier 0–1 cover 90%+ of logging. Barcode scans with
no signal are saved as `pending` and filled in on reconnect. The USDA key lives in a
server route (`/api/usda/search`), never the client bundle. Saved dishes ("ma's dal,
1 bowl") are a first-week feature: home cooking is the Bangladeshi diet.

---

## 6. Test first, then release

| Where | What runs | Data |
|---|---|---|
| `/preview` (any deploy) | The app in a phone frame: size, light/dark, no-internet switch, go-to-tab, sample data, start fresh | Sandbox: browser DB `grit-sandbox`, never syncs |
| Deployment URL + `grit-git-main-muzan-vercel.vercel.app` (every push to `main`) | The test link. Built as production but **not** on the production domain (auto-assign off) | Sandbox on every host except `VERCEL_PROJECT_PRODUCTION_URL` (`mode.ts → sandboxFor`), with a "Test copy" strip |
| Vercel preview (other branches) | `VERCEL_ENV=preview` forces sandbox everywhere | Sandbox only |
| Production domain `grit-pink.vercel.app` | The real app on the phone and PC | Real Dexie + Neon |

Release = promote the tested deployment (`request_promote`, or Vercel dashboard →
Deployments → Promote) when the user says "release". Instant rollback undoes a bad one.
If Hobby ever refuses staged deployments, fall back to production branch `release` and
`git push origin main:release`.

**Update bar** (`UpdateBar.tsx`): the app registers the service worker itself
(`skipWaiting: false`). Checks run on open, on visibility and hourly. When a new worker
is waiting, a bar shows "Update ready: GRIT x.y.z" + the top notes from `/api/version`
(source: `src/lib/changelog.ts`). **Update** posts `SKIP_WAITING`, then reloads once the
new worker controls the page. **Later** hides it until the next open. Nothing reloads
mid-set. `/` is precached with the commit as its revision, so every deploy is an update.
Bump `package.json` version + add a `changelog.ts` entry for each release.

Step 6 Android shell loads the live web app, so this same bar updates it. Native changes
ship as a GitHub Release APK (signing key in a GitHub secret, backup kept by the user).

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

Later: `trend.ts` + `adaptive.ts` (Step 4, §5), `strength.ts` (Step 2/5, §7),
`rules.ts` safety checks (§11, §13.8). Keytel stays type-guarded to cardio (rule 8).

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
| 1 | Setup, Today, weigh-ins, typed steps, sign-in, cloud copy, phone preview, update bar, CI | **Built 2026-12-10** |
| 2 | Workout: exercise library, sets/reps/kg, rest timer, plates, other sports | |
| 3 | Food: three tiers, Bangladesh table, barcode, dishes, copy yesterday | |
| 4 | Weight prediction: trend + adaptive burn (needs ~21 days of data) | |
| 5 | Progress graphs, personal bests, the extras (water, reminders, backup download) | |
| 6 | Android: Capacitor, Health Connect steps, APK via GitHub Actions | Test Health Connect on the user's phone first |

---

## 10. Honest risk register

| Risk | Mitigation |
|---|---|
| **The user stops logging by week 3** | 60-second budget; Tier 0 default; quick-add; no streak guilt |
| Neon free plan changes or asks for a card | All data also lives on the phone; backup download in Step 5; sync route is plain SQL, portable |
| Cloud asleep on first open | The app never waits for it: screens read Dexie, sync retries in the background |
| Two devices edit the same day | Last write wins per row; rare for one user |
| A bad release reaches the phone | Test link + preview first; release only on "release"; Vercel instant rollback |
| Bangladeshi foods missing from big databases | Bundled Bangladesh table + saved dishes in Step 3 |
| Adaptive burn misleads on thin data | Blend weight, ±10% caps, 14-day minimum, under-report guard (Step 4) |

---

*Rewritten 2026-12-10 for Vercel + Neon and the six-step plan.*
