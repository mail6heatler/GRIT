# GRIT — Architecture

**Decisions locked 2026-12-05.** Single user, offline-first PWA, no backend of
record, free to run forever. Science and formulas live in `docs/EVIDENCE.md`;
this file is how they get implemented.

---

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15, App Router, TypeScript strict | Known stack; route handlers give us an API-key proxy without a server to run |
| Styling | Tailwind CSS v4 + CSS variables | Dark-first theme, no component library bloat |
| Local DB | **Dexie 4** (IndexedDB) | Source of truth. Versioned schema, live queries, mature export/import addon |
| Reactivity | `dexie-react-hooks` → `useLiveQuery` | DB reads are the state. No TanStack Query needed — nothing is remote |
| UI state | Zustand | Only for ephemeral state: active workout, rest timer, modals |
| PWA / SW | **Serwist** | The maintained Workbox wrapper for Next; `next-pwa` is unmaintained |
| Charts | Recharts | Fast to build. Swap for uPlot only if bundle size bites |
| Dates | date-fns | See §4.3 — timezone discipline is non-negotiable |
| Tests | Vitest | The engine (§3) must be unit-tested against textbook values |
| Hosting | Vercel or Cloudflare Pages, free tier | Static shell + two tiny route handlers |

**Non-goals:** no auth, no accounts, no multi-user, no server database, no
analytics, no telemetry. Every one of those is a cost or a liability here.

---

## 2. The offline ↔ full-database resolution

Food search needs the network. The gym does not have it. So the food module is
**three tiers**, and the fast tier is the default screen:

```
Tier 0 — INSTANT, OFFLINE          ← the screen that opens by default
  Recents (last 30 used, by useCount × recency)
  Favourites (pinned)
  My Dishes (recipes you defined once)
  Quick-add (bare kcal + protein, no food record)

Tier 1 — OFFLINE
  Local food cache: every food you have EVER logged, kept forever.

Tier 2 — NEEDS NETWORK
  USDA FoodData Central search
  Open Food Facts barcode lookup
  → on first use, the food is written permanently into Tier 1.
```

The consequence that makes this work: **your diet is finite.** After ~2 weeks of
logging, 90%+ of what you eat is in Tier 1 and the app is fully offline for
normal use. Tier 2 is for discovering genuinely new items, which happens on your
phone at home with signal, not mid-set.

**Offline barcode queue.** If you scan with no signal, GRIT writes the entry with
`{barcode, grams, status: 'pending'}` and resolves the macros on next connection.
You never lose a log to a dead zone.

**API keys.** Open Food Facts needs none. USDA FoodData Central needs a free key
— it goes in a Next.js route handler (`/api/usda/search`), never the client
bundle, with a short-TTL response cache to stay under the rate limit.

**South Asian / home-cooked food gap** (EVIDENCE.md §12): the Recipe Builder is a
**week-one feature, not a backlog item.** Define "mum's dal, 1 bowl" once from
its ingredients; it becomes a two-tap Tier 0 entry forever. For a non-Western
diet this is the difference between the app working and the app being abandoned.

---

## 3. The engine — pure functions, zero I/O

`src/lib/engine/` is the heart of GRIT. Every file here is pure: data in, numbers
out, no DB, no React, no fetch. Fully unit-testable, and the only place a formula
may live.

| Module | Contents | EVIDENCE.md ref |
|---|---|---|
| `energy.ts` | Mifflin–St Jeor, Cunningham, TEF, component TDEE | §1, §2 |
| `exercise.ts` | Net MET kcal `(MET−1)·3.5·kg/200`; Keytel, cardio-locked | §3 |
| `trend.ts` | EWMA trend weight (α=0.10), slope regression | §5.1 |
| `adaptive.ts` | Observed TDEE, prior blend, under-report guard | §5.2–5.4 |
| `macros.ts` | Protein-first calc order with hard floors | §6.5 |
| `strength.ts` | Epley/Brzycki + RIR adjust, volume load, weekly sets/muscle | §7.2, §7.5 |
| `anthro.ts` | BMI, waist-to-height, Navy body fat with ±4% band | §9 |
| `rules.ts` | Suggestion engine — deterministic, each rule cites a §  | §13.8 |

### 3.1 Three rules this layer enforces structurally

1. **Net, never gross** exercise calories. `exercise.ts` exposes no gross function.
2. **Keytel is type-guarded to cardio modalities.** It cannot be called on a
   resistance session — it over-reports lifting badly (EVIDENCE.md §3.2).
3. **Every output is a tagged value**, not a bare number:
   ```ts
   type Provenance = 'measured' | 'estimated' | 'modeled';
   type Figure = { value: number; unit: string; provenance: Provenance; band?: [number, number]; cite?: string };
   ```
   The UI renders the tier from the type. You cannot accidentally display a
   modeled TDEE as if it were a scale reading — the type system won't let you.

---

## 4. Data model (Dexie schema v1)

