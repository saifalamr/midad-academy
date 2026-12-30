# E7.4.3 • Arabic foundation review collection

## Inventory before authoring

Scope is the source tree at 5082f75d865b2bac7a5a100c5493db97e5a31735. No authorized read-only TEST content export or database connection identified. Hosted counts, overlap, decisions, defects and asset availability remain unknown. Require a staff comparison against current Studio revisions, course plans and recordings before saving candidates. Never export attempts or student identities.

|Source|Evidence and classification|Reuse decision|
|---|---|---|
|packages/database/prisma/seed.ts and migration inserts|No authored curriculum program, node, unit, course lesson, objective bank, placement bank, game, world, region, version, stage, path, assignment or review decision identified|Keep existing settings and reward definitions separate|
|scripts/seed-preview.ts:37–85|One demo preview-arabic, Arabic Foundations, beginner 8–10, one preview-exercise First Arabic words, one First words quiz with greeting MCQ and open writing question|No real curriculum link or assessment reuse|
|schema.prisma, routes/placement.ts and lib/studio.ts|CurriculumProgram and CurriculumNode structure, CourseSkill, Lesson, PlacementQuestion, GameStudioRevision and GameStudioDecision are stored records. Placement is optional and teacher assessment governs progression|Do not infer a grade, course ID, unit or mandatory path from examples|
|tests/engine-content.ts, tests/api.test.ts and tests/browser|Synthetic letter and sound contrasts, sun/book matching and memory, demonstrative sentence, vowel choices, three board variants per spatial engine and three scene variants per narrative engine. Homework and retake exercises are fixtures. Repeated items and test-only WAV references overlap across journeys|Reuse validators and journey coverage only|
|Tracked JSON, Studio exchange, Stitch curriculum and placement designs, E7.1 G-Content and E7.4.2 plan|Design examples, technical manifests and proposed briefs. No verified importable academic catalog located|No approved published, approved unpublished, corrective, pending review or draft game records established from these sources|
|scripts/game-art/runtime.json and public/game-art/v1|170 verified files, 5,481,194 bytes, six cues, zero instructional recordings identified. B object library and bundled Stitch art available|Use bundled named depictions after semantic inspection. Never use cues for speech. Artwork direction approved, academic suitability and rights still open|

## Gap matrix and proposal before production

Every row has unknown course ID/name, level, unit and lesson. The only named reference above is a demo. These are candidate skills for academic alignment, not confirmed omissions from the academy. No approved activity, mapping or media association demonstrated in any row. Difficulty progresses by changing linguistic demand, subject to review. Priority A is foundation, B is transfer.

|Engine|Objective and missing practice|Reusable media or gap|Review focus|
|---|---|---|---|
|Letters A|dots then initial graphemes|live text|shape and confusability|
|Listening A|spoken noun then phrase|record all targets|clarity and register|
|Matching A|name visible referents|bundled illustrations|single referent|
|Sentence B|order nominal then extended utterances|same images|acceptable orders|
|Madd A|short vowel then length contrast|record all contrasts|quantity and articulation|
|Memory B|recall vocabulary then associations|same images|pair uniqueness|
|Maze B|transfer orthography to gates|modular tiles|routes and clue fairness|
|Race B|read and classify words|modular roads|untimed contrasts|
|Story B|infer details from passages|existing scene art, optional narration|both endings|
|Hunt B|follow clues in sequence|existing scene objects|discovery dependencies|

Plan two configurations per engine, one candidate stage each, ten skill families, roughly 40 activities including pair sets, six or more shared nouns and illustrations, twelve required speech takes and four story chapters. Allow one Arabic specialist session per family plus audio, rights and second-pass correction review. First reconcile program/lesson scope and age bands with the academic lead, then foundational practice, then applied routes. Expand only after checking coverage by lesson.

## Delivered proposal and outstanding decisions

The preview lesson at apps/web/src/app/lesson-sample/page.tsx presents مرحباً and شكراً. The first also appears in the quiz, so count it once. No subject-matter approvals were imported, inferred or changed. This is a foundation slice, not a complete course. No defensible count of all academy gaps or duplicates avoided is possible until authorized staff reconcile TEST exports.

The 20 proposed configurations each describe one stage. They are grouped into ten two-part practice sequences. There are 48 activities, comprising 38 choice checkpoints (including 12 audio-dependent prompts), six word orders and four pair sets with 14 pair placements. Six pictured vocabulary referents recur intentionally for transfer. There are 18 distinct proposed objective descriptions and no confirmed official objective links. The application never loads the package at student startup.

