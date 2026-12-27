# Phase E2 — Financial integrity

Baseline `59160cc995a43337a6fd708ee7b2aa129f047c14`. Local verification only. No hosted changes.

## Accounting and data

- Migration `20261225100000_financial_integrity` adds a nullable unique application link on Payment and an RLS-protected FinancialRefund table with restricted grants, decimal amounts, evidence and request uniqueness, payment FK and state checks. No historical amounts, references or currencies are rewritten.
- Confirmed gross includes completed and subsequently refunded payments outside review plus approved, paid manual applications without a payment. Materialization copies the original amount, currency and paid timestamp. Waivers and pending transactions contribute zero. Coupon definitions remain separate from actual historical prices.
- Net receipts equal gross less confirmed refunds by currency. Each event belongs to its own month in AcademySettings.timeZone. Missing settings suppress monthly figures. An undated historical refunded Payment is included in lifetime refunds only. Legacy application-only refund claims lack settlement evidence and require reconciliation.
- Original float columns remain for compatibility. Decimal arithmetic validates minor units and aggregates receipts. Excess precision is rejected before charging. Stripe uses its own zero-decimal and three-decimal constraints and country currency check. No conversion or tax calculation.
- Admin requests reserve available funds under a payment lock. The legacy application refund command creates a request only. Approval records the reason and enrollment choice. Rejection or failure releases the reservation. Only verified success updates balances. Partial settlements leave the original paid status with linked refund amounts. Full settlement marks the payment and linked application refunded.
- Manual confirmations require unique evidence. Stripe reconciliation reads an existing provider refund and verifies its Checkout payment intent, currency, amount and status. No payout or Stripe refund creation is initiated. Pending results require rechecking. Authentication, staff MFA and webhook signature checks remain in place.
- Retain leaves access unchanged. Revoke cancels only the enrollment instance identified at request time, upon confirmation. No academic records are removed. Decisions and results are audited.

## Initial checks

The isolated API suite passed 98/98 including the two new E2 tests. An initial failure exposed missing RLS, corrected before acceptance. The finance tests use their own verified admin identity to respect rate limits.

## Administration and receipts

- The management form now posts to the registered admin-protected `/api/parent/invoices` route. Manual applications can be selected directly. A single receipt per payment and unique document number are enforced by the existing backend and database. Reissuing identical bytes is idempotent.
- The print view uses the selected language, direction, browser text shaping and payment snapshot. Administrators can save as PDF, then upload the approved PDF. The existing size, PDF format, family ownership and download safeguards remain. This is an ordinary payment document. No VAT or statutory invoice generation.
- Currency is selected per course in the admin subscription terms editor. The change applies to future quotes and is audited. No exchange rates. Pending and review amounts are separate from net. Admin financial exports provide signed rows by currency. The reports export includes currency-specific aggregates.
- New coverage includes a populated migration fixture, verified payment reconciliation and access to historical receipts after cancellation. A separate local API run on loopback port 55433 passed all 99 tests with no skips. Stripe methods were replaced by controlled test responses. The migration test compared the actual bytes and monetary fields before and after the additive SQL.
- The E2 Playwright journey passed receipt issuance, explicit manual partial refund confirmation, separate USD and JPY CSV entries and English/Arabic switching. Payment screens were inspected at 390, 768 and 1440 px. Existing tables scroll horizontally on narrow screens.

## Reconciliation checks

The same ledger supplies dashboard, payer directory, reporting and finance totals. A matching receipt must belong to the same course and payer or have a direct application link. Administrator review, pending, waiver, manual and full/partial refund breakdowns are currency-specific. A fully repaid payment contributes its cumulative confirmed refund amount to the full category. Amounts awaiting review never enter confirmed gross.

API tests covered request races, duplicate IDs, approvals, pending and failed transfers, rejection, explicit access decisions, retained skill progress, duplicate documents, cross-family denial, Stripe intent and amount mismatch, idempotent success, and agreement across reports. The expanded suite passed 99/99 again. Six migration, configuration and calendar checks passed. The populated migration test runs with `node --test tests/finance-migration.test.mjs`.

## Currency and print follow-up

The creation and editing forms both use the API currency catalog. Catalog pricing and the success page honor currency precision. Fixed coupon configuration retains the original two-decimal storage limit and rejects values that would silently round. No coupon redemption or exchange-rate behavior was added.

The receipt journey prints Arabic and English content with matching direction, checks the non-tax designation, generates actual Chromium PDF bytes and submits the English PDF. The initial test injected its authentication token into the print frame, which correctly triggered session revalidation. The fixture now initializes only on the first top-level navigation. Assertions check that printing preserves the selection and receipt number.

The initial LiveKit check failed because the local build lacked loopback origins in the content security policy. Rebuilding with the repository CI values `NEXT_PUBLIC_API_URL=http://127.0.0.1:4000` and `LIVEKIT_URL=ws://127.0.0.1:7880` restored synchronization. The unmodified real LiveKit test passed. No CSP or security settings changed.

## Final verification

- API 99/99. Migration, calendar and configuration tests 6/6. No skipped tests.
- Full browser coverage passed across batches. The final suite's first 29 isolated batches passed 82 executions, including LiveKit and E2. The last batch caught a currency-label order regression. Restored the existing amount-first format, kept the original USD assertion and added JPY and KWD assertions. Rebuilt the web app and reran that entire batch, 43/43 passed. Combined 125 successful executions, 124 distinct cases, since Playwright also matches game-homework with the homework filter.
- ESLint passed with max warnings zero, TypeScript passed, Prisma 5.22 client generation and schema validation passed, both production builds passed. All 166 tracked reference HTML files remain unchanged.

## Operating limits

Reconciliation verifies externally initiated Stripe refunds by admin-supplied refund ID. No live account, provider credentials, bank settlement, tax compliance or hosted migration was tested. Staff must verify bank evidence and recheck pending provider results. Legacy entries with missing or contradictory references need an administrator to match the original external evidence. No inferred refunds, automatic access policy, recurring billing, or hosted release were introduced.
