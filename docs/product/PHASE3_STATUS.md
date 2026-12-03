# Phase 3 implementation status

Branch: `feat/phase3-learning-enrollment`. Phase 3 work is **not accepted or complete**.

## Approved decisions

- Use admin authored placement questions and teacher appointment slots. Teachers review placement results and recommend levels. No automatic score thresholds or teacher availability rules were supplied.
- Add the minimal placement, booking, and course payment settings schema. Enforce parent child ownership and role authorization at API boundaries.
- Offer parent Stripe checkout for admin approved course applications through the existing signed webhook and idempotent payment records. Keep bank transfers pending until admin verification.

## Implementation and release dependencies

- The migration `20261202000000_phase3_placement_enrollment` is committed but has not been applied to a hosted database. Deployment of these routes requires an approved hosted migration and an order that keeps the old app working until both services are updated.
- Admins must author questions, publish teacher slots, set course payment methods and bank instructions, and review placement levels. No business data is invented by the application.
- Live Stripe checkout/webhook and bank reconciliation need verification in the intended test environment. Local controlled tests do not prove provider or bank integration.
- Phase 3 interface copy now switches to English with LTR direction; dynamic course names, questions, and teacher notes retain their authored language. Dark mode was checked locally. Visual parity for several supplied Stitch screens remains open because the current data model has no approved discount/subscription choices or automatic placement metrics, and payment uses secure hosted Stripe checkout rather than inline card fields. See `artifacts/phase3/README.md` and its side-by-side screenshots.
- Migration readiness and the later approved deployment order are documented in `docs/product/PHASE3_MIGRATION_READINESS.md`.
- Phase 1 homepage and Phase 2 authentication are outside the Phase 3 changes except for safe return paths after login or registration. Live regression acceptance remains open.
