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
