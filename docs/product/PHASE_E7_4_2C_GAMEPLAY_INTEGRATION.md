# E7.4.2C • authenticated Game City presentation

Base `fd530803ed306b9cf16f3735deb4ada915c4e064`. Repository and isolated local verification only. This is a review build. No database migration, hosted operation, new academic content, reward or permission change.

## Runtime

The student routes under `/student/games` reuse their existing catalogue, introduction, play, pause and result components. `AdventureArt.tsx` adds the Atlas, Vista and Actor components. Next serves 164 WebP files and six optional WAV cues from a versioned public path with a one-day cache. The pack is 5,481,194 bytes on disk. It is not an initial download. Browser requests follow the current map, activity, animation frame and visible images. There is no offline copy of private data or protected Studio media. The app needs no ZIP, generator or environment-specific file at build time.

Atlas links use server-returned world IDs. The map pans horizontally and supports zoom, with the existing catalogue as an alternative. Eight composition slots per page use catalogue order. They do not establish a permanent geographic assignment or define new regions. The path view uses published region and stage data, focusable targets, continuation, reasons, milestones and existing launch links. A lock can lead to information, never a client authorization. Region layouts remain schematic.

| Engine | Presentation connected to the existing interaction |
| --- | --- |
| Letter recognition | Courtyard, letter choices, guide and answer feedback |
| Listening and sound | Mountains, playback state and effect isolation |
| Word matching | Garden, selection and drag feedback alongside tap and keyboard controls |
| Sentence building | Library, read sequence and word tiles with DOM text |
| Vowels and Madd | Desert, answer states, existing pronunciation and diacritics |
| Memory | Forest, card backs, reveal motion and existing verified accuracy |
| Language Maze | Grid-derived terrain, junctions, gates, collectibles, directional actor |
| Word Racing | Road, barriers, start, finish and cart on the authored grid |
| Interactive Stories | Authored illustrations or courtyard fallback, object states, branches and journal |
| Treasure Hunt | Authored illustrations or library fallback, search markers, journal and chest |

Authored prompts and answer media take precedence. The classic games keep their original educational panels. The actor and guide primarily occupy a shared strip so they cannot cover answers. The two scene types use the original normalized object bounds and existing accessible lists. The four newer engines retain their classroom launch restrictions.

## Motion, audio and integrity

The renderer consumes responses. It never posts an answer, grants a reward or advances an assignment. Board movement plays after acknowledgment and follows each cell of the approved route. A new route cancels the previous effect. The final transform always comes from the attempt. Restoring a page does not depend on animation completion. Existing scoring, homework version pins, retakes, consent, entitlements and game-time accounting stay on their original paths.

| Subject | Sequence | Limits |
| --- | --- | --- |
| Both children | Idle, breathing, blink, greeting, turn, horizontal walk, up/down steps, running, reading, reaching and lifting, thinking, seated pause, answer reactions, celebration and victory | Some short gestures combine key poses. Jump is a celebration pose. No independent jump control. North/south steps repeat a lead foot. Horizontal reversal can mirror details. Multi-cell paths use the last direction for the sprite. |
| Hoopoe | Look and blink, hop, flight and landing, thinking and pointing, encouragement, cheer and rest | Shared clips for related events. No distinct discovery cycle or separate achievement-page integration. |
| Equipment | Front-facing badge using normalized per-pose anchors and a matching server-selected inventory reference | No existing full outfit rig. No assumptions about hairstyles, hats, shoes, scarves or backpacks on uncovered frames. No grants or changes to item selection. |

Reduced motion selects still frames. Effects are initially off. Character and volume choices are keyed to the authenticated account in browser storage. The existing mute setting also gates cues. A new instructional clip stops effects. An active teaching clip takes priority. Audio playback denial does not block a response. Navigation disposes timers and sound. No pronunciation, speech, music or new cue generation.

## Sources and review

B supplies the approved references, interface sheet and six original cues. OpenAI ImageGen used the approved boy and girl sheets for additional transparent action and directional studies. Source prompts, source hashes for the additional sheets, per-file crops, rights status and playback sequences are in the runtime manifest. The external package preserves full source PNGs. Reprocessing uses an external directory with masters and runtime subdirectories, the two action PNGs, steps and interface PNGs and matching JSON records. Run the packer with that directory and `--actions`, then the runtime script with the original B Production and the new external directory. Normal validation takes no arguments.

Commercial rights and educational approval remain separate. Existing authenticated media stays protected. No production vocabulary, pronunciation, lesson, story, world or answer set was published. Human review is still needed for curriculum fit, object identity, movement continuity, rights and actual target hardware. The images and timings below concern local synthetic accounts only.

## Verification and performance

