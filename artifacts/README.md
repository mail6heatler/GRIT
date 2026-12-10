# Artifacts

Every published GRIT page lives in this folder: one HTML file per page, and one row per page below.
These are documentation, not app code. Each page is private to the owner until shared from claude.ai.

| File | Published title | Link | What it is | Last published |
|---|---|---|---|---|
| `story.html` | GRIT first 90 days | https://claude.ai/artifact/Uw57nfkq4tmyUS6fp6mqEH | Plain-English story of a Bangladeshi beginner's first 90 days with GRIT: 9 chapters with phone screens, a 90-day trend chart, all 26 features in one line each, honest limits | 2026-12-10 |
| `demo.html` | GRIT day walkthrough | https://claude.ai/artifact/G5StV2KUYGN4LTyLctDB7Q | 96-second animated walkthrough: one day tapped through on the phone, then the same app on a PC. 10 chapters, scrubber, `#chapter` links | 2026-12-10 |
| `atoz.html` | GRIT A to Z | https://claude.ai/artifact/AycbaRGSwX486X5GLBSWqB | The online-first, $0 proposal: 3 looks, pipelines, A–Z features, tools, stages, free-limit meters, decision form. **Awaiting the user's go** | 2026-12-10 |
| `ui.html` | GRIT Phone Screens | https://claude.ai/artifact/5eS3h9cEZMZZpPsRJUJRny | 5 interactive app screens, dark and light. Reference for Stage 2 UI | 2026-12-05 |
| `promo.html` | GRIT Promo Reel | https://claude.ai/artifact/CfqV2yxRomx8FmrKBjn3Ns | Animated promo reel, 10 timed scenes | 2026-12-05 |
| `overview.html` | GRIT Build Plan | https://claude.ai/artifact/B8g9ZBb816FWwrGKcHFGjE | Original plain-English overview. Describes the offline-only plan; `atoz.html` replaces it once approved | 2026-12-05 |

## Republishing

The server needs the artifact's slug (UUID) to publish a new version over an existing page.
Publish the file as `index.html`. Before you republish, check the live version with `get_artifact`.

| File | Slug |
|---|---|
| `story.html` | `e23371d1-af5d-4853-8684-361f86e69b52` |
| `demo.html` | `7a180241-0e1c-4056-bb3f-e16d9b76dc8b` |
| `atoz.html` | `50c9d601-8e15-4096-a211-eac689f22f26` |
| `ui.html` | `259e8270-c3c2-46fa-aeb0-80311abd51c2` |
| `promo.html` | `5e80aadd-a5c5-4c13-b1c9-1265e7aa5424` |
| `overview.html` | `520db7ef-2180-4e04-80e0-1f006f40b1bd` |

## Adding a new page

1. Write it here as `artifacts/<short-name>.html`.
2. Publish it, then add a row to both tables: link, slug, one-line description, date.
3. Commit the file and this README together.
