# Phase E5 — Homework and academic assessment

Baseline `46809fb` on `feat/phase11-shared-experience`. This work extends class homework and Phase C educational game homework. It leaves live classroom games, independent practice, writing activities, subscription dates and financial policy separate.

## Time and availability

- The two editors previously converted stored values to a UTC date or a browser-local datetime, then saved a newly constructed instant even for unrelated edits. The teacher editor also stopped at 23:59:00. Both now submit explicit changes only. An unchanged deadline keeps its original milliseconds. Existing timestamps lack evidence of the intended civil day and are displayed with a UTC label until explicitly edited.
- The API resolves DAY and EXACT input against AcademySettings.timeZone. Before the first settings save it uses the existing administration and Prisma default Asia/Riyadh. The resolved timestamp, mode and zone are stored together. Date-only uses the final millisecond of the selected calendar day. Exact time uses the selected minute at second zero. Equality is on time. Skipped or ambiguous local times require a different explicit choice. No subscription expiration semantics changed.
- ACCEPT records late work without deducting marks. REJECT blocks participation beyond the effective deadline. No deadline remains supported. Submission and game completion snapshot the cutoff and lateness. Historical unknown lateness stays null.
- Assignment owners use the academic controls to set class limits, extend deadlines, reopen closed work to a later cutoff and authorize or revoke retakes. Class changes require explicit confirmation. Grants apply to a snapshot of eligible students. An individual extension cannot shorten the assignment deadline. Reopening changes availability only. It grants no extra attempt, changes no grade and cannot restore an expired entitlement.
- The server checks session ownership, roster, suspension and current enrollment. AcademicPermission stores the current per-student overrides. AuditEvent preserves the actor, time, assignment, affected student, reason, original cutoff and before/after state for extension and permission changes. Class configuration and publication also produce audit events. Existing admin audit access remains read-only for grades.

## Attempts, grades and rewards

- One initial attempt remains the default. The maximum includes the first. Explicit authorization permits additional attempts through the configured ceiling at grant time, bounded by the current ceiling. A later increase needs a new grant for the extra attempts. Revocation or expiry blocks continued participation. Saving a standard draft does not count. Submission counts once. Starting a game counts once, including a paused game. Resuming reuses its identity.
- A locked assignment and a unique ordinal serialize duplicate starts and submissions. Standard audio is scoped to the same ordinal as its answers. Student drafts use account, lesson, homework version and attempt identity. Old unscoped device drafts cannot safely be attributed and are not automatically imported or erased.
- Standard grading retains question limits, teacher review of audio and immutable published submissions. Only a higher published total on the frozen questions can replace a published selection. A teacher revision reason is required for that replacement. Ties preserve the published selection. Lower scores remain in history. The selected initial submission also serves as the pending display row before first publication. Draft grades and private feedback are excluded from family responses.
- For games, practice is the default. Formal assessment is opt-in during assignment. The existing six template validators compute performance from verified answers. A retake requires the same published version and maximum score. Incompatible versions are blocked. Teachers explicitly publish the highest complete result with a reason and optional feedback. Equal performances select the earliest attempt. Publication preserves the original score and denominator. The accepted result and previous publications are separate from raw game performance.
- No automatic grade conversion, weights, passing thresholds or late penalties. Converting game performance into a differently scaled course grade or comparing different versions requires a future approved rule.
- Only first attempts enter existing completion reward and challenge paths. The existing unique reward source remains in force. Independent attempts have no homework assignment identity and cannot replace academic selections.

## Database and release boundary

1. `20261229100000_academic_assessment` adds timing and classification fields.
2. `20261229110000_controlled_attempts` adds configuration, game publication, per-attempt evidence and the RLS-enabled permission table. Existing rows keep their identity and use ordinal one. The new composite unique indexes are created before replacing the one-attempt indexes. Partial unique indexes constrain selection per student and assignment. No synthetic historical attempts or grade changes are inserted.

Only isolated local PostgreSQL-compatible fixtures were used. The populated migration regression checks an existing timestamp with milliseconds, grades, unknown lateness and earlier financial records. Hosted migrations, real provider calls and deployment remain unauthorized. Before a release verify both migrations, restricted grants, academy timezone, media storage and teacher/family journeys on authorized TEST infrastructure.

## Verification

Local evidence is recorded below after each batch.

- API 104/104, review setup 1/1, additional regression checks 14/14 including calendar boundaries and populated migrations. Prisma generation, validation and API production build passed. The suite caught a changed audio-upload response after submission. Exhausted work again returns HTTP 409 while unauthorized retakes remain forbidden.
- Tests include independent and assigned games, concurrent launches and submissions, pause/resume, revoked and expired grants, individual isolation, class confirmation, enrollment expiry, immutable legacy time, late acceptance, exact cutoffs, DST gaps and overlaps, revision reasons, parent visibility and the 65 → 90 → 80 selection case.
