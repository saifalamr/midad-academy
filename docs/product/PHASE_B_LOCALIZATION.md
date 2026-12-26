# Phase B | Language ownership

Previously, the document, authentication forms, role components and feedback read or updated one browser value independently. A student overview fetch could replace the entire family's choice. The old key has no verifiable owner. Ignore it, including during initial document setup.

- Bind language on verified session changes. Prefer the student profile language, then an account choice on this browser, then a one-time guest choice, then the academy default, then Arabic. An existing student profile value of Arabic is authoritative because the current schema cannot distinguish a default from an explicit selection.
- Consume the guest choice on sign-in. On logout, resolve guest defaults again. Parent and child identities use distinct keys. Non-student accounts have browser-local preferences. The student profile editor continues to save through the existing API.
- Only the active key updates the current document across tabs. Session changes trigger a fresh identity check. Storage never grants access.
- Use the shared language hook for direction, labels and language changes. Keep both home dictionaries aligned with typed keys. Format interface dates and numbers by locale and isolate authored course text with automatic direction.
- Verify with the language ownership, homepage localization, entry feedback, authorization and role switching browser tests against the isolated preview. Check both layout variants, catalog retry and original Arabic content.

## D1 public and enrollment verification

Baseline `66e2973`. Public information, payment returns, placement management and legacy course and enrollment views now use the same language owner. Existing bilingual pages retain their dictionaries. Status and validation messages are translated for display without changing request payloads. Course level labels and month formatting are shared. Authored Arabic questions, course text and teacher notes remain intact.

The isolated preview passed 31 browser tests across the enrollment, public, authentication, shared-state and parent groups, plus lint, TypeScript and the web production build. See `public-localization.spec.ts` and `enrollment-localization.spec.ts`. Payment return states use controlled responses. The existing Phase 3 test covers bank enrollment locally. No live payment was made.

## D2 student, family and game interfaces

Baseline `9d85fb7`. The Phase B provider still owns language selection. No account, enrollment, scoring, consent, reward or authorization changes were made.

- Reused the student dictionary for progress, journey, profile, lesson, homework, game access, loading and accessibility labels. Authored titles, prompts, choices and handwriting targets keep their source text and reading direction.
- Localized the older student and family overviews, writing submissions, recording controls and homework states. Parent reports reuse the monitoring status labels. Store details reuse the store category labels.
- Used the active locale for displayed dates, levels, counts and game results. Direction-sensitive arrows mirror in English. Arabic learning tasks and media controls retain their original direction.
- Existing account switching, game homework reports, game library filters, world map, game template instructions and parent scheduling dictionaries remain in use.

### Verification scope

The four `d2-*.spec.ts` files run in separate ephemeral previews to respect request limits. The shared fixture checks 39 routes per language across 390, 768 and 1440 px widths, including document and label direction, horizontal overflow, Arabic content matching a navigation key, accessible controls, progress formatting and restricted access. It supplies a language on the authenticated student response without changing the account.

The academy leaderboard needs a configured time zone. The test sets one through the local admin API with MFA. Before D3, omitting it passed an unsupported far-future date to Prisma. The preview course ID `preview-arabic` also fails the course leaderboard CUID validator. The browser checks the rejection and the private academy view separately. Neither limitation was addressed by relaxing validation or changing ranking rules.

At `1317bff`, all six bilingual browser cases and 30 related regressions passed. The regressions cover identity isolation, child switching, game homework, writing, teacher assessment, family reporting, navigation and responsive layouts. The API suite passed 96/96, including all six game templates, consent and duplicate reward protection. The six templates were not individually played in both languages. The preview store, card and pet screenshots show unpublished or empty states. Populated states depend on approved content.

ESLint, TypeScript, Prisma client generation and web and API builds passed. No hosted changes were made.

## Phase D3 — Teacher workspace

### Leaderboard follow-up

At `a1d4b4b`, an unconfigured academy period returns no scores and a null period. No time zone is inferred. API coverage uses a generated course CUID for the enrolled learner, checks privacy and keeps the rejection for the malformed preview identifier and for unauthorized access.

