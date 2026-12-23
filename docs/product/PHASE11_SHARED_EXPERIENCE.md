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
