# Phase 3 migration readiness

Migration: `20261202000000_phase3_placement_enrollment`. This is a review of the committed SQL; **no hosted migration has been run**.

| Area | Change | Existing rows |
| --- | --- | --- |
| `Course` | Add `format`, `onlinePaymentEnabled`, `bankTransferEnabled`, `bankTransferInstructions` | Existing courses become `UNSPECIFIED`, `false`, `false`, and empty instructions. An admin must explicitly enable each payment method. |
| `CourseApplication` | Add `bankTransferReference`, `bankTransferSubmittedAt` | Existing references are empty and submission timestamps are null. |
| New tables | `PlacementQuestion`, `PlacementAttempt`, `TeacherAssessmentSlot` with indexes and foreign keys | No existing rows are moved or deleted. |

The SQL is additive and contains no `DROP`, data rewrite, or destructive update. The current deployed API should continue using its existing tables and columns after this migration. The Phase 3 API requires the migration first. `ALTER TABLE` still takes a brief exclusive schema lock; run it in a deployment window and monitor lock duration. Existing courses do not gain online or bank payment automatically.

Deployment order for a later approved release: take and verify a managed database backup plus a logical export; apply the migration; confirm tables, columns, indexes, and existing course/application counts; deploy the Phase 3 API; smoke test auth, catalog, application, booking, and payment state; deploy the Phase 3 web client. Keep the currently deployed API available until the migration succeeds. Do not expose the new web routes against the old API.

Rollback: roll back the web and API revisions first. The older API can run against the expanded schema, so leave the additive migration in place during an application rollback. Dropping the new columns or tables would lose Phase 3 records; only consider a database restore after capturing any new orders, payments, applications, and bookings for reconciliation. Restore the verified backup only under a separate approved recovery plan, and reconcile provider payment events before resuming writes.
