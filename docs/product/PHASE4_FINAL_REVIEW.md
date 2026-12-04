# Phase 4 final review and deployment readiness

## Scope and remaining decisions

All 14 student routes are implemented. Batch D adds a real student profile, scoped notifications, and a completion celebration that reads the verified lesson state and its recorded reward event. A revisit reads the same event; no page view awards points. Cosmetics can be created, approved, and granted only by an administrator, and equipped only by the owning student. Unapproved or unowned items cannot be equipped.

Product/staff followups remain: approved badge criteria and reward amounts; teacher/admin authoring and grading controls listed in [PHASE4_STAFF_FOLLOWUPS.md](PHASE4_STAFF_FOLLOWUPS.md); pronunciation audio assets; a live pet, Game City, and Store product specification. The static Stitch pet and locked item examples do not imply ownership or progression rules. There are no recordings.

## Migration readiness

The new additive migration is `20261204213000_student_profile_cosmetics`. It adds `uiLanguage`, `uiTheme`, and `autoSpeak` columns to `StudentProfile`, each with a non-null default, and adds `StudentCosmeticItem`, `StudentCosmeticOwnership`, and `StudentCosmeticSelection` tables plus the `StudentCosmeticKind` enum. The three new tables have row-level security enabled and Data API role grants revoked; access is through the authenticated API. Existing student rows retain their values, enrollments, rewards, and notification history. There are no drops or data rewrites. The currently deployed API can ignore the new columns and tables, so the schema is backward compatible. The new API requires this migration before it starts.

Before a future approved deployment, back up the hosted PostgreSQL database and verify restore access. Apply all pending Prisma migrations in order, then deploy the API and then the web app. Verify `/api/student-experience/profile`, notifications, and a test student's verified completion with no real reward-rule changes. For rollback, revert the API and web release while retaining the additive schema and existing records; restore a backup only if database integrity is affected. Do not reverse this migration by dropping cosmetic tables after users have acquired items. No hosted migration or deployment was performed in this batch.

## Verification evidence

See `artifacts/phase4-batch-a/`, `artifacts/phase4-batch-b/`, `artifacts/phase4-batch-c/`, and `artifacts/phase4-batch-d/` for original, controlled reference, implementation, and English/dark captures at 390px and 1440px. Batch A also includes intermediate widths. Batch B–D reference captures normalize authored example text to controlled fixture data and state; the original Stitch HTML files are unchanged. Batch A captures still use the raw Stitch example data, so their larger pixel differences include content and game/reward states that cannot be made functional without approved rules. Batch A needs a separate same-data reference normalization pass before its screenshots can substantiate a pixel-perfect claim. No horizontal overflow or broken assets appeared in the captured routes. The 26px p5-05 mobile schedule and 4px p5-11 mobile achievements height differences were corrected.
