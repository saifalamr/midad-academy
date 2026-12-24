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
