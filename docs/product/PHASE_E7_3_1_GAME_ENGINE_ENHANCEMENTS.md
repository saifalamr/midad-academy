# E7.3.1 • Existing educational game engines

Baseline `a8aa7195805c8d862149608cd0f02c45d42739ab`. This phase follows the Game City audit (F06, F09 and F15), the Phase C assignment flow and the E5 and E7.2 protections. The original Stitch references for game introduction, gameplay, completion and pause remain intact. All fixtures are local.

## What changed

| Existing template | Interaction and verification |
| --- | --- |
| Letter recognition | Large RTL prompt and choices, optional illustration, text-aware instructions, no missing pronunciation action. Authored correct feedback takes precedence over generic feedback. A lost response can be recovered from the saved answer. |
| Listening and sound | Normal and slow replay use one audio controller. Volume, loading, playback, completion, muted and failed states are visible. The UI requires the current prompt to finish before confirmation. A failed first load leaves confirmation disabled. |
| Word matching | Drag a word to an image or select each by tap or keyboard and confirm. Drag data selects an available opaque token only. The server still resolves both tokens. Selection is exposed to assistive technology. |
| Sentence construction | Select or drag tiles into a right-to-left answer area. Drop before a tile or at the end, move earlier or later with buttons, remove by selecting a placed word, or reset. Checking requires the complete sequence. Arabic order is independent of UI direction. |
| Vowels and Madd | Arabic labels retain authored diacritics, increased line space and visual feedback. Replay uses the shared audio controls. Answer checks use exact authored option identities and never remove marks. |
| Memory | The board uses stable card positions with localized accessible numbers and a short reveal transition. It distinguishes revealed cards, settled matches and the latest miss. Reload restores the server's open cards. Two open cards can be checked after interruption. Already matched cards cannot be reopened through the flip route. |

The existing six board components in `apps/web/src/components/game-city/GamePlayStitch.tsx` share initialization, progress, verified submission, feedback and completion. `useGameAudio.ts` owns playback and ignores stale events from replaced audio. Volume applies to instructional audio in this component. The existing pause preference remains effective. There is no new decorative audio layer. Reduced-motion styles disable game animation. The shared top bar wraps at small widths.

## Memory accuracy and historical compatibility

The old result endpoint divided correct matches by the number of pairs needed to finish. That number describes completion. Misses already have independent persisted answer rows. The result now counts only evaluated pairs from EducationalGameAnswer. A reveal or switching the first card is not an evaluated pair. Correct divided by all evaluated pairs gives rounded percentage accuracy. Two correct pairs and one miss give 67% while completion is 2/2. The result exposes total, correct, incorrect, completedPairs, requiredPairs and status for memory games.

No historical record is modified. The display uses existing evidence, including when an older result is reopened. No misses are inferred if evidence is absent. Points, maxima, accepted grades, comparisons and reward eligibility are unchanged. No new academic scoring version or migration is needed. The prior client completion predicate also treated an empty set of visible word cards as finished. Completion now requires actual saved matches for every pair.

## Recovery, versioning and integrity

- The existing start endpoint accepts opt-in independent recovery. A student row lock serializes eligible starts, including retries after a lost response. It looks up the latest eligible free attempt of this game and never substitutes a homework or stage attempt. Restart from pause identifies the paused attempt being replaced. Existing callers without recovery retain their start semantics.
- A successful launch records the attempt reference in the play URL for independent and staged play. The server verifies ownership, access and active version before presenting content. A refresh reads that attempt and verifies the game and stage. Failed reads are not automatically converted into new starts. The resume action restores paused state through the existing endpoint.
- Offline and return-of-connection states offer an explicit reload. Verified answers drive restoration. An unsubmitted selection can require re-entry. No offline score or completion is accepted. The completion endpoint still derives scores and settles once. The E7.2 bounded activity intervals and homework exemption remain unchanged.
- E7.2 already pinned assignment versions. The lookup now selects the earliest assigned attempt deterministically before falling back to the assignment reference. The regression publishes a different maximum between assessed attempts and exercises authorization, revocation, highest-result selection and publication. A withdrawn version or incompatible historical record is never silently converted to a new scale. Such cases require academic review.
- The E7.2 path selects a version and enforces prerequisites and entitlement. Stage completion, reward source keys and quotas are unchanged. Classroom orchestration, staff MFA, guardian consent, teacher monitoring and parent observation remain separate. No LiveKit, whiteboard, financial or notification logic changed.

