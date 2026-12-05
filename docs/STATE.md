# STATE

The resume file. Read at the start of a session, update at the end. Keep it short —
it is cheap context, not a changelog. Git history holds the detail.

---

## Status

**Stage 0 — not started.** Planning complete, no code written yet.
Last updated: 2026-12-06

## What exists

| Path | What it is |
|---|---|
| `CLAUDE.md` | Locked decisions + the 11 rules that must not break |
| `docs/EVIDENCE.md` | ~45 primary sources + every formula, in 13 numbered sections |
| `docs/ARCHITECTURE.md` | Stack, three-tier food cache, Dexie schema v1, build order |
| `site/index.html` | Published plain-English overview page (documentation, not app code) |

Published overview: https://claude.ai/artifact/B8g9ZBb816FWwrGKcHFGjE

## Next action

**Stage 0:** scaffold the repo — Next.js 15 + TypeScript + Tailwind v4, Dexie schema v1
from ARCHITECTURE §4, Serwist PWA shell, installable and empty.
Then **Stage 1:** `src/lib/engine/` with its Vitest suite, written before any UI.

Build order in full: ARCHITECTURE §7.

## Blocked on the user

Needed before the workout module (Stage 2), not before Stage 0–1:

- [ ] What equipment does the gym have? (full rack / machines only / dumbbells / cables)
- [ ] How many days a week can you train?

Body stats, age and goal are **not** blockers — they belong in the app's own onboarding
screen, so the engine is built generically and reads them from `profile`.

## Decision log

Newest first. One line each. Reasons live in ARCHITECTURE and EVIDENCE.

- `2026-12-05` Food logging set to "full database + barcode", highest-friction option.
  Mitigated by the three-tier cache and the 60-second daily budget rather than downgraded.
- `2026-12-05` Local-only storage, no cloud sync. Makes export a first-class feature.
- `2026-12-05` PWA rather than native. No store fees, one codebase, installs to home screen.
- `2026-12-05` Adaptive TDEE placed at Stage 5, not Stage 1 — it needs ~21 days of real
  logged data before it can switch on.
- `2026-12-05` Engine kept as pure functions with provenance-typed outputs, so the three
  classic calorie bugs become impossible to write rather than merely discouraged.

## Housekeeping

- Not a git repo yet. `git init` would make commit messages serve as free session memory.
- Leftover from a Playwright screenshot check, safe to delete:
  `grit-diagram.png`, `grit-pipeline.png`, `.playwright-mcp/`
- A local `python -m http.server` may still be running on port 8731.
