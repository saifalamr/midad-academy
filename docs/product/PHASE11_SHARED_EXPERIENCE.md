# Phase 11 — Shared and system experience

## Scope and behavior

The five p12 Stitch HTML files remain unchanged under `design/stitch/screens/shared-states/`. They are composite reference sheets: each places multiple example states side by side. Production routes render one real state at a time, without copying the reference's fictional appointment, student, progress, or maintenance ETA.

- p12-01: shared loading, skeleton, empty, success, retry/error, and offline presentations. The route loader and connection retry now use the shared styles.
- p12-02: the existing accessible dialog provider uses the reference modal shape and spacing; shared menu and pagination controls are available. Admin account pagination uses the shared control. The admin maintenance and announcement confirmations use the dialog provider.
- p12-03: shared search/filter control is used in admin people management. Standalone forbidden, expired-access, and locked-content states use the reference cards. Access decisions remain on the server.
- p12-04: 404 and 500 boundaries and the maintenance view use the reference art and colors. The maintenance view does not show the sample 20-minute ETA or 08:30 time.
- p12-05: selected language and theme set the root HTML attributes before hydration and remain synchronized with preferences. Shared states support Arabic RTL, English LTR, and dark surfaces.

## Maintenance enforcement

`AcademySettings.maintenanceEnabled` defaults to false. The API reads it on every protected request and responds with `503 MAINTENANCE_MODE`, `Retry-After: 60`, and `Cache-Control: no-store` when active. Health/status, public course catalog, existing informational routes, login and MFA enrollment/challenge/recovery, and signed provider webhooks remain available. A verified admin must pass the existing live user/session and enabled-MFA checks to access admin APIs and toggle maintenance. Every toggle uses version checking, an advisory lock, and an audit event. The public status endpoint is informational; server-side request gating remains authoritative if the web client is stale or offline.

## Pending migration and deployment order

1. Back up the hosted database and confirm a restore point. Do not apply this migration without approval.
2. Apply `20261224100000_shared_maintenance`. It adds one non-null Boolean column with a database default of `false` to `AcademySettings`; existing rows and all educational/financial records are retained. No table, RLS policy, or direct Data API grant changes are made.
3. Deploy the API, then the web. The old API is compatible with the added column. The new API requires the migration before startup. No new environment variables are required; existing `STAFF_MFA_ENCRYPTION_KEY` must remain valid for admin login.
4. Verify maintenance is false, public information and admin MFA login are accessible, and a verified admin can enable then disable maintenance in an approved test window.

Rollback: disable maintenance through an MFA-verified admin before rolling back the web and API. Leave the additive column in place to avoid data loss. Restore from the backup only if a separate migration failure requires it. No hosted migration, deploy, or data reset was performed in this branch.

## Visual evidence

`phase11-visuals/` contains original and implemented captures at 390px and 1024px with identical browser fonts and viewport sizes, plus measured overflow and card widths. The reference sheets include multiple simultaneous demonstration states, whereas production pages render one applicable state. Full-page pixel difference scores would mostly measure that composition difference and the intentionally omitted fictional data. Inspect the corresponding state card instead. Mobile implementation overflow is zero in the recorded captures.

## Verification and remaining test debt

- Isolated full API suite: **95/95 passed**, including maintenance defaults, MFA-verified admin recovery, role blocking, public catalog, and audit events.
- API and web TypeScript checks, Prisma validation, and API/web production builds passed.
- Full browser suite: **33 passed, 41 failed, 1 skipped**. Both Phase 11 browser tests passed, as did the Phase 10 Stitch navigation checks. Representative failures expect the retired workspace or direct teacher/admin login without mandatory MFA; other legacy browser failures still require triage. This suite is not a passing release gate and must be updated against approved role flows before promotion. No security controls were relaxed to make old selectors pass.
- Final production-build visual captures and 100 responsive/language/theme checks are in `phase11-visuals/`.

### Local stabilization after 389986ee