## Authoring and media

The existing administrator question editor and advanced data input still write versioned content. The sentence editor now accepts optional approved alternative orders, one complete comma-separated sequence of IDs per line. Each must be a permutation of the authored tokens. An omitted list keeps the original single answer. No inferred grammar, timer, weights or penalties were added. Existing schemas continue to constrain item counts, option and pair counts, sentence length, referenced IDs and required audio. Stage difficulty and objective metadata remain configurable in the path editor.

No bundled pronunciation or sound-effect library was found in the web public tree. Reviewed recordings and any licensed optional effects remain E7.4 content needs. The browser can observe playback events, not prove a learner heard a sound. The server validates the submitted answer, not listening comprehension or microphone input. Tests exercise real load failure and controlled playback events. They cannot assess pronunciation quality, provider readiness or physical speakers.

## Integration points for future work

The following are design notes only. Each future type would need an approved content schema and admin validation, a safe public presentation without answer keys, a replay-safe server validator, persisted attempt state and a keyboard/touch board. Reuse the current assignment version, stage gate, completion transaction and reward source. A new objective requires an approved assessment scale before comparing it with an existing score. Classroom support would need separate synchronization and teacher-control tests.

| Concept | Versioned content and authoring checks | Server state and validation |
| --- | --- | --- |
| Language Maze | Traversable layout, language prompts and reachable destinations | Persist position and answered objectives. Validate adjacent movement and destination conditions. |
| Word Racing | Authored sequence, prompts and allowed actions | Persist ordered checkpoints. Check checkpoint identity and answer order. Do not infer speed-based grades. |
| Interactive Stories | Authored scenes, choices and reachable endings | Persist current scene and decisions. Accept transitions from the current scene only. |
| Educational Treasure Hunt | Authored locations, clue dependencies and objectives | Record visited clues and solved objectives. Validate prerequisites and issue one completion. |

No new engine, progression economy, curriculum or artwork is included.

## Verification evidence

The implementation through `d5823c9` was tested against local fixtures only.

- **API** — 111/111 in one run using loopback PGlite on a separate port (55433). The harness copied the test sources and linked the application workspaces. The new matrix exercises all six staged engines, including forged input, wrong responses, concurrent starts, pause/resume, repeated completion, reward uniqueness, expired access and retained historical results. Tests also cover explicit sentence alternatives, memory accuracy with misses, score preservation and revision-compatible assessed retakes.
- **Browser** — 134/134 executions in one clean run of the repository runner with 34 isolated previews. There were 133 distinct cases because the homework filename filter also runs game homework in its own group. The real local LiveKit test passed, including synchronized ink, permissions and late joining. No combined rerun count is used.
- **Engine journeys** — six of six. Each creates an isolated learner, a local published version and an E7.2 stage. Tests exercise introduction, refresh, pause/resume, offline/online recovery, verified completion and milestones. They check both UI languages and horizontal fit at 320, 390, 768 and 1440 CSS pixels. Additional probes include a lost committed letter answer, missing audio, touch and keyboard matching, dragging, RTL tile movement, rendered diacritics and refresh during a memory pair. Successful listening playback uses controlled browser events. Test media references are confined to fixtures.
- **Supporting checks** — 14/14 including the existing populated migration regression. Prisma generation and validation, strict ESLint (zero errors or warnings), workspace TypeScript and API and web production builds passed. No database schema or migration change was needed.
- **Investigation** — early focused runs reused one learner across multiple language changes and encountered request limits. The matrix now separates learners and preserves application limits. Other setup issues included a missing required vowel audio reference, an invalid short test course description, overlapping local database ports and input sent before a memory reveal was acknowledged. The final tests wait for server-backed state. No tests were skipped or removed. The listening failure probe is separated from simulated playback so a late network error cannot overwrite the simulated result.

Review images are outside Git. They cover representative mobile and tablet gameplay, introductory instructions, offline states, pauses, feedback, results and the missing recording state. They do not certify every configuration, physical device, assistive technology, dark-mode combination or hosted media provider. No hosted database or educational publication was involved.
