# STATE

The resume file. Read at the start of a session, update at the end. Keep it short —
it is cheap context, not a changelog. Git history holds the detail.

---

## Status

**Not started. Waiting for the user's go on the simple plan (`artifacts/plan.html`).**
No code written yet. Last updated: 2026-12-10

Repo: https://github.com/mail6heatler/GRIT — `main`, pushed.

## What exists

| Path | What it is |
|---|---|
| `CLAUDE.md` | Locked decisions + the 11 rules that must not break |
| `docs/EVIDENCE.md` | ~45 primary sources + every formula, in 13 numbered sections |
| `docs/ARCHITECTURE.md` | Stack, three-tier food cache, Dexie schema v1, build order |
| `artifacts/` | Every published page (6 so far: simple plan, 90-day story, walkthrough, phone screens, promo, overview). **`artifacts/README.md` is the index**: title, link, slug, date for each. Documentation, not app code |
| `.claude/settings.json` | Committed permissions: every tool allowed (no prompts on any device), force-push denied |

The phone screens in `artifacts/plan.html` are the UI reference: 6 screens, tab bar
Today / Workout / Food / Weight / Progress, teal + turmeric, light and dark. `ui.html` is an older, busier look.

## Next action

**User said "we will build it" (2026-12-10) with two must-haves; Claude proposed the how:**

1. **Virtual phone preview** to inspect every build: a `/preview` page showing the app in an
   Android-size frame (size switch, light/dark, "no internet" switch, sample-data fill, reset);
   a Vercel preview link per change; Claude screenshots each screen before showing the user.
   Step 6 APK is tested on the real phone, not an emulator.
2. **Update notice on the installed app:** service worker checks on open + hourly, then shows
   "Update ready / What's new" with a tap-to-update button. It never reloads by itself mid-set. Version
   + What's new list in Settings, Vercel instant rollback. Step 6 Android shell loads the live web app,
   so most updates arrive the same way; native changes ship as a GitHub Release APK with an in-app
   "Download" prompt (Android always asks once to install). Signing key in a GitHub secret + a backup copy.
   Proposed flow: test link first, the user says "release", then it reaches the phone.

**Waiting on:** the user's "go". Vercel is already connected (Hobby plan, GitHub login).
Node.js must be installed on this PC first (winget).
**Proposed 2026-12-10, waiting for the user's OK:** drop Supabase for **Neon Postgres created from Vercel's
Storage tab** (Vercel has had no database of its own since Dec 2024). One account and no 7-day pause
(Neon sleeps after 5 min and wakes on the next request). The trade: Claude writes sign-in itself (GitHub
login via Auth.js) and server data routes instead of RLS. The photo is stored small in the DB, so no Blob.
Stop if any step asks for a card. Plan page still says Supabase; update it if approved.

**The simple plan is decided and published (2026-12-10).** The user found the
earlier plan too complicated and asked for a straight, plain app. What they chose:

- **Android phone.** English UI, food names in Bangla and English. PC runs the same app in Chrome.
- **6 screens:** Setup (once, editable: name, photo, weight, height, age, sex, goal, "most of my day",
  gym equipment, days a week), Today, Workout, Food, Weight, Progress.
- **Burn** = rest (Mifflin) + digesting food + everyday moving + steps + workouts, net of resting.
  Workout library with per-activity fields (lifts sets/reps/kg; run time/distance; boxing rounds/min/how hard).
- **Food:** Bangladesh food composition table bundled offline; Open Food Facts (BD first) + USDA online;
  manual entry and saved dishes.
- **Weight:** predicted daily from in minus out, corrected by weigh-ins; the burn estimate learns over ~3 weeks.
- **9 extras:** copy yesterday, favourites/recent, water, rest timer + plates, personal bests,
  reminders, Bangla food names, backup + download, safety check (floors, rule 9).
- **Left out:** Ramadan mode, weekly coach, journal, AI, year in review, other-app links, 3 looks,
  the explain-every-number screen. Provenance still lives in the data (rule 4), just with no screen.