- Parent child-management and password recovery tests follow current Stitch labels. Recovery checks include password confirmation and reject internal errors anywhere in the page body. The opening test checks reduced motion on the shared loading track.
- At 768–1023 px the hamburger menu linked to five missing mobile anchors. The header and sections now share the same 767 px media query. The browser check verifies all five destinations at seven widths. Header spacing and course card padding were corrected after reproducing overflow and excessive card height. The card test waits for the replacement layout before measuring, retaining the height limits and checking dark mode.
- Web production build, API and web type checks, navigation route checks and Prisma schema validation passed locally. Prisma used bundled schema WASM and engine-free type generation. The native Prisma 5.22.0 download returned HTTP 403 under the Cloud network policy. The API build stopped at generation, all 95 API cases failed in shared setup, and both browser runners stopped at preview seed. Local PGlite and LiveKit started. The existing conditional classroom test requires the dedicated LiveKit command.
- To resume, allow binaries.prisma.sh, regenerate the pinned native client, and rerun the API build and full suites against ephemeral PGlite. Confirm real staff MFA enrollment and challenge, maintenance enable/disable, protected role recovery, and classroom media exchange. No hosted changes were made. The release gate remains open.
- At ce9987d, 33/33 selected browser cases passed in 1.3 minutes with production Next.js, test fixtures and a temporary local anonymous API response (401 for auth/me, empty catalog unless intercepted). These include mocked maintenance and teacher MFA flows. The card case also passed three consecutive runs. The other 42 cases remain unverified. The historical count of 41 failures does not identify individual cases.

### Stabilization with native Prisma engines

The original report at `389986ee` recorded totals without per-test artifacts. We reconstructed the 41 cases from a production-build run at `9eb4ad24` (35 failures, 39 passes and one conditional media test) and a separate replay of the three previously changed specs at `389986ee` (10 failures in 14 tests, four overlapping the later run). The replay used separate loopback ports and the same locked dependencies.

| Browser specs | Cases | Diagnosis and correction |
| --- | ---: | --- |
| entry-feedback, phase7-parent-a, workspace-focus (earlier six) | 6 | Two obsolete recovery forms, two homepage expectations, child management and the opening loader. Updated navigation, password confirmation, secret redaction and reduced-motion checks. Repaired the missing tablet anchors and compact layout. |
| academy-conversation, academy-workflow, phase3-workflow, reports | 4 | Staff tickets now require MFA. Follow child navigation and inspect enrollment, private drafts and published reports in their respective views. |
| academy | 8 | Cover grading before completion, celebration and notes, teacher courses and logout, parent navigation, calendar export, retry after a service error, final grades, signed-in home and session expiry. Restored the calendar action, sign-out control and mobile remember option. |
| admin, admin-responsive, admin-workspace, admin-theme-account, admin-session-details | 6 | Verify current registration, MFA, Stitch actions, saved theme, notifications and detailed attendance. Keep the distinct full management forms and drawer tests. Repaired section history, destinations and the scheduling link to attendance. |
| entry-feedback (remaining) | 2 | Restore dismissible, reopenable login errors and verify sign-out after MFA. |
| journey, lobby | 5 | Check schedule retry, device toggles, denied or late camera access and orphan-room recovery. A waiting room is a valid state. Muted entry releases late media tracks. |
| notifications, parent | 3 | Contact updates sent a read-only email. Submit allowed fields with international phone formatting. Check linked-child data and observation without device access. |
| role-workspaces, workspace-focus (remaining) | 3 | Test Stitch home actions and the shared drawer on routes that render it. Prevent stale student preferences after leaving a screen. Fit the student header at 1024 px and workspace controls at 320 px. |
| homework, session-materials, whiteboard, writing | 4 | Cover both homework editors, frozen material order, two-participant drawing and recoverable writing. Restore ordered materials, embedded exercises and reachable writing tasks. Wait for authenticated board access and require a live session for students. |

The original conditional classroom case needs a real LiveKit process, fake browser media devices and the local WebSocket origin in the production build. The isolated board test checks student denial before setting the local session live. The media journey exercises the real teacher start endpoint. Two added regression tests cover maintenance recovery and service failure handling.

