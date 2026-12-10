# Artifacts

Every published GRIT page lives in this folder: one HTML file per page, and one row per page below.
These are documentation, not app code. Each page is private to the owner until shared from claude.ai.

| File | Published title | Link | What it is | Last published |
|---|---|---|---|---|
| `picks.html` | GRIT look picker | https://claude.ai/artifact/33ZdcxfSTL3PoBA2sJBNbS | **Current pick sheet (v3).** Everything is multi-pick. Shortlist any of 25 icons in five families (G1–G6 gear, B1–B5 body, W1–W5 name, S1–S6 marks, L1–L3 Bangladesh: tiger, bull, rickshaw rays), filterable, with tap order as the ranking and the favourite shown at 48 / 24 / 16 px. Then pick one or two of four setup styles drawn as phone screens (F1 step by step, F2 one long page, F3 Ask GRIT, F4 Express), switch any of 29 setup questions off (6 locked, 10 marked "pick several"), swipe the 9-screen F1 flow, and add free notes. Copy my picks. **Awaiting the user’s picks** | 2026-12-10 |
| `logo-setup/` (design canvas: `canvas.json` + 7 `.dc.html` boards) | GRIT new logo and setup: pick your favourites | https://claude.ai/artifact/NetDEnrMjNT1BgrWRpgZBU | Options for the user to pick: 6 app icons (L1–L6), setup styles A (step by step), B (one page, live plan), C (chat), a shared "your plan" last screen, and 10 new setup questions (Q1–Q10). *Superseded by `picks.html` (the user found the canvas hard to see)* | 2026-12-10 |
| `plan.html` | GRIT simple plan | https://claude.ai/artifact/AycbaRGSwX486X5GLBSWqB | **The current plan.** Android phone cycling the 6 screens, a "plan facts" label, calories out and in, Bangladeshi foods with Bangla names, the weight-prediction chart, 9 extras, the free tools with their logos, 6 build steps, limits. Was `atoz.html` ("GRIT A to Z") until 2026-12-10, same link. **Awaiting the user's go** | 2026-12-10 |
| `story.html` | GRIT first 90 days | https://claude.ai/artifact/Uw57nfkq4tmyUS6fp6mqEH | Plain-English story of a Bangladeshi beginner's first 90 days: 9 chapters with phone screens, a 90-day trend chart, 26 features, limits. *Earlier, bigger scope* | 2026-12-10 |
| `demo.html` | GRIT day walkthrough | https://claude.ai/artifact/G5StV2KUYGN4LTyLctDB7Q | 96-second animated walkthrough: one day on the phone, then the same app on a PC. 10 chapters, scrubber, `#chapter` links. *Earlier, bigger scope* | 2026-12-10 |
| `ui.html` | GRIT Phone Screens | https://claude.ai/artifact/5eS3h9cEZMZZpPsRJUJRny | 5 interactive app screens, dark and light. *Earlier look*; the simple screens are in `plan.html` | 2026-12-05 |
| `promo.html` | GRIT Promo Reel | https://claude.ai/artifact/CfqV2yxRomx8FmrKBjn3Ns | Animated promo reel, 10 timed scenes. *Earlier scope* | 2026-12-05 |
| `overview.html` | GRIT Build Plan | https://claude.ai/artifact/B8g9ZBb816FWwrGKcHFGjE | Original plain-English overview of the first, offline-only plan. *Superseded by `plan.html`* | 2026-12-05 |

Pages marked *earlier* are kept for history. Where one disagrees with `plan.html`, `plan.html` wins.

## Republishing

The server needs the artifact's slug (UUID) to publish a new version over an existing page.
Publish the file as `index.html`. Before you republish, check the live version with `get_artifact`.

| File | Slug |
|---|---|
| `picks.html` | `108ddfe9-d843-4a01-b4ae-debda56a4b61` |
| `logo-setup/` | `af59fdc2-63a3-463b-9bab-464fe461f2a7` (Design type: publish files under `project/`, not `index.html`) |
| `plan.html` | `50c9d601-8e15-4096-a211-eac689f22f26` |
| `story.html` | `e23371d1-af5d-4853-8684-361f86e69b52` |
| `demo.html` | `7a180241-0e1c-4056-bb3f-e16d9b76dc8b` |
| `ui.html` | `259e8270-c3c2-46fa-aeb0-80311abd51c2` |
| `promo.html` | `5e80aadd-a5c5-4c13-b1c9-1265e7aa5424` |
| `overview.html` | `520db7ef-2180-4e04-80e0-1f006f40b1bd` |

## Adding a new page

1. Write it here as `artifacts/<short-name>.html`.
2. Publish it, then add a row to both tables: link, slug, one-line description, date.
3. Commit the file and this README together.