The baseline ten journeys and author preview passed before the change. The intermediate integrated build passed all 140 original browser executions (139 distinct cases) in one 34-group run, including a local LiveKit server with synthetic media. The isolated API run passed 118 of 118 in one run. No database model or server code changed. Prisma client generation and validation, API and web production builds, workspace TypeScript, lint and runtime asset validation passed. No physical devices or hosted services were tested.

During expansion, timing probes stalled on deferred images in collapsed controls. The first two instrumentation runs were interrupted. The probe now excludes closed details and fails on a visible decode timeout. Both story journeys then exposed a changed accessible choice name. Restoring the original star in the button fixed both without changing the assertion. The corrected build passed the expanded 21-case engine group in one run (ten independent stages, ten individual teacher assignments, one authoring workflow). The added checks exercise navigation, real media events for optional retry audio, a missing idle frame, account-specific appearance settings, an isolated selected badge, gate state and north/south motion. The audio lesson still uses controlled playback events after testing an unavailable file. No approved pronunciation recording is inferred.

The review set contains 420 screenshots of the corrected build, earlier baseline screenshots and ten silent video excerpts from real authenticated local Chromium journeys. It includes Arabic and English layouts at widths 320, 390, 430, 768, 1024 and 1440, plus a landscape check. Some captures show reduced motion. Recording begins after the recovery and width checks. Evidence samples movement and educational outcomes, without exhaustively validating every frame, device, authored layout, wardrobe combination, locked account or assigned retake. See existing API tests for entitlement, replay, subscription and assessment coverage.

### Measurements

The table compares an instrumented baseline with the corrected production build on local preview. Each row is one browser sample. LANGUAGE_MAZE uses a 390px viewport, 3× CPU throttle, 70 ms latency and 625000 bytes/s in each direction. Others use 1440px without throttling. The entrance/world samples use the same two accounts before and after. Ready measures navigation start to the target control and foreground image decode. Resource timing omits cached payloads and may omit late CSS assets, response bodies outside timing visibility and unfinished requests. CDP task duration is cumulative for the document. Heap is a snapshot of JS allocations only. The 500 ms animation-frame window measures the sampled page under reduced motion, not sustained action performance.

The desktop median gameplay sample increased by about 119 ms. The simulated mobile entrance increased by 433 ms and the maze by 633 ms. The first mobile draft transferred 497 KiB of entrance art. Removing eager preloading of the incorrect map variant and adding compact scenery reduced that sample to 274 KiB. These are real local costs. The short frame windows are noisy and do not establish improved smoothness. Use 300 KiB of cold mobile entrance art, 200 KiB of incremental mobile maze art and 1.5 s to local maze readiness as provisional investigation thresholds for this exact setup. Repeat on hardware before release. Separate region transition latency, peak decoded texture memory, continuous motion under load and exact hosted delivery remain unmeasured.

