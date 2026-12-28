# E6 communication and transactional delivery

The table describes channel eligibility. An administrator must enable new external routes. “Optional” requires a recipient preference. Every WhatsApp send requires account consent, an international number and a configured template for the resolved language.

| Event | In app | Email | WhatsApp |
| --- | --- | --- | --- |
| Account creation | Yes | Yes | No |
| Password recovery | No | Independent secure flow | No |
| Enrollment or successful manual renewal | Yes | Yes | With consent |
| Confirmed payment or settled refund | Payer | Yes | Optional |
| Ordinary receipt available | Payer | Yes | No |
| Upcoming lesson | Yes | Optional | With consent |
| Schedule change or cancellation | Yes | Yes | With consent |
| Homework, deadline, extension, reopening, retake authorization | Yes | Optional | Optional |
| Published accepted grade or report | Yes | Optional | Optional |
| Upcoming expiration, expiration, manual renewal availability | Yes | Subject to subscription preferences | With consent and preferences |
| Published academy announcement | Audience | Optional | Optional |

## Event ownership and privacy

- API business transactions call `lib/communication.ts` with a source ID and minimal context. StudentNotification and AcademyNotice retain existing read state, role destinations and historical records. Existing enrollment, schedule and announcement notices can supply their own in-app copy. External provider calls run separately. Security mail stays outside operational switches.
- Child events resolve the current linked parent via StudentProfile. A supplied payer must match. Before dispatch the worker checks current user status, relationship, preferences, applicable source state and permission. Student accounts receive no external operational messages. Financial alerts omit the student inbox. No private feedback, classroom tokens, attachments or grade values are required. Links lead to authenticated workspaces.
- Existing enrollment, lesson, grade and report WhatsApp settings remain available. New optional events require explicit selection. Parent settings store notification language and categories by user. Changing consent suppresses ineligible pending deliveries. An already submitted provider request cannot be recalled.
- Admin rules are staff-protected. Application templates are bilingual plain text with preview, length and character restrictions. The system adds localized date or currency data using the academy timezone and original currency. Language uses explicit recipient settings, student UI language where applicable and the academy fallback. Browser storage is never used to resolve an external recipient. WhatsApp names identify separately approved provider templates with four text parameters for name, course or academy, update and link. Configuration cannot certify Meta approval.
- Payment confirmations follow successful settlement or review clearance. Requests, review holds, waivers and free orders do not generate cash confirmations. Refund alerts follow confirmation only. Receipt availability refers to ordinary documents without a tax claim. No access or billing decisions are made by the scheduler.
- Homework follows publication and the applicable lesson release. Assessed game and standard grade alerts use published accepted results. Source and revision keys separate deadline and permission changes from attempts. No grade or reward calculations change.

## Storage and dispatch

Migration `20261230100000_communication` retains WhatsAppNotification and its unique key. It adds a channel defaulting to WHATSAPP, optional context, nullable student association, delivery timestamp, retry metadata and provider lookup index. Existing statuses remain unchanged. Nullable unique inbox event keys leave historic rows unclassified. User.communication stores scoped options. CommunicationRule uses row-level security. No browser database access is required.

Each channel has a distinct idempotency key. A conditional transactional claim moves PENDING to SENDING, increments attempts and records a claim. Each pass handles up to ten claims. Provider success with a message ID means ACCEPTED. SMTP acceptance has no independent delivery confirmation. Signed WhatsApp delivered or read events set DELIVERED. Duplicate receipts and later failures cannot downgrade delivery. A matching opaque outbox ID can reconcile a signed receipt after an HTTP timeout. Unknown or ambiguous provider IDs without a match cannot establish delivery.

Explicit SMTP 4xx and HTTP 429 rejection are retryable with exponential backoff capped at one hour. The configured attempt ceiling is 1–10, default 5. Admin retry requires a transient rejection and remaining allowance. Permanent rejection is FAILED. Timeouts, ambiguous transport failures and two-minute abandoned claims become UNKNOWN. Investigate them with provider evidence before taking any action. Never blindly replay. SKIPPED covers preference or eligibility suppression and historical WhatsApp cancellations. Obsolete sends can also be CANCELLED. Audit entries record configuration, preferences, claims, outcomes, retries and status changes without raw messages or provider secrets.

Lesson reminders retain the existing ten-minute default. Admins select lead minutes for lessons and upcoming expiration. The worker scans absolute instants, keys reminders by schedule and rechecks dates, cancellations, subscription end and supersession. Manual renewal uses E3 eligibility. Expiration announcements begin with rule activation, without historic backfill. Future push would require an additional channel adapter, device authorization and consent plus storage constraints. No push service is enabled.

## Operator setup for a future hosted release

- Set FRONTEND_URL to the trusted web origin. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and MAIL_FROM for the existing mail service. TRANSACTIONAL_EMAIL_ENABLED gates operational email independently of password recovery.
- Configure WHATSAPP_ENABLED, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_API_VERSION, WHATSAPP_TEMPLATE_NAME and WHATSAPP_TEMPLATE_LANGUAGE for the legacy integration or supply approved language-specific names in rules. Set WHATSAPP_APP_SECRET and WHATSAPP_VERIFY_TOKEN for GET verification and raw-body HMAC-SHA256 POST callbacks at /api/notifications/whatsapp/webhook. Verify sender ID and approved template language before activation.
- The API timer runs every 30 seconds when an enabled transport starts it or NOTIFICATION_TIMER is true. For a future Render scheduler use POST /api/notifications/dispatch with x-cron-secret matching NOTIFICATIONS_CRON_SECRET (at least 32 characters). Keep secrets server-side. Use a reliable running scheduler even for in-app-only reminders.
- Apply the migration only through a separately approved release. Validate sender identity, SMTP acceptance, actual inbox placement, provider template approval, webhook reachability and provider-specific status behavior in an authorized environment. Local tests use loopback SMTP and controlled HTTP responses. No real deliveries or hosted changes were authorized.

## Verification

- Final isolated API run passed 106/106 with zero skips, plus review setup 1/1. Only the loopback database port changed to 55433 to keep API fixtures separate from Playwright. Fourteen additional checks passed including populated migration preservation of an existing provider acceptance.
- E6 coverage uses a local SMTP capture and simulated Meta requests, signed callbacks, duplicate and out-of-order statuses, recovery after uncertain dispatch, concurrent claims, family reassignment, consent withdrawal, bounded retries and schedule revisions. The financial and academic fixtures check settlement and published-result notices. A test expectation initially overlooked an explicitly published higher score. Each authorized revision now asserts one notice and a rejected replay.
- Full browser run passed 126 of 127 executions. The English admin group timed out after five seconds waiting for English on /admin/legacy?section=courses during concurrent checks. It passed unchanged in isolation on the final build. The notification test also passed again on that build, covering parent consent and options, admin template editing, Arabic and English at 320, 820 and 1440 pixels. The runner selects game homework twice. All 126 distinct tests passed across runs, without a clean single full run. The real local LiveKit media, ink, permissions and late-join material journey passed.
- TypeScript, ESLint with zero warnings allowed, Prisma generation and validation, API and web production builds passed. The final web changes received a targeted rerun. No hosted migration, deployment, external communication or real financial operation was performed.

Remaining verification includes production provider acceptance, scheduler uptime, mailbox deliverability and signed callback correlation with actual Meta templates. A missing callback or provider ID cannot establish device delivery. Configuration checks only establish local readiness. Existing historic in-app copy remains in its original language.
