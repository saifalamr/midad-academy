# Phase 7 Batch B comparison

The eight `*-comparison.webp` files place original Stitch HTML on the left and the implemented page on the right at 390px and 1024px. Matching `*-reference.png` and `*-implementation.png` files contain full captures. `metrics.json` records mean absolute RGB difference (0–255) over the shared image height. These numbers include differences in content and page height.

| Screen | 390px | 1024px | Remaining difference |
| --- | ---: | ---: | --- |
| Educational progress | 13.10 | 10.87 | Stitch assigns sample skill percentages and level milestones; the app displays teacher-recorded skill states and actual course completion. |
| Educational reports | 17.23 | 8.95 | Stitch shows two sample reports from different children; the app scopes reports to the selected child and shows only published evaluations. |
| Attendance | 15.40 | 9.93 | Stitch has sample attendance, upcoming sessions, and makeup approvals. The app shows verified attendance and real request states, with child/course filters. |
| Homework monitoring | 14.50 | 7.50 | Stitch has three sample graded records; the fixture contains real-shaped pending and published submissions with calculated grades. |

Captures use local IBM Plex Sans Arabic and Material Symbols fonts, Arabic RTL, light theme, a fixed browser date, matching 390px/1024px widths, and a controlled family fixture. They retain the original HTML unchanged. The real application never uses the fixture. Child and course controls add UI that is absent on Stitch's mobile samples; they are required for authorized monitoring. The browser suite also checks 320–1440px, English LTR, Arabic RTL, and dark mode.

To regenerate with the web dev server on `localhost:3000`: `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium node scripts/visual/phase7-b-compare.mjs`. The script compiles the reference Tailwind CSS locally because the reference CDN is unavailable.

## Data and rollout

Batch B adds no migration. Apply the pending Batch A migration `20261211090000_parent_child_profile` and all earlier pending migrations before deploying the Phase 7 API and web builds. The monitoring endpoint is parent-scoped and read-only. Per-skill percentages and level milestones need approved teacher/admin assessment criteria; reports require teachers to publish evaluations. Booking, makeup approval, and account controls remain future Phase 7 work. No hosted database or deployment was changed here.