- **$0, no card; online and offline:** Supabase Free + Dexie copy/outbox, Vercel Hobby, GitHub Actions
  (daily backup keeps Supabase awake, and it builds the APK).

On go: rewrite CLAUDE.md locked decisions + ARCHITECTURE.md for this plan (Supabase Postgres as
truth, Dexie as phone copy + outbox, six build steps replacing Stages 0–7), then **Step 1:** Next.js +
Supabase sign-in + RLS schema + outbox + Serwist + CI + Vercel deploy, with Setup, Today, weigh-ins and
typed-in steps. Steps 2–6: Workout · Food · Weight prediction · Progress + extras · Android wrapper
(Capacitor, Health Connect steps, APK from GitHub Actions, no Play Store; test Health Connect on the
user's phone first). Every step: phone layout first, then PC.

## Blocked on the user

The go, and OK on Neon-via-Vercel vs Supabase. Gym equipment and training days are now questions
on the in-app Setup screen.

## Decision log

Newest first. One line each. Reasons live in ARCHITECTURE and EVIDENCE.

- `2026-12-10` **Simple plan adopted** (user: "keep it straight and plain"): Android, English UI +
  Bangla food names, 6 screens + 9 extras, no Ramadan mode. Six build steps replace Stages 0–7.
  Plan page rewritten in place: `artifacts/plan.html` (was `atoz.html`), same link, now titled
  "GRIT simple plan". The story, walkthrough, phone-screens and overview pages show the earlier scope.
- `2026-12-10` `site/` renamed `artifacts/` (index.html → overview.html) with a README index, so every
  page is trackable across devices. New page: "GRIT first 90 days", a plain-English story for a
  Bangladeshi beginner (`artifacts/story.html`).
- `2026-12-10` No permission prompts at all: committed `.claude/settings.json` allows every tool.
- `2026-12-10` **Totally free is a hard rule:** $0 a month and no card on file anywhere. Supabase
  Free, Vercel Hobby, GitHub Actions, USDA + Open Food Facts all qualify. Paid AI (Anthropic API)
  is out. The off-site backup moves from Cloudflare R2 (asks for a card) to an encrypted dump in a
  private GitHub repo.
- `2026-12-10` PC version added as a secondary target: same Next.js PWA, desktop breakpoints,
  installable from Edge/Chrome. No second codebase. Phone remains the main goal.
- `2026-12-10` Git: pull, commit and push without asking. The user said "don't ask for my permission
  for anything", which replaced an earlier ask-first rule. Identity and the routine live in CLAUDE.md.
- `2026-12-10` Walkthrough video published (`artifacts/demo.html`). It is an animated page, not an MP4:
  this PC has no Node, so recording a video file would need Node + Playwright installed first.
- `2026-12-09` User asked to go online-first: cloud is the source of truth, the phone keeps
  an offline copy. Proposal published (then `artifacts/atoz.html`, now `plan.html`). **Not yet
  approved** — CLAUDE.md still says offline-only until the user says go.
- `2026-12-05` Food logging set to "full database + barcode", highest-friction option.
  Mitigated by the three-tier cache and the 60-second daily budget rather than downgraded.
- `2026-12-05` Local-only storage, no cloud sync. Makes export a first-class feature.
- `2026-12-05` PWA rather than native. No store fees, one codebase, installs to home screen.
- `2026-12-05` Adaptive TDEE placed at Stage 5, not Stage 1 — it needs ~21 days of real
  logged data before it can switch on.
- `2026-12-05` Engine kept as pure functions with provenance-typed outputs, so the three
  classic calorie bugs become impossible to write rather than merely discouraged.

## Housekeeping

- Git is live. Use `git log --oneline -20` to recover session history cheaply
  (~200 tokens) instead of re-reading docs.
- `.gitignore` already excludes `node_modules/`, `.next/`, `.env*`, loose `*.png`
  and any `*.grit-export.json`. **Never commit a real data export** — it is personal
  health data.
- `.gitattributes` normalises line endings to LF in the repo. Do not remove it on
  Windows or every file will show as fully rewritten.
- The USDA API key goes in `.env.local` and is read only by a server-side route
  handler. It must never reach the client bundle or a commit.