| Engine | View | Ready ms | Transfer KiB | Art KiB | Task ms | JS heap MiB | Frame p95 ms |
|---|---|---|---|---|---|---|---|
| INTERACTIVE_STORY | intro-load | 606.9 → 554.4 | 907.7 → 1117.9 | 0.0 → 205.2 | 545.3 → 293.0 | 4.4 → 4.7 | 17.0 → 37.8 |
| INTERACTIVE_STORY | game | 439.3 → 277.4 | 22.3 → 225.0 | 0.0 → 199.6 | 186.1 → 509.8 | 8.4 → 8.8 | 18.5 → 401.2 |
| TREASURE_HUNT | intro-load | 263.2 → 480.9 | 907.6 → 1090.9 | 0.0 → 178.2 | 181.9 → 307.4 | 4.4 → 4.7 | 17.4 → 19.3 |
| TREASURE_HUNT | game | 306.2 → 315.8 | 22.3 → 245.0 | 0.0 → 219.6 | 671.1 → 323.9 | 8.3 → 8.8 | 536.2 → 78.8 |
| LANGUAGE_MAZE | entrance | 3003.5 → 3436.0 | 1313.4 → 1592.0 | 0.0 → 273.6 | 838.8 → 1188.0 | 4.6 → 4.8 | 19.4 → 35.7 |
| LANGUAGE_MAZE | world | 652.4 → 1076.1 | 9.3 → 97.4 | 0.0 → 84.0 | 481.1 → 542.4 | 6.5 → 6.9 | 22.5 → 23.0 |
| LANGUAGE_MAZE | intro-load | 1100.7 → 826.0 | 6.0 → 83.2 | 0.0 → 74.0 | 344.6 → 410.9 | 8.3 → 8.9 | 18.2 → 19.9 |
| LANGUAGE_MAZE | game | 851.5 → 1484.6 | 22.4 → 199.2 | 0.0 → 173.6 | 748.0 → 906.1 | 12.0 → 13.1 | 300.9 → 20.0 |
| WORD_RACING | intro-load | 279.5 → 522.4 | 907.6 → 1124.6 | 0.0 → 212.0 | 199.7 → 397.9 | 4.4 → 4.7 | 17.1 → 19.8 |
| WORD_RACING | game | 213.5 → 316.5 | 22.4 → 264.1 | 0.0 → 238.5 | 334.1 → 255.3 | 8.3 → 8.8 | 54.6 → 17.5 |
| LETTER_RECOGNITION | entrance | 405.8 → 509.8 | 1319.6 → 1866.0 | 0.0 → 541.4 | 255.2 → 315.0 | 4.6 → 4.7 | 17.3 → 17.0 |
| LETTER_RECOGNITION | world | 187.7 → 243.7 | 11.3 → 286.0 | 0.0 → 270.1 | 126.1 → 183.2 | 6.7 → 6.4 | 17.7 → 21.5 |
| LETTER_RECOGNITION | intro-load | 202.9 → 350.0 | 6.0 → 244.4 | 0.0 → 234.9 | 152.8 → 150.3 | 8.4 → 9.3 | 20.8 → 19.3 |
| LETTER_RECOGNITION | game | 197.5 → 397.5 | 23.1 → 87.9 | 0.0 → 62.3 | 92.9 → 283.5 | 11.8 → 12.2 | 16.9 → 18.6 |
| LISTENING_SOUND | intro-load | 402.4 → 440.6 | 907.7 → 1111.2 | 0.0 → 198.5 | 242.6 → 286.8 | 4.4 → 4.7 | 22.3 → 19.2 |
| LISTENING_SOUND | game | 253.1 → 344.1 | 23.1 → 110.3 | 0.0 → 85.0 | 174.7 → 325.1 | 8.3 → 8.8 | 18.8 → 17.6 |
| WORD_MATCHING | intro-load | 290.0 → 444.2 | 907.6 → 1128.6 | 0.0 → 215.9 | 209.5 → 370.4 | 4.5 → 4.7 | 19.9 → 17.2 |
| WORD_MATCHING | game | 195.0 → 372.2 | 1861.9 → 1905.1 | 0.0 → 40.0 | 149.6 → 365.7 | 8.3 → 8.7 | 16.8 → 204.4 |
| SENTENCE_BUILDING | intro-load | 335.3 → 299.9 | 907.7 → 1117.9 | 0.0 → 205.2 | 243.3 → 223.9 | 4.4 → 4.7 | 16.9 → 17.8 |
| SENTENCE_BUILDING | game | 195.6 → 238.2 | 819.0 → 897.9 | 0.0 → 75.8 | 93.5 → 196.1 | 8.2 → 8.8 | 17.0 → 18.3 |
| VOWEL_MADD | intro-load | 256.2 → 317.7 | 907.6 → 986.6 | 0.0 → 74.0 | 184.9 → 253.0 | 4.4 → 4.7 | 17.0 → 23.0 |
| VOWEL_MADD | game | 183.1 → 288.8 | 22.2 → 82.5 | 0.0 → 57.2 | 106.6 → 162.0 | 8.2 → 8.7 | 18.8 → 17.5 |
| MEMORY_MATCHING | intro-load | 286.5 → 299.9 | 907.7 → 1127.8 | 0.0 → 215.1 | 250.5 → 214.5 | 4.4 → 4.7 | 22.2 → 17.6 |
| MEMORY_MATCHING | game | 197.7 → 350.3 | 22.3 → 87.2 | 0.0 → 61.8 | 89.1 → 197.3 | 8.2 → 8.8 | 17.3 → 17.2 |
| Median desktop | game | 197.7 → 316.5 | 22.4 → 225.0 | 0.0 → 75.8 | 149.6 → 283.5 | 8.3 → 8.8 | 18.5 → 18.3 |
| Median desktop | intro-load | 286.5 → 440.6 | 907.6 → 1117.9 | 0.0 → 205.2 | 209.5 → 286.8 | 4.4 → 4.7 | 17.4 → 19.3 |

### Final run record

Application revision `5ea9e5592079cf7802c0431fe6330ce1e65b75ae` passed 150 browser executions across 149 distinct cases. This is combined evidence. Eight completed groups contributed 37 passes before an environment interruption. The ninth group restarted from its beginning and the remaining 26 groups contributed 113 passes. The same production output and normal isolated preview commands were used. The runner schedules game-homework twice. The local LiveKit media, ink, permissions and late-entry case passed again. No case was dropped. All ten assigned and independent journeys and the author preview passed in one 21-test group before the interruption.

The final checks also passed TypeScript, lint without warnings and both production builds. The API and Prisma code remained unchanged throughout. The 170 assets passed manifest, digest, format, size and sprite checks. No claim of a bit-for-bit reproducible build, independent physical device testing, full costume production or an uninterrupted final 150-run suite is made.
