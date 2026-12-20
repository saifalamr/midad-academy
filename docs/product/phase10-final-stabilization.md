# Phase 10 final stabilization

All 33 original Stitch HTML screens were compared with the current React implementation at 390px and 1024px. Paired captures and raw measurements are in `phase10-batch-{a,b,c,d,e}-visuals/`. Mean absolute pixel difference (MAE) is measured over the first 1024 vertical pixels on a 0–255 scale. These values include differences in fixture content and are not proof of pixel parity. No capture reported a page error or horizontal overflow at those widths. All batches also checked 320px and 1440px overflow.

| Screen | 390px MAE | 1024px MAE |
| --- | ---: | ---: |
| p11-01 | 6.27 | 5.21 |
| p11-02 | 13.55 | 4.96 |
| p11-03 | 4.48 | 2.57 |
| p11-04 | 10.27 | 4.21 |
| p11-05 | 6.52 | 2.77 |
| p11-06 | 17.32 | 7.3 |
| p11-07 | 10.39 | 2.92 |
| p11-08 | 19.84 | 4.36 |
| p11-09 | 10.68 | 5.23 |
| p11-10 | 12.51 | 7.33 |
| p11-11 | 4.97 | 2.97 |
| p11-12 | 7.77 | 7.7 |
| p11-13 | 9.46 | 7.4 |
| p11-14 | 12.93 | 5.32 |
| p11-15 | 10.06 | 6.94 |
| p11-16 | 6.52 | 3.48 |
| p11-17 | 12.81 | 9.73 |
| p11-18 | 7.03 | 6.16 |
| p11-19 | 13.91 | 8.07 |
| p11-20 | 12.34 | 6.82 |
| p11-21 | 8.27 | 4.09 |
| p11-22 | 8.2 | 3.33 |
| p11-23 | 9.43 | 4.74 |
| p11-24 | 7.53 | 4.14 |
| p11-25 | 7.33 | 4.28 |
| p11-26 | 7.39 | 6.53 |
| p11-27 | 5.14 | 2.72 |
| p11-28 | 9.67 | 5.32 |
| p11-29 | 5.83 | 3.03 |
| p11-30 | 5.87 | 2.13 |
| p11-31 | 5.36 | 2.57 |
| p11-32 | 5.45 | 2.83 |
| p11-33 | 7.62 | 3.24 |

## Visual assessment

The common shell, heading positions, main widths, and mobile navigation align with the references in the measured states. The largest differences are p11-08 (19.84), p11-06 (17.32), p11-19 (13.91), p11-02 (13.55), and p11-14 (12.93) at 390px. Their references contain sample users, illustrations, counts, course content, or authored games that differ from the controlled real-data fixtures. The p11-06 teacher management action was corrected to the Stitch dark primary button. New suspension and session controls add visible actions that are absent from the original static HTML; they are intentional functional additions. Other pixel differences remain visible, so exact parity is not claimed. Original HTML was not changed.

## Functional stabilization

- Verification: full isolated API suite 94/94 passed; API/web TypeScript checks, Prisma validation, API/web production builds, and all 33 browser screenshot pairs passed. The browser captures exercise controlled API fixtures, while authorization, concurrency, and cross-role behavior are checked in the API suite. They are not hosted acceptance tests.
- Account suspension is persisted, audited with a reason, invalidates existing tokens, blocks login and MFA tickets, and prevents self-suspension or suspension of the last active admin. Restoration is audited.
- Teacher replacement uses the existing course assignment endpoint and conflict checks, excludes suspended teachers, and writes an audit event. Sole-teacher removal remains blocked pending a product-approved replacement/coverage policy.
- Newly issued login sessions are tracked per device and can be individually revoked by the admin who owns them. Legacy sessions issued before this release are not individually listed; global logout-all invalidates them through `tokenVersion`.
- Admin TOTP enrollment, repeat login, one-use recovery, and protected API access were checked in the API suite. Existing staff MFA setup remains available to unenrolled admins to avoid lockout. The required encryption key and recovery procedure remain deployment prerequisites.

## Remaining product and integration dependencies

- Curriculum rubrics, level criteria, game questions, approved Arabic pronunciation audio, prices, reward amounts, store items, rank thresholds, and pet criteria must be configured by authorized staff. Hosted Game City and rewards acceptance remains outstanding.
- LiveKit multi-participant media, parent observation isolation, whiteboard multi-instance synchronization, and provider-level classroom ending require hosted/provider acceptance. Browser fixture tests do not establish genuine media quality.
- Coupon redemption/stacking, tax-compliant invoice details, refund policy, and automatic renewal activation need explicit product/compliance decisions. No charges or bulk notifications were made.
- Email/WhatsApp delivery needs provider configuration. Academy timezone and language propagation across all role interfaces, complete admin English copy, and dark-theme pixel parity remain open. Dependency security review remains due before commercial release.

## Migration and deployment readiness

New migration `20261223100000_admin_account_controls` adds a nullable `User.suspendedAt` and a new `UserSession` table with user foreign key, token-version snapshot, expiry/revocation timestamps, index, RLS, and direct-role grant revocations. It has no backfill, destructive statement, or rewrite of existing user records. Existing accounts remain active and prior tokens remain valid until their existing expiry or global revocation. Session tracking applies to new tokens only.

Phase 10 migrations in repository order: `20261220100000_admin_curriculum_content`, `20261221100000_admin_finance_coupons`, `20261222100000_admin_communications_settings`, `20261223100000_admin_account_controls`. Earlier migrations from Phases 3–9 may also be pending on hosted TEST; check `_prisma_migrations` before deployment, and apply every unapplied migration in timestamp order. No hosted migration was applied in this task.

For a separately approved release: take and verify a database backup; inspect migration status and constraints; provide `STAFF_MFA_ENCRYPTION_KEY` as the canonical base64 encoding of exactly 32 random bytes (44 characters ending in `=`, stable across API instances), along with existing `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, and provider secrets; apply migrations; deploy API before web; then smoke-test admin MFA/recovery, login/session revocation, account suspension/restoration, teacher assignments, finance and cross-role reads. Roll back application versions first if needed while retaining MFA enforcement. Preserve additive schema and new records until reviewed; restoring a database snapshot is a last resort because it would overwrite newer hosted activity.
