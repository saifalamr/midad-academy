# Phase 7 parent experience: final handoff

## Implemented and verified locally

All 21 parent routes in `design/stitch/SCREEN_MAP.md` now point to their original `design/stitch/screens/parent/` references. Batch D adds supervised parent–teacher threads and audited attachments, read-only live observation, per-child game limits and leaderboard consent, six-digit hashed parent PIN switching with password recovery, parent notifications, support tickets, and account settings. Parent-child links are checked on child-scoped requests. Teachers can reply only for active enrollments in their courses; administrators can read the audit stream. The original HTML files remain unchanged.

The independent-game timer counts server-created active intervals in the academy timezone. Pauses do not count. Existing unfinished attempts are not treated as continuously active on migration; the next verified play action opens a fresh interval. Lessons and homework do not use this timer.

## Visual comparisons

Reference and implementation captures, side-by-side images, and `metrics.json` are under `phase7-batch-{a,b,c,d}-visuals/`. The correction pass regenerated A, C, and D on a local production build; B was reviewed without code changes. Captures use the same Arabic fonts, 390px and 1024px widths, and controlled UI states. Dashboard fixture attendance and controls consent were aligned with their reference states; no production record was changed. Values below are mean absolute RGB channel difference (0–255) over the shared screenshot height; a lower number is closer. Each metrics file also records both full-page heights.

| Screen | 390px | 1024px | Screen | 390px | 1024px |
|---|---:|---:|---|---:|---:|
| p8-01 Dashboard | 14.07 | 3.58 | p8-02 Children | 9.21 | 2.31 |
| p8-03 Add/edit child | 7.47 | 2.43 | p8-04 Child overview | 9.57 | 1.71 |
| p8-05 Progress | 13.10 | 10.87 | p8-06 Reports | 17.23 | 8.95 |
| p8-07 Attendance | 15.40 | 9.93 | p8-08 Homework | 14.50 | 7.85 |
| p8-09 Calendar | 6.42 | 1.49 | p8-10 Booking | 9.73 | 3.22 |
| p8-11 Rescheduling | 11.02 | 3.47 | p8-12 Subscriptions | 11.93 | 6.68 |
| p8-13 Renewal | 18.25 | 6.80 | p8-14 Payments | 11.68 | 5.11 |
| p8-15 Communication | 7.87 | 2.28 | p8-16 Observation | 8.07 | 8.79 |
| p8-17 Controls | 8.89 | 7.86 | p8-18 Switching | 13.32 | 5.27 |
| p8-19 Notifications | 10.39 | 5.20 | p8-20 Support | 10.30 | 5.80 |
| p8-21 Settings | 6.76 | 4.62 | | | |

The correction pass restored the dashboard's booking/message actions, active subscription and notification rows, card accents, and lesson emphasis. It moved calendar filters into the reference legend, made rescheduling selectors available without changing the default form geometry, matched renewal card layout, and aligned parental control card dimensions and status badges. Dashboard improved from 20.66/14.78 to 14.07/3.58; calendar from 13.82/5.71 to 6.42/1.49; controls from 18.07/10.38 to 8.89/7.86 (390px/1024px).

**Intentional functional differences:** Renewal displays configured prices and explicit consent, without the Stitch sample discounts, issued invoice, or automatic payment confirmation. Controls and switching use the approved six-digit PIN; the reference depicts four digits. Independent games are limited by the configured daily duration, without the reference's unapproved lesson-gated rule. Child selectors, approval forms, verified financial states, and empty states remain visible where real functionality requires them. Static example statistics are not inserted into production.

**Remaining visual differences:** Mobile renewal is 18.25/255, dashboard 14.07, reports 17.23, attendance 15.40, and homework 14.50. Some difference is fixture text and record volume; the reports/attendance monitoring filters and add/edit child form still occupy more vertical space than the static references. These are measurable layout differences, so the 21 screens are **not yet pixel-perfect**. Review their comparison images before visual acceptance.

Batch D responsive checks covered 320px, 390px, and 1440px, Arabic RTL, English LTR, and dark mode: 21 checks, no horizontal overflow or direction failures. Batch C's 18 equivalent checks also passed. A comparisons were regenerated at 390px and 1024px; B retains its prior controlled captures. Targeted browser interactions passed for dashboard links, calendar filters, rescheduling selectors and validation, child controls and PIN gating, and explicit renewal consent.

## Pending migrations and deployment order

The Phase 7 additive migrations are `20261211090000_parent_child_profile`, `20261211120000_parent_scheduling_billing`, and `20261211150000_parent_communication_controls`. The last migration creates PIN, controls, supervised messaging, support, and active game-time tables and backfills historical attempt intervals. It does not delete or rewrite child, course, payment, or reward records. New tables have foreign keys, checks, indexes, RLS enabled, and direct public/Data API grants revoked. A single-open-interval index protects time accounting. The API's database role must own or have explicit access to these tables.

Before any hosted rollout, reconcile the host's migration history (including earlier Phase 3–6 migrations) and take a verified backup. With approval, apply migrations in their recorded order, deploy the API with individual-session privacy, PIN, game-time, and parent-scoped authorization guards, then deploy the web app. Verify existing TEST accounts, enrollments, bookings, invoices, and live observation permissions afterward. Do not roll the API back to a version lacking individual-session privacy guards once private bookings exist. For rollback, revert web first, then use an API hotfix retaining those guards while disabling new endpoints. A database restore requires exporting and reconciling any new bookings, consent, messages, support tickets, and game-time records. No hosted migration or deployment was performed here.

## Remaining dependencies

- Teacher and admin interfaces must expose supervised conversations, lesson observation policy, support queues, scheduling approval, subscription configuration, and invoice issuance. The scoped APIs and audit records are present; staff interfaces belong to their later phases.
- Live observation requires an active classroom and working LiveKit configuration. It has subscribe-only observer tokens and no recording feature.
- Compliant invoice PDFs, renewal mandates and policy, approved course terms, and configured game content remain external/admin dependencies. Automatic billing stays disabled without explicit consent and provider support.
- Existing carryovers remain: transparent logo refinement, loading screen reference p12-01, educational audio, hosted game/reward acceptance, and dependency security audit.
