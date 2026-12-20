# Phase 10 Batch A visual and functional evidence

The eight original Stitch HTML files remain unchanged. The paired captures use the same viewport and fonts. Implementation captures use a controlled browser fixture; production screens fetch authorized records. The reference contains example people, counts, payments, and activity that are deliberately not inserted into the application.

| Screen | 390px reference / implementation | 1024px reference / implementation | Heading offset (390 / 1024) |
|---|---|---|---|
| p11-01 Dashboard | [ref](p11-01-reference-390.png) / [app](p11-01-implementation-390.png) | [ref](p11-01-reference-1024.png) / [app](p11-01-implementation-1024.png) | 0 / 0 px |
| p11-02 Users | [ref](p11-02-reference-390.png) / [app](p11-02-implementation-390.png) | [ref](p11-02-reference-1024.png) / [app](p11-02-implementation-1024.png) | 0 / 0 px |
| p11-03 Students | [ref](p11-03-reference-390.png) / [app](p11-03-implementation-390.png) | [ref](p11-03-reference-1024.png) / [app](p11-03-implementation-1024.png) | 0 / 0 px |
| p11-04 Student profile | [ref](p11-04-reference-390.png) / [app](p11-04-implementation-390.png) | [ref](p11-04-reference-1024.png) / [app](p11-04-implementation-1024.png) | 0 / 0 px |
| p11-05 Parents | [ref](p11-05-reference-390.png) / [app](p11-05-implementation-390.png) | [ref](p11-05-reference-1024.png) / [app](p11-05-implementation-1024.png) | 0 / 0 px |
| p11-06 Teachers | [ref](p11-06-reference-390.png) / [app](p11-06-implementation-390.png) | [ref](p11-06-reference-1024.png) / [app](p11-06-implementation-1024.png) | 0 / 0 px |
| p11-07 Teacher assignment | [ref](p11-07-reference-390.png) / [app](p11-07-implementation-390.png) | [ref](p11-07-reference-1024.png) / [app](p11-07-implementation-1024.png) | 2 / 0 px |
| p11-33 Admin security | [ref](p11-33-reference-390.png) / [app](p11-33-implementation-390.png) | [ref](p11-33-reference-1024.png) / [app](p11-33-implementation-1024.png) | 0 / 0 px |

All 16 main widths match their references; implementation horizontal overflow is 0px. The 2px mobile teacher heading difference comes from the fixture's shorter qualification text. See [measurements.json](measurements.json). Static sample transactions, fictitious alerts, unsupported percentage grades, and stock avatars are excluded from production views. The resulting content height and pixels differ by design.

## Verification

- Full API suite: 87 passed, 0 failed. Final targeted administration tests: 6 passed; final Phase 10 tests: 2 passed.
- API and web TypeScript checks, Prisma schema validation, and API/web production builds passed.
- Browser captures and route checks: eight screens at 390px and 1024px, no page errors or horizontal overflow.
- No Prisma schema or migration changes; no hosted database, deployment, or merge action.

## Remaining limits under the no-database-change instruction

- Persistent account suspension needs an account status field. Revoking tokens alone would not prevent a new login, so the Stitch disable control is not presented as functional.
- Removing the only course teacher requires a nullable assignment or replacement rule. The current course model requires a teacher; authorized reassignment remains available in the legacy course tool.
- Per-device active-session enumeration needs durable session records. The security screen shows actual MFA state and recovery-code count and can revoke all sessions, but cannot invent device/location records.
- Admin screens currently follow the supplied Arabic Stitch references. Full English admin copy requires a dedicated localization pass.

Existing staff MFA uses `STAFF_MFA_ENCRYPTION_KEY`; admins without enrollment are guided through setup on the next login. No new environment variable is required.

## Final stabilization update

The final pass adds durable suspension, audited teacher replacement, and tracked device sessions through `20261223100000_admin_account_controls`. The earlier Batch A gap and no-migration notes above describe the initial Batch A snapshot and are superseded by [final stabilization](../phase10-final-stabilization.md). Updated captures and numerical MAE are in this folder's `measurements.json`.
