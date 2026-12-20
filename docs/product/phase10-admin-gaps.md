# Phase 10 remaining gaps across all 33 admin screens

This is an evidence index, not a claim of visual parity or hosted acceptance. Original Stitch HTML remains unchanged. Pixel measurements include differences in static sample records and controlled API fixtures. Batch A did not compute a pixel MAE; its measured heading and main geometry matched. See each batch visual folder for paired images and detailed measurements.

| Screen | 390px MAE /255 | 1024px MAE /255 |
| --- | ---: | ---: |
| p11-01-admin-dashboard | n/a | n/a |
| p11-02-user-management | n/a | n/a |
| p11-03-student-management | n/a | n/a |
| p11-04-student-admin-profile | n/a | n/a |
| p11-05-parent-management | n/a | n/a |
| p11-06-teacher-management | n/a | n/a |
| p11-07-teacher-assignment | n/a | n/a |
| p11-08-curriculum-mgmt | 19.84 | 4.36 |
| p11-09-curriculum-builder | 10.68 | 5.23 |
| p11-10-content-management | 12.51 | 7.33 |
| p11-11-course-management | 4.97 | 2.97 |
| p11-12-course-builder | 7.77 | 7.7 |
| p11-13-enrollment-mgmt | 9.48 | 7.54 |
| p11-14-academy-scheduling | 12.93 | 5.32 |
| p11-15-classroom-mgmt | 10.06 | 6.94 |
| p11-16-placement-mgmt | 6.52 | 3.48 |
| p11-17-placement-builder | 12.81 | 9.73 |
| p11-18-game-city-mgmt | 7.03 | 6.16 |
| p11-19-game-content-builder | 13.91 | 8.07 |
| p11-20-gamification-mgmt | 12.34 | 6.82 |
| p11-21-rewards-store-mgmt | 8.27 | 4.09 |
| p11-22-virtual-pet-mgmt | 8.2 | 3.33 |
| p11-23-financial-dashboard | 9.43 | 4.68 |
| p11-24-payment-management | 7.53 | 4.08 |
| p11-25-subscription-mgmt | 7.33 | 4.22 |
| p11-26-discounts-coupons | 7.39 | 6.48 |
| p11-27-service-requests | 5.14 | 2.72 |
| p11-28-communication-center | 9.67 | 5.32 |
| p11-29-notification-mgmt | 5.83 | 3.03 |
| p11-30-reports-analytics | 5.87 | 2.13 |
| p11-31-audit-logs | 5.36 | 2.57 |
| p11-32-academy-settings | 5.45 | 2.83 |
| p11-33-admin-security | n/a | n/a |

## Functional gaps and intentional visual differences

- **p11-01–07, p11-33:** Durable account suspension, sole-teacher removal policy, and per-device session inventory require additional schema/product rules. Admin English copy remains incomplete. Reference cards contain sample figures and people; verified data changes card content.
- **p11-08–17:** Live classroom connection quality is not measured by the current admin API. Curriculum hierarchy, schedule, application, and placement builder screens have the largest static-fixture/content differences. Final rubrics and level criteria must be authored by administrators; no values were seeded.
- **p11-18–22:** Approved pronunciation audio and authored content are still needed. Game builder and gamification screens differ where the reference shows fixed games, reward amounts, and engagement counts. Hosted gameplay acceptance remains pending.
- **p11-23–26:** Coupon redemption/stacking, tax/invoice compliance, and refund policy need approval before activation. No automatic renewal or real charge is enabled. ARR and collection rates from Stitch are omitted because no defensible calculation exists.
- **p11-27–32:** Automatic email/WhatsApp template delivery remains tied to provider-approved configuration; these admin templates currently support audited in-app campaigns only. Audit records do not contain IP addresses, so none are displayed. Maintenance mode remains disabled pending an application-wide enforcement and recovery procedure. Name/timezone/default-language settings are saved with audit and version checks, but their propagation to all role interfaces remains a follow-up. Retention, utilization, and delivery percentages in Stitch are omitted because the source data does not support them.
- All screenshot pairs were captured with light-theme Arabic UI. Complete English copy, dark-theme pixel comparison, live provider notification delivery, and hosted TEST acceptance remain separate checks.

## Deployment order

Back up hosted data, apply pending additive migrations in timestamp order (`20261220100000_admin_curriculum_content`, `20261221100000_admin_finance_coupons`, `20261222100000_admin_communications_settings`), then deploy API before web. Keep schema on application rollback until new authored records are reviewed. None of these steps were performed in this branch.
