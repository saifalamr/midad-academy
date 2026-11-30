# Midad TEST release configuration

Current service IDs, deployed SHAs, readiness checks, backups, and acceptance limits are maintained in [the TEST runbook](render-preview.md). This file describes the intended release procedure; it does not change any live setting. The former Railway plan is obsolete: the active API is on Render.

## Existing service boundaries

| Surface | Verified configuration on 2026-11-29 |
| --- | --- |
| Web | Vercel team `saypos-site`, project `midad-academy-preview`, alias `https://midad-academy-preview.vercel.app`, Next.js in `apps/web` |
| API | Render service `midad-test-api` (`srv-dbvgv23rjlhs73btn340`), `https://midad-test-api.onrender.com`, branch `fix/client-ready`, automatic deploy on commit, root at repository top |
| API build/start | `npm ci --include=dev && npm run build:api`; deployment check, Prisma migration deploy, then `node apps/api/dist/index.js` |
| Database | Test Supabase project reference `azovwciyjhdvxsffhgth` is known, but the current Render secret-to-project mapping still requires a privileged, value-free verification. Do not assume it from this document. |

The frontend's deployment source was `ff7c9728` while the API was `2b30f664` at the last check. Frontend-only changes can have a different SHA from the API. Confirm compatibility through build, API, browser, and hosted tests; record both versions separately. Do not change Vercel production target, branch mapping, domain alias, Render auto-deploy, or database environment variables as part of repository governance.

## Candidate and acceptance

1. Start from verified `staging`; review the application tree against the deployed baseline. Build and run lint, type-check, API, browser, classroom/LiveKit where available, and deployment configuration checks. Preserve all current authorization tests.
2. Record a release candidate: frontend commit and Vercel deployment ID, backend commit and Render deployment ID, database migration state, test run links, screenshot comparison, and human-test status. Unknown values must be marked unverified.
3. Independently verify the candidate before changing the stable TEST alias. A TEST deployment replacement requires separate approval. Test teacher/student media on two devices, parent cross-family isolation, matching homework clicks, uploads, notifications, and relevant payment/email providers when configured. A ready health check alone is insufficient.
4. Keep client production separate. Do not point TEST at a client database or reuse production provider credentials. Production needs its own approved infrastructure, backup/restore evidence, migration review, monitoring, and manual acceptance.

## Proposed transition of TEST to `staging` (approval required before changing settings)

1. Integrate the reviewed governance PR into `staging`, then the browser stabilization PR. Record the resulting immutable `staging` SHA. Do not use `main` or a branch name alone as the release identifier. Confirm the application files against the currently deployed frontend `ff7c9728` plus only the reviewed stabilization diff; record the current Vercel and Render deployment IDs as rollback targets.
2. Before changing either service, verify the Render database project reference without disclosing its URL, confirm a usable TEST backup and isolated restore, review Prisma migration status, and run the full PR gate. Compare `apps/api`, the database package and migrations, and Render build/start configuration at the candidate SHA against deployed API `2b30f664`. Investigate every difference before approving a Render release. Obtain separate approval for any database or deployment configuration change.
3. With explicit TEST deployment and configuration approval, point Render's Git branch from `fix/client-ready` to `staging` at the approved SHA. Even if API files are unchanged, the branch switch can trigger a rebuild: verify its build/start, `/api/ready` revision and health, and retain the previous deploy ID for rollback. If backend files differ, validate their compatibility and migration plan before the switch. Keep the existing Render service and TEST database.
4. Verify Vercel's actual connected Git branch, production branch, automatic deployment behavior, root directory, and alias assignment in the `saypos-site/midad-academy-preview` project. With explicit configuration approval, connect the TEST project to `staging` and build the approved SHA as a separate candidate deployment. After visual and functional checks on its immutable URL, use a separately approved alias change to move `midad-academy-preview.vercel.app` to that exact deployment. Never assume a Git push moved the alias.
5. Re-read both provider deployment records and the API revision. Record frontend SHA/deployment ID, backend SHA/deployment ID, migration state, CI run, hosted smoke results, and human acceptance. Test login, role navigation, matching by touch and keyboard, submission, grading, parent results, and cross-family denial. If any regression appears, restore the recorded Vercel deployment; restore Render only if it was changed. A code rollback does not reverse a migration. Keep client production untouched.

The workflow-dispatch inputs in GitHub Actions record the Vercel SHA and deployment ID but do **not** validate them against Vercel. A reviewer must compare those inputs with the provider record before treating a hosted run as release evidence. The backend SHA is checked by `/api/ready`. `hosted-writing` creates disposable TEST data and needs the dedicated TEST admin secrets; run it only after TEST is approved and reachable.

## Operational safeguards

The API currently uses one Render instance; Yjs whiteboard coordination is process local. Release between live classes and verify reconnect and persisted board state. A code rollback does not reverse a database migration. Use additive, backward-compatible migrations and rehearse restoration on an isolated database before a database-changing release. Existing `scripts/database-backup.mjs` can create and verify a backup, but no current hosted backup/restore proof is recorded. Do not claim recoverability until one has been tested.

Never put database URLs, JWT keys, provider secrets, or teacher invitations into public `NEXT_PUBLIC_` variables, Git, issue bodies, screenshots, or logs. Use explicit reviewed CORS origins. The browser API proxy and authenticated WebSocket path need to be checked after any deployment change.
