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

## Operational safeguards

The API currently uses one Render instance; Yjs whiteboard coordination is process local. Release between live classes and verify reconnect and persisted board state. A code rollback does not reverse a database migration. Use additive, backward-compatible migrations and rehearse restoration on an isolated database before a database-changing release. Existing `scripts/database-backup.mjs` can create and verify a backup, but no current hosted backup/restore proof is recorded. Do not claim recoverability until one has been tested.

Never put database URLs, JWT keys, provider secrets, or teacher invitations into public `NEXT_PUBLIC_` variables, Git, issue bodies, screenshots, or logs. Use explicit reviewed CORS origins. The browser API proxy and authenticated WebSocket path need to be checked after any deployment change.
