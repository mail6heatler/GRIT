# STATE

The resume file. Read at the start of a session, update at the end. Keep it short —
it is cheap context, not a changelog. Git history holds the detail.

---

## Status

**Stage 0 — not started. Waiting for the user's go on the online-first plan.**
No code written yet. Last updated: 2026-12-10

Repo: https://github.com/mail6heatler/GRIT — `main`, pushed.

## What exists

| Path | What it is |
|---|---|
| `CLAUDE.md` | Locked decisions + the 11 rules that must not break |
| `docs/EVIDENCE.md` | ~45 primary sources + every formula, in 13 numbered sections |
| `docs/ARCHITECTURE.md` | Stack, three-tier food cache, Dexie schema v1, build order |
| `artifacts/` | Every published page (6 so far: overview, promo, phone screens, A to Z plan, walkthrough, 90-day story). **`artifacts/README.md` is the index**: title, link, slug, date for each. Documentation, not app code |
| `.claude/settings.json` | Committed permissions: every tool allowed (no prompts on any device), force-push denied |

The phone mockup (`artifacts/ui.html`) is the reference for Stage 2 UI work: screen layouts, the tab bar,
the provenance tags and the dark/light app palettes are all settled there.

## Next action

**The user finds the plan too complicated (2026-12-10) and gave a simpler scope.** Their list:
one-time profile setup (name, photo, weight, height, age, sex, gym questions; editable later);
calorie burn from phone steps plus a workout library with the right fields per activity (sets/reps/kg
for lifts, time/distance for running, time for boxing etc.); food logging by hand or online search,
Bangladesh-aware; predicted weight from the equations, corrected by real weigh-ins; progress graph;
$0; online and offline. Claude replied: agree, cut the extras (coach, journal, explain screen, year in
review, integrations, 3 looks). Its notes: a web app can't count steps itself, so v1 types steps and
v2 may wrap Android with Health Connect. Bundle the Bangladesh food composition table offline. Each
weigh-in should teach the burn estimate, not just overwrite it. Its suggested extras: copy yesterday,
water counter, rest timer + plates, PR badges, reminders, Bangla food names, Ramadan slots, export.
**Waiting on:** Android or iPhone? Bangla UI? Rewrite the plan page to the simple version?

Older: the user's "go" was pending on `artifacts/atoz.html` (the proposal moves GRIT online-first).
Their picks: look (A Logbook / B One button / C Ask GRIT), cloud (Supabase recommended),
sign-in, gym equipment, days a week. (AI is decided: none, under the $0 rule.)
User said **do not start yet** (2026-12-10).

On go: rewrite CLAUDE.md locked decisions + ARCHITECTURE.md for online-first and $0 (Supabase
Postgres as truth, Dexie as phone copy + outbox, rules 12–14, schema columns), then
**Stage 0 (online):** Next.js + Supabase + sign-in + RLS schema + outbox + Serwist + CI + deploy.
Stage list in the plan page supersedes ARCHITECTURE §7 once approved.
Each stage's screens get a phone layout first, then a desktop layout (PC version) in the same stage.

## Blocked on the user

Needed before the workout module (Stage 2), not before Stage 0–1:

- [ ] What equipment does the gym have? (full rack / machines only / dumbbells / cables)
- [ ] How many days a week can you train?

Body stats, age and goal are **not** blockers — they belong in the app's own onboarding
screen, so the engine is built generically and reads them from `profile`.

## Decision log

Newest first. One line each. Reasons live in ARCHITECTURE and EVIDENCE.

- `2026-12-10` `site/` renamed `artifacts/` (index.html → overview.html) with a README index, so every
  page is trackable across devices. New page: "GRIT first 90 days", a plain-English story for a
  Bangladeshi beginner (`artifacts/story.html`). Its Bangladesh limits (no Ramadan mode, local foods
  and packets missing, portion words are guesses) are worth designing for in Stage 4.
- `2026-12-10` No permission prompts at all: committed `.claude/settings.json` allows every tool.
- `2026-12-10` **Totally free is a hard rule:** $0 a month and no card on file anywhere. Supabase
  Free, Vercel Hobby, GitHub Actions, USDA + Open Food Facts all qualify. Paid AI (Anthropic API)
  is out, so Stages 5 and 7 lose their AI parts; the rules-based coach stays. The off-site backup
  moves from Cloudflare R2 (asks for a card) to an encrypted dump in a private GitHub repo.
- `2026-12-10` PC version added as a secondary target: same Next.js PWA, desktop breakpoints,
  installable from Edge/Chrome. No second codebase. Phone remains the main goal.
- `2026-12-10` Git: pull, commit and push without asking. The user said "don't ask for my permission
  for anything", which replaced an earlier ask-first rule. Identity and the routine live in CLAUDE.md.
- `2026-12-10` Plan page updated for the free version: no AI, rule 13 is now "$0 and no card",
  backup to a private GitHub repo, PC view as feature F, Stage 5 is word logging (no AI).
- `2026-12-10` Walkthrough video published (`artifacts/demo.html`). It is an animated page, not an MP4:
  this PC has no Node, so recording a video file would need Node + Playwright installed first.
- `2026-12-09` User asked to go online-first: cloud is the source of truth, the phone keeps
  an offline copy. Proposal published (`artifacts/atoz.html`). **Not yet approved** — CLAUDE.md
  still says offline-only until the user says go.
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
