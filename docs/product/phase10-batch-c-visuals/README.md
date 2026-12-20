# Phase 10 Batch C verification

Original Stitch HTML remains unchanged. The paired `p11-XX-reference-{390,1024}.png` and `p11-XX-implementation-{390,1024}.png` files cover all five screens in the same browser, Arabic font, viewport and light theme. `measurements.json` contains geometry, pixel difference, responsive and dialog checks. The controlled implementation fixture resembles the Stitch sample but cannot make dynamic records and configured economy values identical. Pixel values include those content differences; exact pixel parity is **not** established.

| Screen | 390px mean absolute difference /255 | 1024px mean absolute difference /255 |
| --- | ---: | ---: |
| p11-18 Game City management | 7.03 | 6.16 |
| p11-19 Game content builder | 13.91 | 8.07 |
| p11-20 Gamification management | 12.34 | 6.82 |
| p11-21 Rewards store | 8.27 | 4.09 |
| p11-22 Virtual pets | 8.20 | 3.33 |

All ten captures matched heading position and main width, with no page errors or horizontal overflow. Extra checks at 320px and 1440px found no overflow. The primary create dialog opened on each screen at both reference widths. p11-19 retains the largest difference: its authoring form uses actual saved game content and offers question entry for six templates, while Stitch shows a fixed example. p11-20 displays configured rule and rank values; p11-18 omits the reference's invented daily session counts. Store and pet action buttons remain visible to keep editing functional. Browser checks use mocked API responses; API tests exercise real route logic against an isolated local database.

## Functional and release notes

- Game worlds, level/course access, game definitions and versions, verified pronunciation uploads, challenges, timezone, XP/coin/course-point rules, store items, collectible cards, pet definitions and stages, and ranks use the existing services. Student and teacher screens consume their published records through existing APIs. Existing game scoring, unique reward keys, purchase transactions and ownership rules remain intact.
- Admin route authorization and staff MFA are enforced server-side. Successful admin mutations are covered by the existing audit hook; new Batch C challenge and unpublish actions also write transaction audit events. Card audio marked verified must match an approved audio asset.
- Full API suite: **91 passed, 0 failed**. Targeted Batch C test: **1 passed**. API/web TypeScript checks, Prisma validation, API build and web production build passed. These local checks do not represent hosted TEST acceptance.
- **No Batch C migration** was necessary. The prior Phase 10 Batch B migration, `20261220100000_admin_curriculum_content`, remains pending for a future approved deployment. Apply all outstanding additive migrations in order before deploying the new API, then deploy web. Back up the hosted database first. No deployment or hosted migration occurred.
- Pronunciation upload requires the existing Cloudinary configuration and a human admin to check and verify recordings. Final educational content, reward amounts, prices, level access and evolution thresholds must be entered by authorized staff; none are seeded from the Stitch examples. Batch A account-management follow-ups remain open for final Phase 10 review.
