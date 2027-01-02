# E7.5.5 • Private student residence

## Student journey

Open My room (غرفتي) from Game City, the profile or inventory. The default scene is free. Opening it reads the signed-in student's data without creating a room, grant, purchase, reward or entitlement. Use the wardrobe hotspot or the conventional navigation below the scene. The actor uses the existing adventurer preference and compatible equipment. Wave, read, rest, celebrate and idle reuse AdventureArt. The active companion uses the earned stage art and equipped accessory from petAppearance. Play posts the existing pet interaction before showing its reaction. No active pet means a link to the collection. The guide remains independent.

Use the four native selectors to preview changes. None clears a slot. Restore default clears the preview. Save commits the arrangement. Only saved choices survive navigation. A conflict requires a reload. Rank comes from the highest published minimum met by lifetime XP. There is no coin or course point conversion. Empty shelves reflect actual ownership. The badge selector uses earned achievements only. Cards include non-revoked acquisitions even after archival. Selecting a card or badge exposes its description when supplied. Names and descriptions retain catalog language.

## Compatibility and administration

| Position | Reference | Ownership and compatibility |
| --- | --- | --- |
| desk | cosmetic ID | Approved BACKGROUND with objects-book, travel-journal or travel-lens |
| shelf | cosmetic ID | Approved BACKGROUND with objects-key, travel-chest or travel-opened |
| badge | badge ID | Student achievement |
| card | card ID | Student collectible with no revocation |

The two decoration positions reuse the existing cosmetic classification and exact reviewed /game-art/v1/<id>.webp paths. Configuring an unrelated background does not make it room decor. Room placement is independent of profile selection. Administration → Store and cards → economy support provides thumbnail buttons to fill the existing cosmetic form. Review, approve and grant or link a compatible product through the existing authorized workflows. Publication and price decisions stay with the owner. No new catalog or entitlement is seeded. The store detail and inventory link compatible items to the room.

## Privacy, consistency and deployment

GET and PATCH /api/student-experience/room derive the student from authentication. No student parameter, room sharing route or remote parent permission exists. The administrative GET /api/student-experience/room/decorations lists only static references. Delegated students follow the established parent PIN flow. The client keys the view by user and checks response identity. The server ignores browser storage for layout and sends private, no-store. Only built-in artwork paths are rendered on display pieces. External art needs a reviewed local mapping. The scene is loaded only in the room and uses a responsive picture. Other display artwork loads when selected.

StudentRoom is a separate optional one-to-one record so layout JSON does not travel with ordinary profile queries. Under the existing student row lock the server checks the account, revision and every reference. Only the four validated IDs and a fresh revision are stored. Simultaneous edits based on one revision cannot both overwrite it. Read-time filtering excludes invalidated selections. Virtual refunds clear matching purchased cards or final cosmetic ownership in the same transaction and advance the revision. Other display slots, grants, receipts and balances follow the existing store rules.

Cumulative migration inventory for the next authorized deployment, subject to checking actual hosted history:

1. 20270104100000_adventurer
2. 20270105100000_private_room adds StudentRoom with a student primary/foreign key, JSON object check, RLS and direct API role revocations. No existing table data is rewritten.

A disposable PGlite run applied prior migrations, inserted a user, student with girl preference, XP and a coin ledger entry, applied the room migration, compared the joined records, verified zero default rooms and rejected an unknown student FK. PGlite serializes database work. Real multi-connection PostgreSQL testing remains outstanding.

## Art and remaining acceptance

See scripts/game-art/room.json for ImageGen provenance, reference, output sizes and hashes. The architectural shell, cushion, table, wardrobe and empty shelving are fixed. The four contents, character, equipment and companion are independent layers. Arbitrary furniture placement and public visits are outside this scope.

Carry forward full clothing, hair, shoes, backpacks, equipment alignment, directional refinement and human animation review. Pets still need approved additional species where needed, directional movement, walking, resting, applicable flight, multiple accessory slots and legacy compatibility. Catalog and prices, six unconfigured badge mechanisms, parental spending oversight and any historical undelivered purchases require review. Academic review, twelve mandatory recordings, six optional scripts and course mapping remain open. Commercial artwork clearance, physical devices, platform optimization and cumulative hosted migration review remain pending.

## Local measurements and evidence

In the recorded Chromium journey at 390 × 844 with 3× CPU slowdown, 70 ms latency and 625,000 bytes/s download, the cold visit from Game City reached decoded scenery and an idle actor at 7,383 ms on the page performance clock. The background transferred 120,730 bytes and all recorded resources 1,775,981 bytes. A repeat load with equipped adventurer and evolved pet reached the same check at 3,562 ms, with 300 background bytes and 84,269 resource bytes. The page clock includes earlier navigation work on client-side transitions. These are single observations with different cache states, not a controlled estimate of pet overhead. The cold path needs attention in platform optimization. In both samples the 43rd of 45 sorted animation-frame intervals was 16.7 ms. Save via keyboard to visible confirmation took 712 ms with network throttling retained and CPU slowdown removed. The browser returned a coarse identical 10,000,000-byte heap value, insufficient to infer a memory delta. The test verified zero residence art requests on Game City before entry. No comparative gameplay latency or physical-device measurement is claimed.

tests/browser/room.spec.ts uses local fixtures for earned content, an evolved pet, a grant and an authenticated virtual purchase. It checks session persistence in two browser contexts, real play feedback, Arabic and English at 320, 390, 430, 768, 1024 and 1440 px, reduced motion, touch, keyboard, admin preview via mobile More and refund removal on reload. The restore and remove screenshots depict draft previews. The API tests additionally verify delegated PIN switching, no write on first visit, role and account checks, competing revisions, slot rejection, unchanged ledger and refund collision. An open view must refresh or regain visibility to pick up remote changes. No push channel was added.

## Verification record

- Prisma generation and schema validation, API production build, web production build, type-check (8 tasks) and lint (4 tasks, no errors or warnings) passed. 166 original Stitch HTML references remain unchanged.
- Initial API runs hit the 30-second setup timeout under load. The complete run with an in-memory database preloaded before the unchanged test hooks passed 126/126 in 684.7 seconds with zero skips. Reproduction from the repository root uses NODE_ENV=test node --no-wasm-tier-up --env-file=.env.preview --import tsx --import ./scripts/dev-db.mjs --test tests/api.test.ts.
- The first room fixture omitted the existing appearance account header. The corrected fixture passed independently and in the full browser run. Full browser invocation with local LiveKit and software Chromium passed 155/157 including the store, private room, pets, wardrobe, independent and assigned engines. Content library missed the five-second map marker check and LiveKit missed the teacher monitoring panel. Content library passed unchanged on its isolated rerun. LiveKit then reached the session end but missed the student completion heading. A second isolated real LiveKit rerun passed in 4.4 minutes. Combined 157/157, with timing variability still requiring attention. No test timeouts were changed.
- Review archive contains 21 UI captures, one room interaction recording, source master, provenance and this report. Refund is demonstrated by the resulting refreshed arrangement after an authenticated local admin API refund. No hosted data, catalogs, migrations or deployment were involved.

See [E7.5.6 integration and remaining acceptance](PHASE_E7_5_6_FINAL_INTEGRATION.md) for subsequent coverage and the cumulative migration inventory.
