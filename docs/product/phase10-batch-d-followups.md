# Phase 10 Batch D deployment and product follow-ups

Pending migration: `20261221100000_admin_finance_coupons`. It adds the `AcademyCoupon` table, foreign key to Course, code uniqueness, value/date constraints, RLS, and direct-role revocations. It does not rewrite existing finance or course rows. Apply it after previously pending migrations in timestamp order, before deploying the Batch D API and web. Back up the hosted database first. Roll back app binaries before considering a table rollback; retain the coupon table and records until reviewed.

Coupon configuration is intentionally separate from checkout. Product approval is still needed for eligibility, stacking, expiration interpretation, redemption counting, and refund reversal before coupon redemption can be enabled. Existing Stripe and bank transfer flows remain authoritative. No automatic charges or automatic billing are enabled. Invoice files require separately approved compliant PDFs; tax and invoice compliance rules need academy/legal review. Financial exports contain database records only.

The admin course terms API was reused for subscriptions and now audits prior and next finance terms. Existing enrolled records remain intact. Staff MFA remains mandatory. Hosted migration, deployment, and any real payment/provider acceptance require a separate approved release step.