```ts
profile          // singleton: sex, birthDate, heightCm, goal, goalRatePctPerWk, units
bodyLog          // date(PK), weightKg, waistCm?, neckCm?, hipCm?, bodyFatPct?, photoIds[]
dailyLog         // date(PK), steps?, sleepHours?, restingHr?, readiness?, waterMl, note

exercises        // id, name, primaryMuscle, secondaryMuscles[], equipment, met, isCustom
routines         // id, name, days[]{ label, items[]{ exerciseId, targetSets, repRange, targetRir } }
workoutSessions  // id, startedAt, endedAt?, routineId?, dayLabel?, sessionRpe?, note
setLogs          // id, sessionId, exerciseId, order, weightKg, reps, rir?, isWarmup, restSec?

foods            // id, source:'usda'|'off'|'custom'|'recipe', externalId?, barcode?,
                 //   name, brand?, per100g{kcal,protein,carb,fat,fiber,sugar,satFat,sodium},
                 //   servings[]{label, grams}, useCount, lastUsedAt, isFavourite
recipes          // id, name, items[]{ foodId, grams }, yieldServings, producedFoodId
foodEntries      // id, date, mealSlot, foodId, grams, macrosSnapshot, status:'ok'|'pending'

targets          // id, effectiveFrom, kcal, proteinG, fatG, carbG,
                 //   source:'formula'|'adaptive'|'manual', rationale, citeRefs[]
tdeeEstimates    // date(PK), formulaTdee, observedTdee?, blended, weight, loggedDays, flags[]
suggestions      // id, createdAt, scope:'weekly'|'monthly', severity, message, citeRef, dismissedAt?
```

### 4.1 `macrosSnapshot` is denormalised on purpose
A food entry stores the macros **as computed at log time**. If you later fix a
typo in a food's protein value, your history must not silently rewrite itself.
History is immutable; definitions are mutable. Conflating them corrupts every
trend in the app.

### 4.2 `targets` is append-only, effective-dated
Never mutate a target row. Each weekly adjustment appends a new row with its
rationale and citation. This gives a free audit trail: you can always answer
"why am I eating 2,340 kcal?" with the exact rule and date that decided it.

### 4.3 Dates: `YYYY-MM-DD` local strings for day-keyed data
Day-keyed rows (`bodyLog`, `dailyLog`, `foodEntries.date`) use a local-date
string, **not** a UTC timestamp. A 11pm meal must not land on tomorrow. Only
true instants (`startedAt`, `createdAt`) are stored as epoch ms.

---

## 5. Export / import — the thing that makes local-only safe

Local-only data with no backup is one cracked screen from gone. So export is a
first-class feature, not a settings-page afterthought:

- **One-tap full export:** single JSON file, schema-versioned, every table.
- **CSV export** per table, for when you want to poke at it in a spreadsheet.
- **Import** with schema migration, so an old export always restores.
- **Backup nag:** if the last export is >14 days old, a dismissible banner.

Your data stays yours, in a format you can read without GRIT existing.

---

## 6. Screens

| Screen | Purpose |
|---|---|
| **Today** | Default. Calorie/protein rings, next workout, weight entry, quick-add. |
| **Workout (active)** | The most important screen. Last session prefilled, rest timer auto-starts, plate calculator, RIR picker. Must work at zero signal with one thumb. |
| **Food** | Tier 0 first (§2), search behind it, barcode button, recipe builder. |
| **Progress** | Trend weight + raw scatter, e1RM per lift, weekly sets per muscle, adaptive TDEE convergence. |
| **Review** | Weekly and monthly cards from `rules.ts`, each with a tap-through "why". |
| **Settings** | Profile, targets, units, export/import, the evidence library. |

### 6.1 Logging budget
Daily logging must fit in **60 seconds total**. Every design choice in the
workout and food screens is subordinate to that number. Features that add taps
to the daily path get rejected regardless of merit — adherence is the binding
constraint on this app's value, not capability.

---

## 7. Build order

| Stage | Deliverable | Notes |
|---|---|---|
| 0 | Repo, Dexie schema, Serwist PWA shell, installable | ~1 session |
| 1 | `engine/` + Vitest suite, onboarding, targets | Pure math, no UI risk. Test first. |
| 2 | **Workout logger** + exercise DB seed (free-exercise-db) | The hard part. Do it early, use it for real. |
| 3 | Body log + EWMA trend + Progress charts | First real feedback loop |
| 4 | Food: Tier 0 + recipe builder + USDA proxy + barcode | Biggest single module |
| 5 | **Adaptive TDEE** | Needs ~21 days of your data to switch on |
| 6 | Weekly/monthly review + `rules.ts` | Where it stops being a logbook |
| 7 | Export/import, backup nag | Promote earlier if real data accumulates |
| 8 | Health Connect import, photos, deload detection | Polish |

Stages 0–3 are already a usable app. Stage 5 is where GRIT beats a paid one.

---

## 8. Honest risk register

| Risk | Mitigation |
|---|---|
| **You stop logging by week 3** — the real killer | §6.1 60-second budget; Tier 0 default; Quick-add path; no streak guilt mechanics |
| Full-database logging is high friction | Tier 0 absorbs the daily case; Tier 2 is for discovery only |
| Non-Western foods missing | Recipe builder in Stage 4, not backlog |
| Local-only data loss | §5 export + backup nag |
| Adaptive engine misleads on thin data | Blend weight `w`, ±10% caps, 14-day minimum, under-report guard |
| Scope creep (this doc is already ambitious) | Stage gates. Nothing from Stage 5+ starts before 0–3 are in daily use. |

---

*Reviewed 2026-12-05 against docs/EVIDENCE.md*
