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
| `site/index.html` | Published plain-English overview page (documentation, not app code) |
| `site/promo.html` | Published animated promo reel, 10 timed scenes (documentation, not app code) |
| `site/ui.html` | Published phone-screen mockup: 5 interactive app screens, dark and light (documentation, not app code) |
| `site/demo.html` | Published 96-second walkthrough "video": one Sunday tapped through on the phone (look B, free plan), then the same app on a PC; 10 chapters, scrubber, `#chapter` links (documentation, not app code) |
| `site/atoz.html` | Published "GRIT A to Z" online-first proposal, free version: 3 UI directions, pipelines, A–Z features, tools, stages, $0 bill + free-limit meters, decision form (documentation, not app code) |

Published overview: https://claude.ai/artifact/B8g9ZBb816FWwrGKcHFGjE
Published promo reel: https://claude.ai/artifact/CfqV2yxRomx8FmrKBjn3Ns
Published phone screens: https://claude.ai/artifact/5eS3h9cEZMZZpPsRJUJRny
Published A-to-Z plan: https://claude.ai/artifact/AycbaRGSwX486X5GLBSWqB
Published walkthrough: https://claude.ai/artifact/G5StV2KUYGN4LTyLctDB7Q

The phone mockup is the reference for Stage 2 UI work: screen layouts, the tab bar,
the provenance tags and the dark/light app palettes are all settled there.

## Next action

**Wait for the user's "go"** on `site/atoz.html` (the proposal moves GRIT online-first).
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
- `2026-12-10` Walkthrough video published (`site/demo.html`). It is an animated page, not an MP4:
  this PC has no Node, so recording a video file would need Node + Playwright installed first.
- `2026-12-09` User asked to go online-first: cloud is the source of truth, the phone keeps
  an offline copy. Proposal published (`site/atoz.html`). **Not yet approved** — CLAUDE.md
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
