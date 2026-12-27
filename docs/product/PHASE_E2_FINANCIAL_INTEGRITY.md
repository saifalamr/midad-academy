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