|Draft IDs under ar-|Introductory then applied practice|Area candidate|Technical status|
|---|---|---|---|
|dots1, dots2|4 dot distinctions then 4 boundary-letter items|Forest|Schema valid|
|hear1, hear2|3 nouns then 3 spoken phrases|Harbor|6 recordings missing|
|name1, name2|3 familiar objects then 3 animals|Garden|Schema valid|
|order1, order2|3 demonstratives then 3 longer descriptions|City|Schema valid|
|sound1, sound2|3 isolated short syllables then 3 long vowel contrasts|Harbor|6 recordings missing|
|recall1, recall2|3 then 5 word-picture pairs|Garden|Schema valid|
|trail1, trail2|2 then 3 gates with collection and branching paths|Forest|Schema valid|
|road1, road2|2 then 3 stops with changing lanes and contextual verbs|Arena|Schema valid|
|tale1, tale2|Reading appointment and sketchbook, each with 2 chapters, 2 checks and 2 endings|Library|Schema valid, 6 optional narration passages|
|seek1, seek2|Garden bag and animal tracks, each with 2 locations and 2 clues|Garden|Schema valid|

The native and non-native tracks require separate academic decisions. Staff should provide program, level, unit, applicable lesson and skill IDs, the introduction order of letters and vocabulary, learner reading load, permitted pausal pronunciation, shadda and final-vowel conventions, and any valid alternate orders. Sentence prompts constrain the opening word. No alternate sequence is represented as approved. Check the rabbit illustration for toy ambiguity, the pictured apple color and the consistency of generic scene backgrounds with narrative locations. Prefer replacement only after semantic review. Classroom access remains limited to existing modes. No generated art, new rewards, thresholds, grading conversions, migrations or data backfills.

## Reproduce privately

Use an initialized local workspace with Prisma generated and local preview environment. From repository root run

```sh
node scripts/game-art/runtime.mjs
node --env-file=.env.preview --import tsx scripts/game-content/verify.cjs
node --env-file=.env.preview --import tsx scripts/game-content/package.cjs /tmp/midad-review
node --env-file=.env.preview --import tsx scripts/game-content/compare.cjs /tmp/midad-review/studio/ar-trail1.json
```

Omit the output argument for a dry run. Output requires an empty directory. The final command demonstrates a deliberate overlap and returns 2. Replace its input with up to 100 authorized individual Studio CONFIG or ACTIVITY exports at a time. Exit 0 means no key, exact objective or structural item match, 2 means reconcile, other errors stop the check. Comparison retains diacritics and ignores option order. It cannot detect every paraphrase or compare against unseen hosted records. Check media hashes and inspect related questions and answers manually. No network ingestion, secrets, student exports or bulk write script.

Keep overview.html, review.csv, coverage.csv, recordings.csv, JSON and candidate routes staff-only. They include answer keys. Search ignores vowel marks for discovery only. Validation and displayed answers preserve them. sources.json describes the existing inventory, runtime-inventory.json lists the presentation files, illustrations.json tracks the selected files by hash and usage, and vocabulary.json links recurring referents. Stage keys and areas in index.json are proposals. No production world ID has been assumed. Suggested prior practice does not create an unlock rule.

## Studio handoff

1. Review the coverage sheet against current staff exports before saving. For suitable existing material keep its ID and reuse the approved snapshot. Resolve any conflict before creating a new family. The six illustrations already ship in the app, so no bundled duplicate or new storage upload is required.
2. At /admin?screen=game-builder use Content Studio with existing administrator MFA. Paste one schema 1 document from studio/ and validate before saving. POST /api/game-city/studio/exchange with save false is the server dry run. Save true creates a DRAFT. metadata.importKey identifies the family. Exact repeats return the latest revision. Conflicting contents return 409. Use the existing edit action with previous set to the latest revision ID to author a correction, retaining the key. The existing unique family/revision constraint protects concurrent writes. Reload after a conflict.
3. For this batch keep the e743- key. Complete metadata.courseId, level, curriculumNodeId, objective and rightsEvidence in a revision before approval. Link lessonId when available. The API checks course and node membership and any lesson association. These checks cannot certify rights or linguistic quality. The authorized reviewer must inspect the source evidence. Enter approval, requested correction, rejection, pronunciation, image, difficulty or alignment issues on the review sheets. Record actual decisions and feedback in Studio. Use changes requested for corrections or unresolved review and archive rejected drafts. Sheets never authorize publication.
4. Files in blocked/ are intentionally incomplete review scripts. Never substitute cues or test recordings. Studio accepts canonical RIFF WAV PCM16, mono or stereo, 8–48 kHz, no extra chunks, up to 5 MiB. Obtain recording permission and linguistic sign-off. After staff upload, provide a second argument after the empty output path with a private JSON mapping from required recording IDs to /stitch/studio/UUID references. This checks syntax only. Studio validates actual media type and availability, and requires published dependencies. Insert optional narration only after separate review. No voice saved, cloned or generated here.
5. Preview technically complete drafts under administrator access. A released CONFIG is a reusable snapshot. It does not create or publish a student game. Bind the reviewed source through existing game authoring, create a new version and review that version. Only after separate authorization link actual version IDs in the path editor. Revalidate world, entitlement, learning paths, objectives, assignments and historical compatibility before any release. One point per item is a draft engine input, not an approved grade conversion.
6. Region mapSlot is optional, 1–100 in the two-column visual grid, from left independent of language. Explicit slots are unique per definition. Unpositioned regions use free cells, and wholly legacy definitions keep their alternating layout. Keys, progression and ordering remain independent. Geography is relative to the trail grid, not exact pixel coordinates on a geographic map.

