# Repository consolidation evidence — 2026-11-29

This is an evidence record, not approval to deploy or delete branches. [TEST operations](render-preview.md), [critical journeys](ui-journey-checklist.md), and [GitHub Issues](https://github.com/saifalamr/midad-academy/issues) hold current operational instructions and tasks.

## Baseline and preservation

- Vercel TEST project `saypos-site/midad-academy-preview`: alias `midad-academy-preview.vercel.app`, deployment `dpl_EA8s8t7PeEbAXHap6GvBSsonvnJe`, READY, source `ff7c9728b9afc22786d8a92a773bc63655c67f32` (`feat/role-workspaces-20261129`).
- Render TEST service `midad-test-api`: deploy `dep-dc5k8u5bedkc73errk60`, live, source `2b30f66467759565b19d465f0e77f8a34a34b360` (`fix/client-ready`). Its actual service has automatic commit deployment, root directory at repository top and `/api/ready` health path.
- `staging` was created at `ff7c9728` by pointing to the existing linear PR #32 → #33 history. No application replay, rebase, squash, or merge from old `main` occurred. `main` is `6ac82625` and was not touched.
- New remote checkpoint: `backup/governance-preconsolidation-20261129` at `ff7c9728`. Existing `backup/pre-deployed-baseline-20261125` remains at `914c708b`. A verified complete Git bundle containing the then-current refs is `/workspace/midad-governance-backup-20261129/all-refs.bundle`, SHA-256 `39a73f04715684596cb98d28bc1c96ec0c5e14a4d188f6948f4d28c495069a4d`. The bundle is local and should not be the only durable backup.
- PR #31 is independent instructions/skills. This candidate retains its five skills with verified MIT licensing and excludes `impeccable` pending license/security resolution. PR #32 (`c3dbdaa`) and #33 (`ff7c9728`) are stacked frontend changes; PR #33 is the deployed web implementation. Neither changes API or database schema.

The application tree under `apps/`, `packages/`, and `tests/` must remain byte-identical to `ff7c9728` in the governance candidate. This source equivalence is strong preservation evidence but does not prove every hosted interaction. Hosted authenticated role, media, provider, and real-device checks remain separate acceptance work in [issue #35](https://github.com/saifalamr/midad-academy/issues/35).

## Local comparison and test evidence

The governance candidate has no diff under `apps/`, `packages/`, `tests/`, or `package-lock.json` relative to `ff7c9728`; the API and database package are also unchanged relative to `2b30f664`. Local fixture screenshots were captured for `/`, `/login`, `/register`, `/admin`, `/parent`, `/student`, and `/teacher` at 390, 768, and 1440 px. All 21 navigated to the intended route, returned HTTP 200, and had no document-level horizontal overflow. The manifest and PNGs are in `/workspace/midad-governance-backup-20261129/screenshots/`. These are local seeded previews, **not screenshots from hosted TEST**. The exact application tree equivalence is the before/after source comparison; hosted visual acceptance and live classroom screenshots remain unverified.

Local checks on the unchanged application source: `npm run build`, `npm run lint`, `npm run type-check`, `npm run test:api` (52/52), `npm run test:calendar` (2/2), `npm run test:deploy` (3/3), workflow YAML parse, and hosted-script syntax passed. `npm run test:e2e` returned 52 passed, 5 failed and 1 real-media test skipped. The failures are recorded in [issue #41](https://github.com/saifalamr/midad-academy/issues/41), with exact selectors and output. No application or test code was changed to make the gate pass. A fresh `npm ci` was blocked by this environment's npm cache path; the existing dependency tree was used after confirming the lockfile was byte-identical. GitHub CI must validate a fresh install.

## Functionality inventory to preserve

Public Arabic RTL home, informational and account entry pages; parent-only self-registration; admin course, people, enrollment, session, material, homework, notification and account actions; parent child switching, applications, conversation, schedule, homework, writing progress, reports and live observation; student course learning, writing, mixed homework, progress and classroom; teacher class preparation, schedule, reports, grading and roster; LiveKit audio/video, media moderation, whiteboard, assigned materials, picture-in-picture and class lifecycle. Preserve family isolation, browser cookie/CSRF controls, API role checks, media grants, Prisma migrations, and all existing tests. The full route checklist is in `ui-journey-checklist.md`.

## Infrastructure and acceptance gaps

- The Supabase TEST project reference is `azovwciyjhdvxsffhgth`; the currently configured Render connection's project reference has not been independently verified without exposing the secret. Hosted backup availability and restore success are also unverified ([issue #36](https://github.com/saifalamr/midad-academy/issues/36)).
- Render automatic deployment from `fix/client-ready` is verified. Vercel deployment triggers, GitHub branch protection/rulesets, production isolation, and monitoring/alerting require read-only evidence ([issue #37](https://github.com/saifalamr/midad-academy/issues/37)). The Vercel project reports SSO protection for deployments except custom domains; hosted browser access may require the authorized account.
- Direct `curl` from this execution network to the TEST web and `/api/ready` was blocked by the network proxy with HTTP 403 before reaching the service. This is not evidence of a service error. The Render connector reported the API deploy live; it does not prove health at request time.
- The image matching homework controls were reported unresponsive during human TEST; automated coverage does not close [issue #34](https://github.com/saifalamr/midad-academy/issues/34).

## Historical merged branch assessment

GitHub reports PRs #1–#30 merged into `fix/client-ready`. For each PR, the retained remote branch tip still equals its original PR head, the stable patch ID of the PR's base-to-head diff equals the patch ID of its merge-parent-to-merge diff, and that merge commit is an ancestor of `staging`. The open PRs #31–#33 are based on `fix/client-ready` or the active stacked PR #32 head, not one of these retained historical heads. This checks source patch equivalence and no post-merge commits. Current TEST frontend is descended from these merges. It does not by itself prove every runtime behavior. No branch was deleted. The following heads are **deletion candidates only after separate approval**, after checking external deployment references at deletion time:

| PR | Retained branch | Original head |
| --- | --- | --- |
| 1 | `review/deployed-test-baseline-20261125` | `d39f86e7c` |
| 2 | `verify/parent-writing-hosted-20261125` | `9bc700a21` |
| 3 | `fix/loading-logo-center-20261125` | `8116acf7c` |
| 4 | `feat/flexible-course-ages-20261125` | `6703b2828` |
| 5 | `fix/admin-session-materials-20261125` | `90b31649e` |
| 6 | `fix/teacher-clock-controls-20261126` | `9a25d6c25` |
| 7 | `fix/whiteboard-call-pip-20261126` | `2124da14f` |
| 8 | `fix/parent-live-presence-20261126` | `a6342549b` |
| 9 | `fix/classroom-narrow-toolbar-20261126` | `292839f45` |
| 10 | `feat/academy-conversation-notices-20261126` | `f5b748be0` |
| 11 | `fix/classroom-short-phone-board-20261126` | `0e3560862` |
| 12 | `fix/classroom-foldable-overflow-20261126` | `bc27e267c` |
| 13 | `fix/classroom-color-row-20261126` | `98287fe5d` |
| 14 | `test/classroom-overflow-origin-20261126` | `e0303eb9f` |
| 15 | `fix/classroom-control-label-20261126` | `04b95b249` |
| 16 | `feat/arabic-feedback-20261126` | `8cc170201` |
| 17 | `fix/classroom-focus-label-20261126` | `f53025913` |
| 18 | `fix/classroom-short-focus-height-20261126` | `f07a65ad5` |
| 19 | `feat/writing-flow-clarity-20261126` | `bc64291a7` |
| 20 | `fix/classroom-pip-toolbar-layer-20261126` | `84ce8f2f0` |
| 21 | `test/classroom-shape-active-20261126` | `790f9c6c9` |
| 22 | `fix/register-response-drain-20261126` | `40c8d13fa` |
| 23 | `fix/classroom-writing-link-20261126` | `54ea62016` |
| 24 | `feat/homework-image-matching-20261126` | `6963c817e` |
| 25 | `feat/public-home-20261127` | `4e3a7e0b6` |
| 26 | `feat/glass-public-home-20261127` | `6c975cdfd` |
| 27 | `feat/home-polish-20261127` | `b17a5ec74` |
| 28 | `feat/auth-glass-20261127` | `6d7e83aec` |
| 29 | `feat/admin-workspace-20261127` | `5277ae484` |
| 30 | `feat/admin-polish-theme-20261127` | `10433adcd` |

The backup branches, `fix/client-ready`, `staging`, and the active PR #31–#33 branches are **not** deletion candidates. PR #31's unlicensed skill is preserved in its existing review branch rather than silently discarded.

## Technical debt, without a consolidation refactor

1. **Classroom page** (`apps/web/src/app/classroom/[roomId]/page.tsx`, 2,220 lines): when a focused classroom change is needed, consider extracting role-bound media controls, whiteboard focus/PiP state, and session lifecycle separately. First capture real-media behavior and authorization tests; do not change LiveKit state boundaries during governance work.
2. **Admin page** (`apps/web/src/app/(dashboard)/admin/page.tsx`, 936 lines): extract cohesive people/course/session panels only with a related feature or bug, retaining API calls and navigation. Avoid another dashboard redesign.
3. **Global CSS** (`apps/web/src/app/globals.css`, 973 lines): move a narrow, stable component rule group only after visual snapshots across themes and viewports show equivalence. Keep tokens and RTL cascade intact.

Track these in [issue #39](https://github.com/saifalamr/midad-academy/issues/39). There is no line-count-only rewrite in this consolidation.
