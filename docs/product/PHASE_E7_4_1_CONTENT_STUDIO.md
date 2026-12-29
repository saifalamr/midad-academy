# E7.4.1 • Game Content Studio

Baseline `f3dd51da576650b0038de0da05bf00bad565fb38` on `feat/phase11-shared-experience`. No deployment, hosted migration, production content or provider configuration change.

## Author workflow

Open the existing administration game builder at `/admin?screen=game-builder`. Expand the studio to inspect worlds, regions, game types, stages and versions. Filter the revision list by name/tag, category, kind, course, level, engine or state. Inventory totals and version summaries refer to the catalog. The filtered library returns 30 revisions per page. Expand a revision to see its data, blocking issue, usages and decisions. Legacy recordings show existing verification. Bundled filenames are an inventory, without inferred rights.

1. Create a text draft or save an activity from the question editor. Categorize by instructional purpose, including letters, words, vocabulary, dialogue, passage, clue or comprehension. Use tags and curriculum metadata. A lesson must belong to the chosen course. Age hints must form an ordered range. Metadata creates no entitlement, scoring rule or academic prerequisite.
2. For illustrations or recordings, enter rights, use, language and accessibility details and upload the file. Review the authenticated preview. Record approval evidence only after human inspection. Copy the stable asset reference into a supported image or audio field. Replacements get a fresh key and revision. Never copy an expiring download URL into content.
3. Submit for review. The administrator records feedback and approves or requests changes. A correction creates another draft. Publish approved dependencies before consuming them. To reuse, open the library within the version editor. Link verbatim text after copying, add an unchanged activity or load a compatible configuration. Unlink intentionally before adapting a copy. The API compares linked content to its source when saving. Published games retain the exact data even when the library changes.
4. Use the existing game-specific controls and previews. Save a new version, review that snapshot and publish it through the existing game action. A library configuration alone creates no playable game. Attach published versions to regions and stages with the path editor. Inspect prerequisites, order and required objectives and validate before applying a path. Publishing a PATH library record makes the template available for this separate step.
5. Archive unused revisions. Linked sources are retained even for historical consumers. Published games require the existing unpublish action with its path safeguards. Existing published data has no invented review event. Re-save a pre-studio unpublished draft as a fresh version for review.

## Readiness and previews

The existing game parser, presentation and interaction validators remain authoritative. Structural errors block invalid saves. The inventory checks validated revisions for current blocking conditions separately from review status. Examples include missing pronunciation, mismatched or archived media, missing rights evidence and unpublished sources. Fix the first reported issue and recheck. Optional artwork is a production review concern. Successful validation cannot certify pedagogy, license terms, provider availability or pronunciation.

| Type | Author and check | Preview focus |
|---|---|---|
| Letter recognition | Prompt, choices, correct ID, optional illustration | Choice and feedback |
| Listening | Prompt recording, reviewed choices and key | Playback and response |
| Matching | Authored pairs and optional illustrations | Pair selection |
| Sentence | Tokens and explicitly accepted orders | Arabic ordering |
| Vowels and Madd | Vocalized choices and key | Diacritics and exact response |
| Memory | Distinct pair definitions | Card reveal and match |
| Maze | Grid, gates, objectives and checkpoint items | Reachability and movement |
| Racing | Track sections, obstacles and required stops | Checkpoint and finish |
| Stories | Chapters, scenes, dialogue, objects, choices and endings | Branches and required educational objectives |
| Treasure hunt | Locations, clues, object bounds, transitions and unlocks | Discovery and final conditions |

Difficulty and stage objectives use the existing game and path definitions. No additional normalization of authored Arabic or automatic translation. Classic editor simulation uses the admin preview and try routes. Spatial and narrative editors keep their existing simulators. Previews use transient state with no student attempt, time lease, XP, inventory, grade or assignment write. They exercise activities within a configuration. End-to-end progression across stages still requires isolated learner QA. Existing classroom restrictions for spatial and narrative games remain.

## Exchange and persistence

Under `/api/game-city/studio` administrators can list revisions, obtain `/version/:id` and `/path/:id` exports and use `POST /exchange`. The editor accepts JSON. Preview with `save=false`, then explicitly save a draft. The server rechecks both requests. Use the optional previous revision UUID for edits, omit for independent copies. Example of the request shape with illustrative field markers only

```json
{"save":false,"document":{"schema":1,"kind":"TEXT","title":"…","category":"…","metadata":{"level":"…","objective":"…"},"payload":{"text":"…"}}}
```