## Verification evidence

- npm run type-check passed 8 tasks. npm run lint passed 4 tasks with no reported errors or warnings after correcting one unused binding. Prisma 5.22 generate and validate succeeded. The API and web production builds completed. No migration or hosted operation.
- Complete API suite passed 118/118 in one run after the curriculum gate, no skips. This used the same test and engine fixtures with isolated PGlite on loopback port 56433. Coverage includes import repetition and conflict, blocked approval and publication, historical results, assignments, retakes, access controls and protected media.
- Five content checks passed. These cover reproducibility, expected rejection of missing sound, invalid images, mappings, boards and endings, preserved diacritics, duplicate detection, region slot validation, server transitions with opaque tokens, incorrect retries, stale revisions, automatic race advance, every board exit and each story ending.
- Additional Playwright case content-library.spec.ts passed independently in 2.3 minutes. A second local preview used alternate loopback ports 3300/4400/55433, with only loopback addresses adjusted in the temporary build and runner. It exercised all 20 Studio dry runs (16 valid, 4 expected failures), saved 16 drafts, checked student denial and used test-only versions for actual gameplay. Eight first stages launched through the world page, including the configured grid column. Eight second stages launched from individually assigned homework. All 16 ran at 390px with Arabic, pause, resume, English, reload and full-score completion. Version and assignment or stage identity were checked. No review status was transferred. Earlier attempts exposed a local proxy port mismatch, a rate limit when reusing one account, a missing temporary inventory file and a test driver trying to answer an already solved checkpoint on a return path. Corrected the runner, isolated learners and asserted the solved stop stays closed. No limit or existing assertion was relaxed.
- The broader journeys use synthetic fixtures. They cover the two audio engines at the mechanics level including simulated playback. No new pronunciation item was completed. Existing regression evidence for roster work, retakes, parental access, reward accounting and grade protection does not certify each new configuration in every mode. No physical-device or hosted performance tests.
- The offline overview loaded with 20 sections, searchable Arabic and English and decoded pictures at 320, 390, 768 and 1440 in local Chromium. The search view is for staff only. The review ZIP includes configuration and answer material. The separate gameplay ZIP uses new/ for draft screenshots, review/ for baseline fixture screenshots and recordings/ for ten silent fixture excerpts. All review materials stay outside git.

### Local performance

One warm reload per new stage from reload to visible gameplay at 390px gave a median 473 ms and 2,631 bytes of reported Resource Timing transfers (excludes document, cached entries may report zero). Desktop fixture medians from E7.4.2C to this run were 316.5 to 244.2 ms game readiness, 225.0 to 225.0 KiB transfer, 75.8 to 75.8 KiB art and 8.8 to 8.8 MiB JS heap. Median frame p95 increased from 18.3 to 21.4 ms. Shared-machine load and single samples limit inference. Recheck frame timing on representative devices. No new runtime texture, audio bundle or catalog preload was added.

### Browser suite and independent repeat

The original expanded suite completed uninterrupted with local LiveKit. All 150 executions passed across 34 isolated groups with 149 distinct cases. The homework spec runs twice. Ten independent and ten assigned engine journeys passed, including 320, 390, 430, 768, 1024 and 1440px browser checks. Real local classroom media, late entry, ink and permissions passed. The 140 historical executions are included in this baseline.

After the existing suite, npm run test:e2e -- content-library.spec.ts also passed on standard ports without a modified preview runner. Its 16 journeys count as one additional case. This gives 151 passing executions across separate runs, 150 distinct cases. A single uninterrupted 151-execution run was not performed. Warm reload medians on this repeat were 182.5 ms and 2668 resource bytes. The difference from the concurrent preview illustrates the sensitivity to load. Both sets are included in performance.md. The additional case now has a dedicated batch in scripts/browser-suite.mjs.
