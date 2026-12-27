# Phase E3 subscription lifecycle

Branch `feat/phase11-shared-experience` started at `47e05f970d07ae5cebfe9b04d8117980ee1f469b`. Verification uses local data and simulated payment events. No hosted changes.

## Policy and authorization

- Each student and course has an independent grant. The API checks ownership, role and existing resource-specific rules alongside the grant. Expiration does not deactivate the account.
- `apps/api/src/lib/entitlement.ts` provides the Prisma predicate `entitled` and display state `accessState`. An ACTIVE row allows participation from enrolledAt inclusive until subscriptionEndsAt exclusive. A null end retains existing open-ended access. A future start is pending. PAUSED, COMPLETED and CANCELLED retain their recorded state. An expired ACTIVE row stays intact. No sweep, grace period or automatic extension is needed.
- Prisma stores instants. The course intake month remains governed by the existing offering rules. No calendar-day offset is added to a stored end. Parent and admin expiration displays use AcademySettings.timeZone where configured and show the exact ISO value otherwise. The existing administrator date input writes the start of the selected ISO day. Unchanged dates preserve original timestamps. A different cutoff for date-only input needs owner approval and a separate historical data decision.
- Course and lesson APIs, quizzes, written exercises, homework and audio submissions, games and game homework, lesson scheduling, new classroom credentials, observation and classroom controls evaluate access on the server. Existing sequencing, lesson approval, publication, consent and staff MFA rules remain. Previous ordinary classroom roster grants for homework still require session-specific eligibility. They do not override expiry or a confirmed Phase E2 revocation for the same enrollment period.
- Stored academic records, submitted work, attendance, reports, rewards, inventory, progress and receipts remain. A recorded writing attempt grants historical access to that task only. Game homework reports keep completed scores without opening gameplay. Previously downloaded content and independently served third-party URLs cannot be recalled by API checks.
- Whiteboard authorization uses the existing connection, message and periodic access checks. New student and parent LiveKit credentials have at most the earlier of 60 seconds and the stored end, rounded down to token precision. Room access tokens already issued cannot be retroactively shortened. Connected media can continue independently of application requests. Forcibly disconnecting participants mid-lesson requires an owner decision.

## Booking and renewal

- The existing course-specific confirmed booking count remains the usage record. Finite unused lessons become unavailable at expiration. A slot starting at or beyond the cutoff is ineligible. Replacement approval rechecks the grant and slot time. Existing future bookings remain recorded and the family calendar flags scheduled lessons outside the term. No automatic cancellation, compensation or refund is assumed.
- Phase 7 renewal uses a configured successor offering. A family chooses a child and an existing subscription. The API verifies ownership, source status and start, the configured successor, renewalOpenAt inclusive when set, publication, intake month and successor expiry. An expired source can still support renewal. Legacy requests without an explicit source must resolve unambiguously. A separate new application remains subject to ordinary intake and financial review.
- The target course lock and existing unique course/student keys serialize application creation, capacity checks and activation. Replays reuse the application. The server quotes the offering and retains the original currency and payment reference. Checkout, transfer submission and approval recheck eligibility. A late capture after eligibility loss is recorded for review. Reviewed funds require reconciliation before renewal approval. Only the approved payment, waiver or existing free offering flow grants access. The successor receives its own configured quota. Original work stays on the original enrollment.
- Consent snapshots remain separate from billing. There are no recurring charges, payment mandates, coupon changes or new discounts.

## Database and hosted follow-up

`20261226100000_subscription_renewal` adds a nullable indexed CourseApplication.renewalEnrollmentId referencing Enrollment.id with restricted deletion. No data rewrite or backfill. The resulting enrollment is identified by the existing unique student/course relation. The populated local migration regression checks a legacy application, payments and receipt bytes.

Before any separately authorized hosted rollout, verify backup and rollback readiness, timezone and stored cutoffs, published successor mappings, legacy renewal sources, quotas, pending payments and existing bookings. Apply the additive migration before releasing dependent code. Verify signed payment delivery, actual protected media expiry, classroom reconnects and connected-room behavior on TEST. No hosted or real-money verification is implied.

## Verification record

Application revision `5c7e483e7b02b212d872308b834d63d3d279ca8d` contains both web and API changes. No remote environment was used for verification.

- Complete API suite passed 100/100, with no skips. The local test server used the same test file and migrations on a separate in-memory loopback port (55433) while the browser suite occupied 5433. Tests cover instant equality with an offset, continued access through another grant, course materials, quizzes, completed lesson history, homework grades, game results, inventory, seat locking, duplicate requests, concurrent approvals, manual payment, failed or pending payment, changed eligibility at capture, replay and review. Existing MFA, maintenance and refund regressions passed.
- Additional suites passed 13/13 across calendar, deploy configuration, populated migration, navigation, writing and isolated review setup.
- Prisma client generation and schema validation passed. TypeScript passed all eight workspace tasks. ESLint passed with a zero-warning threshold. Web and API production builds passed.
- The dedicated family browser journey covered Arabic and English at widths 390, 768 and 1440. The student reached saved progress and the parent applied once for renewal. The pending application had its source link, disabled repeat submission and did not create an enrollment.
- Real local LiveKit exchanged media and synchronized whiteboard ink. The in-room expiry test inspected the student and observer token cutoff and rejected fresh student, parent and whiteboard credentials while the lesson was still live.
- Complete browser rerun on the final build passed 126/126 executions in 31 isolated batches, with zero skips. There are 125 distinct tests because the existing homework selector also matches game-homework.spec.ts, which runs again in the remaining batch.