The request limit is 524288 bytes. Optional metadata includes tags, courseId, lessonId, skill, difficulty, competency, ageMin, ageMax, prerequisites and fixture. TEXT is one authored passage. ACTIVITY is a valid single non-board activity. CONFIG uses a complete engine definition. PATH contains worldId and path with up to 100 regions and 200 stages per import. Use exported identifiers from this installation and validate references. ASSET_METADATA is a provenance sidecar. It cannot publish a binary. Exchange excludes student data and staff decisions. Files, runtime state, credentials, roles and review decisions cannot be imported as executable configuration. Metadata changes and duplicate copies do not confer approvals.

Migration `20270103100000_game_studio` adds GameStudioRevision, GameStudioUse and GameStudioDecision with relational references, indexes, uniqueness and restricted database access. Revision families track immutable snapshots. Review uses expected state on write and records actor, timestamp and feedback. DRAFT → REVIEW → APPROVED → PUBLISHED or REVIEW → CHANGES followed by a new draft. Reviews use existing admin authorization and staff MFA. The same authorized account can perform both steps. No new reviewer role or separation-of-duties policy was assumed. Publication of a new game version couples the decision with publication in a transaction. Existing attempt version references, assigned content and historical results are untouched.

## Storage and operational boundaries

Studio assets use `POST /assets` and admin preview `GET /assets/:id`. Reuse CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. Keep keys on the server. Random authenticated keys disallow overwrite. The studio accepts up to 5 MiB per upload. Single-frame JPEG, PNG and WebP are decoded, bounded to 12 MP and 4096 per axis and rewritten as WebP. Canonical PCM16 WAV accepts mono or stereo at 8–48 kHz. Convert other production masters offline. Keep audio prompts, narration and effects in separate categories. Unknown rights and fixtures cannot pass review. License evidence and accessible descriptions or transcripts require human verification.

Authorized game projections resolve stable /stitch/studio/ references to signed ten-minute media URLs. Refresh the authorized projection if a link expires. Public map decorations and avatars should keep approved public assets. Private resolution is scoped to supported game fields and previews. Legacy recordings retain their separate verification process. Legacy upload checks signatures and provider audio metadata. HTTPS references require registration and verification. The API does no remote URL fetching. Verify third-party availability, actual redirect destination, rights and privacy manually before use. There is no continuous remote link monitor. Check provider authenticated download settings, allowed origins, audio seeking, retention and backups in a separately authorized environment. A provider upload followed by a failed database write can require private orphan reconciliation. Never automatically purge historical media.

## Production handoff

See [proposed art bible](MIDAD_GAME_ART_BIBLE.md), [reuse inventory and asset briefs](MIDAD_GAME_ASSET_MANIFEST.md) and [first content plan](PHASE_E7_4_2_CONTENT_PRODUCTION_PLAN.md). Owner approval is pending for the palette proofs, characters, expressions, environments and commissioning scope. Confirm curriculum, acceptable variants, voice talent, language competency targets, licensing and qualified reviewers before production. No new runtime sound effects, character identities, grading rules or student rewards were introduced.

## Local verification

Application revision `08f1967`. No design reference changes relative to baseline.

| Check | Result |
|---|---|
| Full API regression | 118/118 passed, zero skipped, isolated loopback database on alternate port. Repeated after legacy audio hardening |
| Additional checks | 14/14 passed. Populated migration test also passed independently, preserving previous financial data and checking no fabricated studio history |
| Production browser suite with local LiveKit | First run interrupted by environment restart after 38 passes. Fresh complete run exited 0 in 34 isolated groups, 140/140 executions, 139 distinct tests. The runner matches game-homework.spec.ts twice. No combined rerun totals |
| Engine and authoring coverage within browser suite | 11/11 in engines.spec.ts covering ten games and spatial/scene authoring. studio.spec.ts passed separately and in the final group. Real classroom media, synchronized ink, permissions and late-join material passed |
| Quality and builds | ESLint 4/4 tasks, zero warnings or errors. TypeScript 8/8. Prisma generation and validation passed. Web and API production builds passed |

API tests use controlled Cloudinary responses and malformed input checks. No hosted provider acceptance, real voice certification or production media verification is implied. Studio browser coverage includes Arabic and English at 320, 390, 768 and 1440 px, import validation, interactive draft response, review and publication. Ten screenshots were saved outside Git including the asset form and approval screen. These are representative checks, not exhaustive visual or accessibility certification. No hosted records, settings or storage were changed.
