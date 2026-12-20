# Phase 10 Batch B visual verification

The ten original Stitch HTML files remain unchanged. `phase10-b-compare.mjs` captured each reference and the React implementation at 390 × 844 and 1024 × 768 using the same browser, Arabic font, light theme, and viewport. The implementation used controlled API fixtures; Stitch contains static example records, so the pixel differences below include different text, counts, and dates. They are **not** a claim of pixel parity.

| Screen | 390px mean absolute difference /255 | 1024px mean absolute difference /255 |
| --- | ---: | ---: |
| p11-08 Curriculum hierarchy | 19.84 | 4.36 |
| p11-09 Curriculum builder | 10.68 | 5.23 |
| p11-10 Educational content | 12.51 | 7.33 |
| p11-11 Courses | 4.97 | 2.97 |
| p11-12 Course builder | 7.77 | 7.70 |
| p11-13 Applications | 9.48 | 7.54 |
| p11-14 Scheduling | 12.93 | 5.32 |
| p11-15 Classroom monitoring | 10.06 | 6.94 |
| p11-16 Placement tests | 6.52 | 3.48 |
| p11-17 Assessment builder | 12.81 | 9.73 |

All twenty pairs have equal heading position and main width, zero horizontal overflow, and no browser page errors. Checks at 320px and 1440px in light and dark themes found no horizontal overflow. Six principal create/action dialogs opened in browser smoke checks. The largest remaining difference is the 390px curriculum hierarchy, where reference sample cards and controlled API data differ. Live classroom connection quality is not available from the existing admin API, so the interface shows an unavailable value instead of inventing a measurement. The captures do not prove exact parity for dynamic record content or end-to-end backend flows.

Each `p11-XX-reference-{390,1024}.png` is paired with `p11-XX-implementation-{390,1024}.png` in this directory. `measurements.json` holds the per-screen geometry, pixel difference, responsive checks, interaction checks, and page errors.

## Verification and deployment notes

- Full API suite: 90 passed, 0 failed. Three targeted Batch B API tests passed again after the final content-attachment changes. API and web TypeScript checks, Prisma validation, API production build, and web production build passed.
- Pending migration: `20261220100000_admin_curriculum_content`. It adds nullable course curriculum linkage, course publication status with a `PUBLISHED` default, nullable rubric weights/thresholds, and new curriculum/content tables. Existing records retain their published behavior; no existing table or row is deleted. New tables use RLS and restricted direct grants.
- For a future approved deployment: back up the database; deploy the additive migration before starting the new API; deploy the API before the web client. Roll back application releases first if needed. Retain the additive schema during rollback to avoid losing newly authored data. No hosted migration or deployment was performed here.
- The existing media upload service still requires its configured Cloudinary environment. Placement thresholds and weights are stored for admin configuration; teacher review remains responsible for level decisions. Staff-facing Game City entitlement and content controls outside these ten screens remain for later batches.
- Batch A follow-ups remain: durable account suspension, policy for removing a course's sole teacher, durable per-device session inventory, and complete English localization of admin surfaces.
