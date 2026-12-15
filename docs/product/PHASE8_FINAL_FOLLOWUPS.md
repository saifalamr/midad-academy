# Phase 8 final handoff — teacher experience

## Batch D implementation

- p9-19 at `/teacher/progress-reports` uses assigned-course verified lesson reports, attendance, graded homework, completed games, and skill statuses. Teachers can draft an aggregate snapshot with their own note, preview it, and publish it once. Published reports are immutable and visible only to the linked parent in the existing educational reports screen and through `/api/parent/children/:id/progress-reports`. The existing session-report editor remains available.
- p9-20 at `/teacher/communication` lists only active enrolled students in assigned courses. Thread reads and replies are scoped server-side; every reply and approved attachment is audited and visible to academy supervision. Parent messages have teacher read status. Attachments require the existing Cloudinary configuration.
- p9-21 at `/teacher/notifications` reads real `AcademyNotice` records, supports per-notice and mark-all read, and retains notice links.
- p9-22 at `/teacher/security` shows actual account and 2FA state, language selection, remaining recovery codes, and session revocation. Login issues a ten-minute setup or challenge ticket after password verification. The API rejects all ordinary teacher requests without a verified MFA session, including previously issued JWTs. Enrollment confirms a TOTP code before granting access. AES-256-GCM encrypts the secret; HMAC hashes recovery codes. Atomic updates prevent TOTP replay and recovery-code reuse. Enrollment and recovery events are audited. Existing teachers enroll at their next login rather than being locked out of the setup flow. The cryptographic functions are reusable for future admin MFA enforcement.

## Visual review

Original p9 HTML files were unchanged. Controlled comparisons use the Stitch fonts, identical viewport sizes (390px and 1024px), and normalized fixture values where a static sample can represent actual data. Captures and measurements are in `phase8-batch-a-visuals`, `phase8-batch-b-visuals`, `phase8-batch-c-visuals`, and `phase8-batch-d-visuals`. p9-01 through p9-18 were reviewed using the existing A–C captures; Batch A was regenerated after its mobile review. Batch D was captured anew. The comparison metric is mean absolute RGB channel error from 0–255 over the shared screenshot height; it is a visual diagnostic, not a functional score.

Batch A still differs on mobile where the live dashboard uses verified schedule and parent message records (its additional staff actions remain in More), the course workspace shows individual content records and verified learner counts instead of sample unit percentages, and the student profile shows verified statuses rather than invented percentages. The next lesson's gold preparation action and route were corrected. Batch B/C previously measured 0.23–2.35 on the controlled screens. Batch D's remaining large messaging difference comes from real message metadata and attachments. No sample educational percentages, device names, or records were inserted into production data for fidelity.


| Stitch screen | 390px MAE | 1024px MAE |
| --- | ---: | ---: |
| p9-01-teacher-dashboard | 10.4 | 2.41 |
| p9-02-teaching-calendar | 4.39 | 1.74 |
| p9-03-my-courses | 2.93 | 1.32 |
| p9-04-course-workspace | 7.08 | 0.92 |
| p9-05-my-students | 2.5 | 1.09 |
| p9-06-student-profile | 9.58 | 2.23 |
| p9-07-lesson-preparation | 0.97 | 0.46 |
| p9-08-educational-content-library | 1.75 | 0.83 |
| p9-09-educational-game-library | 0.51 | 0.38 |
| p9-10-homework-management | 2.52 | 1.03 |
| p9-11-create-homework | 1.34 | 0.4 |
| p9-12-homework-grading | 3.13 | 1.07 |
| p9-13-handwriting-assessment | 1.52 | 0.62 |
| p9-14-placement-assessment-schedule | 1.19 | 0.45 |
| p9-15-placement-assessment-workspace | 0.91 | 0.43 |
| p9-16-student-level-progression | 1.9 | 1.14 |
| p9-17-attendance-management | 2.35 | 0.38 |
| p9-18-lesson-report-evaluation | 0.36 | 0.23 |
| p9-19-student-progress-reports | 4.23 | 1.96 |
| p9-20-parent-communication | 11.62 | 6.47 |
| p9-21-notifications | 10.3 | 3.1 |
| p9-22-teacher-account-security | 6.38 | 0.79 |

Responsive captures cover 320px, 768px, and 1440px. The shared teacher shell preserves Arabic RTL, English LTR, and dark surfaces. The mobile message composer was fixed so Send remains visible at 390px.

## Pending schema and release requirements

Phase 8 pending migrations, in order:

1. `20261214100000_teacher_student_notes`
2. `20261214120000_teacher_lesson_homework`
3. `20261214150000_teacher_assessments_progression`
4. `20261214180000_teacher_mfa`

The Batch D migration adds `StaffMfa`, `StaffRecoveryCode`, and `TeacherProgressReport`, plus nullable `ParentTeacherMessage.teacherReadAt`. No existing row is deleted or reset. New tables have foreign keys, indexes, RLS enabled, and direct public/Data API grants revoked. The nullable message column preserves old rows. The API database role must own or have explicit access to the new tables. Earlier Phase 3–7 migrations may also be pending on the hosted environment; reconcile its migration ledger before any rollout.

For a future approved rollout: take a verified backup; set `STAFF_MFA_ENCRYPTION_KEY` to a stable, randomly generated 32-byte base64 value in the API environment (never in source control); retain a strong `JWT_SECRET` and correct `CORS_ORIGIN`; apply all pending migrations in filename order; deploy the API; then deploy the web app. Check one existing teacher's setup and recovery path, parent publication visibility, and existing student/parent access. Do not rotate or remove the MFA encryption key without a managed re-encryption process. Reverting to an API without teacher MFA would weaken the security gate; any rollback must retain MFA enforcement or temporarily block teacher access while a corrective build is deployed. Keep the additive schema and records; restoring a backup requires reconciling newer reports, messages, and MFA enrollment state.

## Remaining dependencies

Admin controls still need to author rubrics, progression rules, approved content, scheduling approvals, and review supervised messages at scale. Admin MFA enforcement and verified lost-device recovery are future admin-security work; teacher self-recovery is available through single-use codes. Live-classroom session data depends on the classroom phase and LiveKit; no recording was introduced. Hosted TEST acceptance, educational audio, and earlier game/rewards acceptance remain pending. No deployment, hosted migration, or merge was performed.