The test runner uses separate in-memory PGlite previews for groups of staff journeys. Each preview uses the normal MFA enrollment and challenge endpoints and a temporary private authenticator directory. Production rate limits and authorization rules remain in effect. For complete local coverage, build with the WebSocket origin and run `LIVEKIT_SERVER_BINARY=/absolute/path/livekit-server npm run test:e2e`. CI supplies LiveKit separately in `test:classroom`.

### Final local verification

- At `61be92c`, the complete integrated browser command passed **77/77**, including the real local LiveKit classroom. No tests were skipped or retried in this run. All 75 original cases and two additional regressions ran. The teacher report test establishes separate HttpOnly browser sessions and checks the published response, persisted note and locked editor on reload. The classroom submits through the Stitch canvas. The writing journey checks the embedded SVG editor separately.
- API **95/95**, navigation, writing, calendar and deployment checks **11/11**, TypeScript **8/8 tasks**, both production builds and native Prisma 5.22 generation and schema validation passed. Maintenance blocked the student with a non-cacheable 503 and retry guidance. An administrator signed back in with MFA, disabled maintenance from settings and restored the same student's access.
- Web application revision `b63f5a3`. The API, database packages and design references remained unchanged from `389986ee`. All 166 mapped HTML references exist and the set of 140 Next.js page paths is unchanged. This inventory check does not certify visual parity for every viewport. All data fixtures were local. No hosted migrations, deployments or merges were performed.
- Separate repository lint remains red. The unchanged API has six errors. Web lint reports 158 errors and 154 warnings, compared with 160 errors and 154 warnings in the original checkout. Comparing file paths, rules and diagnostic messages found no new web findings. Existing lint failures can still block CI.

### Code quality follow-up to `05051ab`

The previous lint debt is resolved. The initial scan found 164 errors and 154 warnings. The existing four lint tasks and direct ESLint checks with `--max-warnings=0` passed. The rules, file coverage, tests, dependencies and lockfile were unchanged.

| Batch | Initial diagnostics | Correction |
| --- | ---: | --- |
| API · `58106be` | 6 errors | Use type-only imports for Fastify and Prisma, remove unused imports and use the submitted version in optimistic locking. Keep private student IDs out of public leaderboard entries. |
| Web hooks and unused code · `fa37057` | 12 errors, 7 warnings | Remove unused bindings. Stabilize application, placement and game callbacks, keep explicit admin refreshes on the effect, and track the active child by ID for parent controls. |
| Internal navigation · `38fdb69` | 146 errors | Replace 111 distinct internal anchors reported by the route rule with Next.js links. Keep destinations and accessible labels, with speculative prefetching off. |
| Images · `c292435` | 147 warnings | Use Next.js Image for 58 local image references and 89 expression-based sources. Supply dimensions and retain eager loading. Load dynamic and protected sources directly, including MFA setup QR codes and classroom resources. |

A syntax-tree comparison with the starting commit checked image sources, link destinations, classes, accessible labels and event handlers across 77 changed web files. All 166 mapped Stitch HTML references were present and the design tree was unchanged. This was an inventory and behavior check, not a new visual approval of every screen.

#### Acceptance results

| Check | Result |
| --- | --- |
| Repository ESLint and zero-warning checks | 0 errors, 0 warnings |
| Integrated browser suite on `c292435` | 77/77 passed in one run, 0 skipped, including real local LiveKit, MFA and maintenance recovery |
| Isolated API suite on the corrected API source | 95/95 passed, 0 skipped |
| Navigation, writing, calendar and deployment regression tests | 11/11 passed |
| Full TypeScript checks | 8/8 tasks passed |
| Pinned Prisma 5.22.0 | Client generation and schema validation passed |
| Production web and API builds | Both passed |

The API source stayed unchanged after `58106be`. The final application revision was `c292435`. This verification used local PGlite, Playwright Chromium and LiveKit. It did not exercise hosted provider credentials or change hosted data. No outstanding acceptance blockers.
