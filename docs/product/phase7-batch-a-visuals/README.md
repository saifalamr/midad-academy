# Phase 7 Batch A visual review

The `*-reference.png`, `*-implementation.png`, and `*-comparison.webp` files capture p8-01 through p8-04 at 390px and 1024px. The comparison image places the original Stitch reference on the left and the React screen on the right. `metrics.json` records mean absolute RGB pixel difference (0–255) over the shared image height; this is a diagnostic measurement, not a visual acceptance score.

| Screen | 390px MAE | 1024px MAE | Remaining content difference |
| --- | ---: | ---: | --- |
| Parent dashboard | 20.66 | 14.78 | Reference includes sample booking, messaging, renewal, and notices; implementation uses actual lessons, enrollments, homework, published reports, and existing actions. |
| My children | 9.56 | 2.52 | Real educational values and authorized avatars replace sample data. |
| Add/edit child | 7.89 | 2.64 | Existing independent student-login password control adds height; level remains teacher-assigned and uneditable. |
| Child overview | 9.97 | 1.92 | Actual attendance, progress, rewards, lessons, and reports replace sample metrics. |

The captures use the same Arabic fixture family, local IBM Plex Sans Arabic and Material Symbols fonts, light theme, 900px viewport height, and fixed browser date/timezone. Reference content is static HTML, so not every sample string or card count can be normalized to the live, authorized data without fabricating activity. Image assets load in both captures. Responsive checks cover 320, 390, 768, 1024, and 1440px in English LTR/dark; the visual captures cover Arabic RTL/light. The original Stitch HTML is unchanged.

To regenerate: run the web dev server on `localhost:3000`, then `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium node scripts/visual/phase7-a-compare.mjs`. The script compiles reference CSS from the four HTML files locally, without relying on the unavailable Tailwind CDN.

## Migration and rollout dependency

`20261211090000_parent_child_profile` adds optional birth date and home language columns and an empty-default preference array to `StudentProfile`. It changes no existing row or child credentials. Apply all earlier pending migrations in order, then this migration, before deploying the API and web code. Back up the hosted database first. No hosted migration or deployment was performed in this batch. Teacher messaging, booking, renewal, parent PIN/account switching, and parental controls remain assigned to later Phase 7 batches.
