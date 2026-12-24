# Midad Academy

Arabic learning platform with teacher, student and parent accounts. Next.js web app, Fastify API, Prisma/PostgreSQL, LiveKit classrooms, persistent Yjs whiteboards, Cloudinary materials and Stripe course checkout.

## Current development baseline (verified 2026-11-29)

`staging` is the canonical integrated development branch. It was created at `ff7c9728b9afc22786d8a92a773bc63655c67f32`, the deployed TEST frontend source. The TEST API is on `2b30f66467759565b19d465f0e77f8a34a34b360` from `fix/client-ready`. These distinct SHAs are expected for the frontend-only admin and role workspace work. `main` remains an older production branch; do not use it as the application baseline or change it without approval. The TEST web alias and API service remain unchanged during governance consolidation.

Use short-lived `feature/`, `fix/`, `refactor/`, `test/`, `chore/`, or `hotfix/` branches from a verified `staging` head. Review through PRs and record both deployed SHAs, migration state, and test evidence for each release candidate. Promote only approved, tested releases to `main` and client production. See [agent rules](AGENTS.md), [current TEST operations](docs/render-preview.md), [critical journeys](docs/ui-journey-checklist.md), and GitHub Issues for active work. Historical notes below describe implementation milestones and may refer to earlier deployment states; use the dated TEST runbook for current service status.

## Local preview (no production services or data)

Requires Node 20.9+ and npm. From the repository root:

```bash
npm ci
npx prisma generate --schema packages/database/prisma/schema.prisma
cp .env.preview.example .env.preview
npm run preview
```

Open http://127.0.0.1:3000. This command starts a local PostgreSQL-compatible PGlite database, seeds preview accounts, and starts both the API and web app. Local database port 5433 is intentionally bound to loopback and must not be exposed publicly. Data persists in ignored `.dev-db/`.

Preview accounts: `teacher@preview.midad.test`, `student@preview.midad.test`, `parent@preview.midad.test`. Their shared **local-only** password is `MidadPreview2026!`. Teacher registration invitation code: `local-preview-teacher`. Never use these credentials on a hosted preview or production.

The preview includes a free Arabic course with a multiple-choice and written quiz. It supports enrollment, teacher review, parent linking and reports without third-party keys. Video/audio, uploads, paid checkout and email require **test service credentials**, configured in `.env.preview`; they return a clear error when unavailable. There is no fake successful payment or simulated classroom.

## Supported workflows

- Teachers register with an invitation, create courses and materials, manage quizzes, grade written answers and schedule/start/end sessions.
- Students enroll free or through Stripe, access enrolled-course materials and quizzes, join live classes and track attendance and quiz activity.
- Students generate a one-time linking code in Account. Parents use it with the student's email to link accounts and download recent learning reports.
- Password reset uses a hashed, single-use, 30-minute token sent by SMTP and invalidates old login sessions.
- Attendance is recorded from a signed LiveKit `participant_joined` event, rather than assumed from class completion.
- Quiz XP is awarded once per student/quiz; perfect-score badges are earned from graded results.

## Checks

```bash
npm run lint
npm run type-check
npm run build
npm run test:api
npm run test:e2e
npm audit --omit=dev
```

API tests start their own in-memory local database, apply tracked migrations and verify access control, free/paid enrollment, quiz review, parent linking, signed payment webhooks, signed attendance and single-use password reset, and authenticated whiteboard edit permissions/persistence. Browser tests start a fresh in-memory database and the complete preview and use bundled Chromium on Linux. `test:e2e` requires a successful production build first. On another OS, run `npm run preview` and `npx playwright install chromium && npx playwright test` instead.

## Hosted preview and final deployment

Final launch remains a separate step. Use a **separate PostgreSQL database** and test provider keys for hosted preview. Do not point preview at the old production database. Set explicit API/web URLs and exact comma-separated `CORS_ORIGIN` values; do not use a wildcard. The browser receives only `NEXT_PUBLIC_` config.

Copy the variable names from `apps/api/.env.example` and `apps/web/.env.example` into the chosen hosting provider. Use a strong JWT secret (32+ characters), a private teacher invitation code, and set `NODE_ENV=production` for the API. The web URL is `FRONTEND_URL`; the API must remain available for WebSockets. Run a **single API instance** until shared whiteboard synchronization and drawing permissions are moved to shared infrastructure. Whiteboard snapshots and drawing permissions survive restart. Live synchronization still requires a single API instance.

Build API from the repository root: `npm run build:api`; start: `npm run start:api`. Build web: `npm run build:web`; local start: `npm run start -w @arabic-platform/web`. Generate Prisma and apply migrations with `npx prisma migrate deploy --schema packages/database/prisma/schema.prisma` against the intended database **after backup and migration review**.

The new migration adds password reset, parent invitation, attendance, whiteboard persistence and idempotency indexes. Before applying it to an existing database, check for duplicate non-null `Payment.providerPaymentId` values; reconcile them deliberately, rather than automatically deleting payments.

Configure provider callbacks:

- Stripe: `POST /api/payments/webhook`, events `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `checkout.session.expired`, with `STRIPE_WEBHOOK_SECRET`.
- LiveKit: `POST /api/sessions/webhook`, content type `application/webhook+json`, signed by the configured LiveKit key.
- Health: `/api/health` (process) and `/api/ready` (database).

## Client acceptance before handover

1. Provide academy support email, teacher invitation process and client-approved policy/refund text. The included Terms/Privacy pages describe platform behavior and are **not a finalized legal agreement**.
2. Verify a real preview class on two devices: teacher/student video and audio, PDF navigation, drawing permission, reconnect and End class.
3. Upload an actual PDF/image to the client's test Cloudinary account.
4. Complete Stripe test checkout, close the success page, and confirm enrollment still arrives through the webhook; replay a webhook to verify no duplicate payment.
5. Receive a real password reset email and verify the expired/used link fails.
6. Review mobile layout and the parent report with the client, then authorize final hosting and production credentials.

Current purchase model is **one-time course enrollment**, not recurring monthly plans. Classroom recordings, certificates, automated weekly email reports and social login are not offered by this version. Marketing copy does not advertise them.

### Classroom and collaborative board verification

The course lessons page now links to `/courses/<courseId>/board`, an authenticated board. Teachers can prepare the board outside a call. Student access requires a live class and drawing requires permission. Teacher and authorized students share independent drawing objects, so concurrent additions survive. Undo affects the participant's own edits; erasing supports whole objects and transparent partial erasure; the board can be exported as PNG. Drawing pauses while disconnected. Legacy saved boards migrate on the teacher's next connection.

`npm run test:e2e` includes a two-browser board test (desktop teacher, mobile student). The full runner starts fresh local previews for staff-heavy groups so production MFA rate limits remain unchanged. Set `LIVEKIT_SERVER_BINARY` on the full run to include the real-media journey. CI runs that journey separately with an official local LiveKit server.

```bash
LIVEKIT_URL=ws://127.0.0.1:7880 NEXT_PUBLIC_API_URL=http://127.0.0.1:4000 npm run build:web
LIVEKIT_SERVER_BINARY=/absolute/path/livekit-server npm run test:classroom
```

The build-time LiveKit URL above adds the exact loopback test origin to the connection policy. The test starts an isolated database, API and LiveKit, and sends generated camera/audio tracks through actual WebRTC between browser participants. It also verifies parent observation, hidden administration, microphone moderation, in-call writing submission with continuing media, shared content, drawing, re-entry and class completion. [Automated acceptance passed](https://github.com/saifalamr/midad-academy/actions/runs/40785423133) on an Ubuntu CI runner. This workspace still blocks local LiveKit network-interface discovery; use the CI workflow or a suitable host. Physical devices and the configured hosted provider still require the manual acceptance in [the Arabic test plan](docs/manual-test-ar.md).

LiveKit room names are unique per scheduled class (`class-<sessionId>`). Shared material, PDF page and drawing grants are stored in PostgreSQL; late joiners and reconnecting users retrieve the current state. Apply the new `20261007190000_classroom_state` migration before deploying this code. The owner-private phone preview uses a separate single-user drawing demo and does not verify the production LiveKit/WebSocket integration.

### Vercel + Render TEST

See [the TEST runbook](docs/render-preview.md) for the actual services, readiness checks, backup and rollback limits. [Staging deployment notes](docs/staging-deployment.md) describe release configuration without replacing live settings. Run `npm run test:deploy` to verify configuration safeguards. Production remains a separate release.

### Learning workspace

Students can search/filter course materials, mark materials completed or undo completion, and save a private note of up to 5,000 characters per material. Notes are saved explicitly to the account and remain after reload. An unsuccessful save preserves the typed note and displays an error. Completion is self-reported and awards no XP; attendance and graded quiz results remain separate.

The student dashboard links to the next unfinished material. Teachers can search their roster by name/email, filter by course and completion, and see material counts. Linked parents see the same material summary. Neither teachers nor parents receive students' private notes. Active enrollment is required for both reading and editing notes.

Students can download upcoming classes as `.ics` calendar events; timestamps use UTC and preserve the actual session duration. Adding a calendar event does not send an email or push reminder from the academy.

The local preview/test database applies tracked migrations automatically. Run `npm run test:calendar` alongside API and browser checks. Before a future hosted API change, inspect migration state and back up the intended database.

### Capacity and attendance corrections

Course capacity is configurable on creation (1–100, default 10). Both free-enrollment endpoints serialize seat allocation using a PostgreSQL course-row lock. Counts in course lists include ACTIVE enrollments only; PAUSED/COMPLETED/CANCELLED enrollments do not consume seats. Re-enrollment reuses the original enrollment row and still checks capacity.

Paid checkout reserves a seat before contacting Stripe, with a 35-minute Checkout expiration. An authenticated `checkout.session.expired` webhook releases the reservation; successful fulfillment atomically swaps it for an ACTIVE enrollment. A local clock timeout alone never releases a payable checkout seat: delayed webhooks must not cause overselling. Configure all three Stripe webhook events before enabling paid enrollment. Failed Stripe session creation releases its reservation. Reservations left unbound by a process crash, or expired sessions whose webhooks never arrive, require verified operational reconciliation; do not delete reservations solely because their local timestamp passed.

Replayed paid events cannot reactivate paused/cancelled enrollments. A legacy/late paid checkout without an available seat is recorded as COMPLETED with `requiresReview=true`; it does not create active access. The buyer sees a review message and the owning teacher sees a payment-review notice. Refunds and manual resolution remain outside this batch and are not automatic. Existing over-capacity courses are not automatically unenrolled.

Attendance totals and absence charts include only COMPLETED class sessions after enrollment (plus actual attendance if scheduling changed). SCHEDULED, LIVE and CANCELLED sessions are excluded, preventing premature absences. Material completion remains independent. Review migration state before a future hosted API change.

### Classroom lifecycle hardening

- Starting, cancelling and ending a class now serialize against the course row. Concurrent starts create only one live room; re-entering an existing live class does not recreate a room that has expired.
- A signed `room_finished` webhook completes the session identified by its unique LiveKit room name and removes its drawing grants. Repeated or delayed completion events do not close a newer class or remove its grants. The saved course board and shared materials remain available.
- Classroom join failures and unrecoverable connection failures offer an Arabic retry action that requests a fresh participant token while preserving device choices. Intentional exits and provider-ended rooms return to the dashboard.
- API checks exercise concurrent starts, signed completion, replay isolation, room deletion and revocation on an already-connected board socket. Browser checks exercise join retry and an offline mobile board receiving missed ink when reconnecting. The separate real LiveKit browser acceptance now passes in CI; physical-device and hosted-provider acceptance remains manual.
- Database lifecycle operations allow up to 20 seconds for provider requests while holding the course lock. Provider room creation/deletion and database commits cannot be atomic; an outage during a commit requires reconciliation of provider rooms and session status before handover.

### Quiz attempt integrity and review

- New attempts snapshot question text/type/points/correct answer and quiz title/passing score. Editing a quiz affects future attempts; previous results and pending written grading keep their submission-time criteria. Existing records are backfilled from the question/quiz values available when the migration runs; changes predating that migration cannot be reconstructed.
- Quiz edits and submissions lock the quiz row so an attempt snapshots one coherent version. The web client sends the fetched quiz revision; a changed quiz requires reopening before submission. Deleting a question with submitted answers returns 409 to preserve those answers; unused draft questions remain deletable.
- All questions must have nonblank answers, selected answers must match the offered choices, unknown question IDs and oversized text are rejected. Written answers accept up to 10,000 characters. Question points are limited to 1–1,000 and duplicate choices are rejected.
- The student web client keeps a UUID submission key for the open quiz. Retrying after a lost response returns the same attempt and its latest review status. Reusing the key with different answers returns 409. Legacy API requests without a key remain supported; reopening/reloading starts a separate attempt. This is retry protection, not persistent cross-device draft recovery.
- Written grades serialize per attempt, reject fractional/out-of-range scores and conflicting re-grades, and accept identical retries. Editing feedback alone preserves the default score. Quiz XP is still awarded only once per student/quiz. Pending scores are excluded from the student score chart; linked parents see the latest 20 attempts with explicit pending/final status and no private notes or answer details.
- Review migration state before a future hosted API change. API/browser checks include concurrent submission, version changes, historical scoring, duplicate grading, a lost submission response, teacher feedback, and the linked parent result.

The local browser-test launcher clears only Next.js generated runtime route-cache before starting the production preview, preventing older HTML/chunk references from masking the current build. This does not delete application data or deploy the site.

Signed-in academy traffic is limited per cryptographically verified user (100 requests/minute), allowing students, teachers and parents on one network to work independently. Anonymous/invalid-token traffic and all auth/recovery routes remain limited by source IP, including the existing stricter recovery limits. The board distinguishes rate limiting/service errors from permission errors and offers retry. In-memory rate limits and whiteboard coordination still require a shared store before scaling to multiple API instances.

### Session homework

Administration prepares an optional homework assignment from each scheduled class (`/admin/sessions/:id/homework`). Multiple choice, true/false and matching questions have explicit answer keys and points. The assignment freezes when the class starts. Students see the questions only after the class is completed, through their homework page or the classroom exit link. Eligible starting-roster pupils retain access after later enrollment cancellation.

Student answers are saved as a draft on the current browser/device until submission. A student can submit once; retrying identical answers after a lost response returns the existing attempt. Answer keys and automatic score proposals remain private to the assigned teacher. The teacher saves a private grading draft and explicitly publishes the final result, which becomes immutable and visible to the student and currently linked parent. Parents also see eligible unsubmitted assignments. Lists show the latest 100 completed sessions. This phase does not include audio answers or automatic WhatsApp grade delivery.

The additive `20261011060000_session_homework` migration creates homework definitions and submissions without changing existing quizzes, reports or enrollment records. API tests cover roles, answer-key privacy, frozen revisions, duplicate submission races, grading limits, draft privacy and family isolation. The browser test exercises all three question types, local draft recovery, a committed submission with a lost response, teacher approval and parent results on mobile.
