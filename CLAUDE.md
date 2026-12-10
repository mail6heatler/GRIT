# GRIT

Personal gym + nutrition tracker for an Android phone. **One user.** $0 a month, no card anywhere. Works online and offline.
The plan the user chose: https://claude.ai/artifact/AycbaRGSwX486X5GLBSWqB (`artifacts/plan.html`).

## Locked decisions

- Next.js 15 (App Router) · TypeScript strict · Tailwind v4 · Node ≥ 20.9
- Installable PWA via Serwist. Phone-first, one thumb, works at zero signal. English UI, food names in Bangla and English.
- **PC version = the same app**, not a second codebase: wide layouts at desktop breakpoints, installable from Edge/Chrome. The phone stays the main target; every screen ships phone layout first.
- **Dexie 4 (IndexedDB) is the phone's working copy**: every screen reads it, every write lands there first and goes in an outbox. **Neon Postgres** (free, created from Vercel's Storage tab) is the cloud copy. Sync is last-write-wins by `updatedAt` (ARCHITECTURE §3).
- Sign-in is GitHub login written in `src/server/` (no auth library). Only `ALLOWED_GITHUB_LOGIN` gets in.
- **Test first, then release.** Every push to `main` builds a Vercel deployment with its own test link; its `/preview` page runs in sandbox mode (own browser database, never syncs). Auto-assign of the production domain is off, so the phone app changes only when the user says "release" and that tested deployment is promoted. Updates reach the installed app as an "Update ready" bar; it never reloads by itself.
- **$0 rule:** stop and ask if any step wants a card or a paid plan.
- Food: Bangladesh food table bundled offline, then Open Food Facts + USDA online, through a three-tier cache (ARCHITECTURE §5).
- Charts Recharts · dates date-fns · tests Vitest · ephemeral UI state Zustand.

## Rules that must never break

Violating any of these is silent and expensive. They are not style preferences.

1. **Net, not gross** exercise calories: `(MET − 1) × 3.5 × kg / 200`. No gross function exists in the codebase — do not add one.
2. **Never** combine a PAL activity multiplier with logged workouts. Component model only: `REE + TEF + NEAT + EAT`.
3. **Never** use "3500 kcal = 1 lb" beyond a ~12-week horizon. Use the Hall model for projections, and show a range.
4. Every displayed number is a `Figure { value, unit, provenance, band?, cite? }`, never a bare number. Provenance is `measured | estimated | modeled`.
5. `foodEntries.macrosSnapshot` is denormalised **on purpose**. Never recompute history from current food definitions.
6. `targets` is append-only and effective-dated. Never mutate a row — append a new one with its rationale.
7. Day-keyed data (`bodyLog`, `dailyLog`, `foodEntries.date`) uses local `YYYY-MM-DD` strings. Only true instants use epoch ms.
8. The Keytel heart-rate formula is **cardio-only** and type-guarded. It over-reports resistance training badly.
9. Calorie, protein and fat floors are hard stops. The suggestion engine refuses to cross them rather than optimising past them.
10. `src/lib/engine/` is pure: no I/O, no React, no fetch. **Formulas live nowhere else**, and each one is unit-tested.
11. Daily logging path must stay under 60 seconds. Reject features that add taps to it, regardless of merit.

## Reading the docs — do not load these by default

| When you need | Read | Cost |
|---|---|---|
| Current status, next task, open questions | `docs/STATE.md` | ~550 tok — **read this first each session** |
| A structural or schema decision | `docs/ARCHITECTURE.md` | ~2.5k tok |
| To implement or change a formula | `docs/EVIDENCE.md` | ~6.5k tok — **grep, do not read whole** |

`docs/EVIDENCE.md` is the citation base (~45 sources) and is organised in numbered sections.
Fetch only the section you need, e.g. `Grep -A 40 "^## 6" docs/EVIDENCE.md` for macros.
Section map: 1 REE · 2 TDEE · 3 exercise cost · 4 energy balance · 5 adaptive TDEE ·
6 macros · 7 training · 8 recovery · 9 anthropometrics · 10 supplements · 11 health floors ·
12 data sources · 13 design rules.

`artifacts/` holds every published page (overview, plan, walkthrough, story…), indexed with links and slugs in `artifacts/README.md`. They are documentation, not app code — do not read them unless editing one. Every new page goes in that folder and gets a row in the README.

## Working agreements

- Update `docs/STATE.md` at the end of any session that changed something. That file is how the next session resumes.
- **Git across devices.** The user works from more than one machine, so this repo is the only memory that travels.
  - **Do not ask permission for anything routine** (user's standing instruction, 2026-12-10): bash, edits, pull, commit, push and publishing artifacts, all without asking. The committed `.claude/settings.json` allows every tool so no prompts appear on any device; it denies force-push.
  - Session start: `git fetch`, then fast-forward `main` if `origin/main` is ahead. Stop and ask only if it cannot fast-forward.
  - Task end: commit with a real message (git history is free memory, so use it instead of writing status into new files), then push.
  - Commit as `mail6heatler <muzankibu977@gmail.com>`. If `git config user.name` is empty on this device, set both repo-locally before the first commit.
  - Never force-push. Never commit `.env*` or a `*.grit-export.json` data export.
- Do not create new top-level docs. Extend the three that exist.
- Before showing the user a build: `npm run check` and `npm run build`, then screenshot the screens in the phone preview (`/preview`, or `/?sandbox=1&seed=1&tab=weight`, `&open=settings`, `&reset=1`).
- Node on the user's Windows PC is portable, at `C:\Users\Delta-PC\.local\node` (on the user PATH). In Git Bash, prefix `export PATH="/c/Users/Delta-PC/.local/node:$PATH"`.