### Teacher interface

The teacher dictionary resolves full UI strings. Broad word replacements used to modify lesson titles such as `الدرس في القراءة`. The bilingual fixture also uses `القراءة` as a course name that matches an interface key. Keep authored content separate from translated controls, including in selects and accessible names.

The corrections cover dashboard and calendar details, courses and learners, class preparation, materials and writing, homework and grading, games, attendance and assessment, reports, communications, notices, account settings and legacy teacher screens. The parent report uses the original Arabic homework assessment labels. Existing bilingual More navigation, game homework controls, language ownership and MFA mechanics remain unchanged.

### Verification scope

The four `d3-teacher*.spec.ts` cases use isolated previews, teacher MFA and the same route table in Arabic and English. The fixture rotates 390, 768 and 1440 px widths across routes. It checks document language, heading direction, accessible names, authored text and horizontal overflow. Representative screenshots are produced during each run.

The route matrix covers 29 paths per language. Written-answer rendering uses a fixture response with a quiz title, question and answer that match UI labels. The separate grading, report and game homework workflows run against the isolated API. The matrix does not exercise every combination of populated attempt, error state and viewport.

D3 passed all 96 API cases, four bilingual browser cases and 20 related browser regressions, ESLint, all eight TypeScript tasks and both production builds. No hosted changes were made.

## Phase D4 — Admin workspace

Baseline `6fac8b6`. Admin screens use Phase B ownership and the existing student and teacher label lookups, level and number formatters, enrollment statuses and feedback controls. The admin dictionary supplies the remaining labels, API messages and audit actions. Translate interface literals and recognized codes only. Keep submitted identifiers, prices, authored content, exported data and access rules separate from display formatting.

- Localized the five Stitch admin batches, shared navigation and account access, legacy management, curriculum and quiz editing, session details, materials, homework, notification readiness and standalone game editors.
- Kept existing academy views, course directory, placement management, pagination, language ownership and MFA flows. Fixed wrapping for substitute assignment and narrow game forms.
- The D4 browser fixture uses a local course and an Arabic session title identical to a navigation label. It checks localized headings and direction, account and curriculum dialogs, coupon option values and maintenance recovery across reloads. It does not submit a real payment or send external notifications.

### D4 verification

All eight D4 cases passed across isolated previews. Each language covers 55 route variants with heading and overflow checks at 390, 768 and 1440 px. The related regression set passed 25 unique cases, including account creation, scheduling, enrollment, permissions, session materials and homework. The initial combined runs hit a timeout and MFA rate limits. The affected cases passed separately with unchanged assertions and security controls.

The local API suite passed 96/96, including authorization, financial and maintenance behavior. ESLint, eight TypeScript tasks and both production builds passed. Coverage used local data and provider-independent tests. It does not certify every populated state or external service.

## D5 · Live classroom and shared states

Classroom controls use the account language from Phase B. The classroom dictionary reuses teacher and student labels and formats display values without translating stored lesson text, Arabic exercises, submissions or participant names. Changes cover session details, lobby and device checks, waiting, live controls, connection feedback, whiteboard tools, writing and materials, live games and monitoring, attendance, completion and read-only observation. The room follows the selected direction while shared drawing coordinates stay unchanged.

Existing shared feedback, notifications, loading, offline, maintenance, access-denied and error views already use localized copy. They required no new dictionary. Shared-state browser coverage includes mobile language and theme, maintenance and session recovery.

Local verification used the production web build, isolated preview database, Chromium and a real local LiveKit server with simulated media devices. The classroom test switches account language from another tab during a call, checks permission and language isolation, preserves an Arabic game prompt, and checks English lobby and room layouts at 390, 768 and 1440 px. It also exercises synchronized ink, materials, writing, games, observer access and completion. Hardware-specific camera and microphone behavior and hosted networking were outside the local run.

The 25 additional browser cases passed across lobby, clock, microphones, whiteboard, Phase 11 shared states, parent, materials, writing and academy suites including join retry. All 96 API tests, ESLint, TypeScript and both production builds passed. The unchanged API build reused the task cache.
