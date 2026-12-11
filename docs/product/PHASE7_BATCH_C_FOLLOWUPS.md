# Phase 7 Batch C: scheduling and billing handoff

## Scope and safety

The six parent screens use parent-scoped, verified data. Group lessons remain on the academy schedule. Parents book only approved individual slots. Rescheduling and makeup requests preserve the original session until an administrator approves a replacement. Booking, approval, and invoice issuance are audited. No checkout, automatic charge, hosted migration, or deployment was performed in this batch.

## Additive migration

Apply `20261211120000_parent_scheduling_billing` only after a hosted backup and explicit deployment approval. It adds nullable `Course.includedLessons`, `subscriptionEndsAt`, `renewalOpenAt`, and `renewalCourseId`; nullable `ClassSession.individualStudentId`; and `TeacherLessonSlot`, `ParentLessonBooking`, `ParentScheduleRequest`, `ParentRenewalConsent`, and `ParentPaymentInvoice`. Existing records are not rewritten or deleted. New tables have RLS enabled and direct `anon`, `authenticated`, and `service_role` grants revoked. The migration applied successfully to an isolated local preview database. The currently deployed API can run against the additive schema while no individual bookings exist. Deploy the migration, then the updated API with individual-session privacy guards, then the web app. Confirm that the API database role owns or has explicit access to the new tables; direct Data API roles stay revoked. Once a private individual session is booked, the pre-Batch-C API is **not a safe rollback target** because its course-wide session queries could expose that booking. Roll back the web app alone, or deploy an API hotfix retaining the privacy guards while disabling new booking endpoints. Restore the pre-migration backup only if a database rollback is unavoidable, after exporting new bookings, consent, and invoice records for reconciliation.

## Configuration and future controls

- An administrator must configure `includedLessons` per individual course offering before parent self-booking; `null` blocks booking and preserves existing courses. The current admin course API accepts the value, but a dedicated configuration interface belongs in the admin phase. Staff UI is still needed for proposing/approving slots, deciding reschedule and makeup requests, setting renewal offerings and expiry dates, and issuing invoices.
- Renewal is a new application to a configured next course offering. Explicit consent is stored with a price and terms snapshot and can be revoked. **Automatic billing is not operational.** A provider mandate, scheduler, compliant advance notice, and renewal policy need approval and implementation before any automatic charge.
- Stripe and bank-transfer confirmation continue through the existing signed webhook or administrator verification. A paid application is never activated from a parent page response. Administrators must supply legally compliant invoice PDFs; tax identity, numbering, and country-specific invoice rules remain an admin/compliance dependency.
- No lesson quota, plan discounts, automatic renewal date, or billing benefit is inferred from the Stitch sample content. Existing active educational records remain accessible after an offering's configured expiry; entitlement expiration policy remains for the admin phase.

## Visual evidence

`phase7-batch-c-visuals/` contains 390px and 1024px reference, implementation, and side-by-side screenshots for p8-09 through p8-14, `metrics.json`, and `responsive.json`. References retain their original HTML. Remaining differences reflect real record availability, a single configured renewal offer rather than sample discounts, disabled automatic billing, and admin-issued invoices. See the measured comparison values in `metrics.json`.

### Final measured comparison

MAE is mean absolute RGB channel difference (0–255) over the shared screenshot height. All captures use the same 390px or 1024px viewport, Arabic font, and controlled records.

| Screen | 390px MAE | 1024px MAE |
|---|---:|---:|
| p8-09-family-calendar | 13.82 | 5.71 |
| p8-10-lesson-booking | 9.73 | 3.22 |
| p8-11-rescheduling-makeup | 13.65 | 4.91 |
| p8-12-my-subscriptions | 11.93 | 6.68 |
| p8-13-subscription-details-renewal | 18.74 | 7.83 |
| p8-14-payments-invoices | 14.45 | 6.43 |

The 18 additional responsive checks at 320px, 390px, and 1440px found no horizontal overflow or RTL/LTR direction failure. English dark mode used the application theme setting and rendered the expected dark surface. The largest remaining difference is subscription detail at 390px: the reference shows unapproved discounts, benefits, and a completed automatic renewal, while the application shows the configured offer and a separate consent/application flow. Calendar and rescheduling still differ in displayed record text and filter controls; review their comparison images before visual acceptance.
