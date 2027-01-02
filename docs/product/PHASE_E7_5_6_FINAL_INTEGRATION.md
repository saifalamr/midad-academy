# E7.5.6 • Integration and manual TEST handover

Source baseline c8eb2a803cc33906975461c4ccda461c25f9dda9 on feat/phase11-shared-experience. Isolated synthetic users only. The release SHA is in the external handover and Git history. No hosted deployment, catalog, provider, student data or hosted migration was touched.

## Cumulative register and scope

|Area|Integrated and reused|Remaining acceptance|
|---|---|---|
|E7.5.2|Existing profile, free boy/girl and account-specific adventurer retained. The wardrobe and admin asset picker now resolve 11 server-validated slots. The character stack is shared with play and the room.|Visual fit is partial. Torso and leg overlays on existing clothed figures are not bespoke skinned garments. Check hair and hat overlap, side and rear boots, moving sleeves, bag occlusion, hand poses and ground contact on both characters.|
|E7.5.3|Existing selection, grants, stage history, eligibility and reward protection retained. Two independent accessory positions for supported fox artwork. Cub and evolved fox have new walking and rest artwork.|Partial animation coverage. Legacy art is not automatically fitted. No additional species or evolution definitions published. Rabbit and turtle are review-only still candidates. No configured flying pet identified.|
|E7.5.4|Existing atomic purchases, price snapshots, delivery, refunds, card claims and grant authorization reused. Slot changes use the existing ownership and student locking boundary.|Business configuration and any historic undelivered purchases require separate owner review. No automated ledger repair or price changes.|
|E7.5.5|Private room retains desk, shelf, earned badge and owned card. Door and wardrobe navigation now reach the adventurer editor. Appearance and active pet layers flow through shared components. Room background prioritization is scoped to the room.|No extra furniture slot without compatible art. Private layout remains server-owned. Review actual approved combinations on physical devices.|
|E7.5.6|Local real PostgreSQL verification, asset decoder, integration tests and operator package.|See verification below. Owner, academic, device and commercial review remain open.|

### Compatibility and concurrency

The profile cosmetic type remains distinct from the visual slot. Use the exact registered artwork path and existing approved owned definition, never a client slot claim. The order in AdventureArt.tsx controls compositing. Backpack placement depends on direction. Shirt, jacket and trousers are incompatible with a complete outfit. Equipping either alternative clears conflicting selections under the same student lock. Hair, hat, shoes, scarf, pin, pack and accent are separate slots. A replaced item remains owned. No new currency, exchange or grant path. Refund deletion of the final owned row removes its selection. The legacy pet selection holds the badge, a nullable petSlot on existing store ownership tracks the scarf. First update reconciles a legacy scarf. A slot-specific clear preserves the other accessory. Old whole-selection clearing remains supported. Evolution and species compatibility are checked against the active pet. The hoopoe remains independent.

The actor uses existing directional frames and bounded playback with reduced motion. Reused and mirrored strides and short gesture cycles remain visible limitations. Refined loops and pose timing do not establish full intermediate animation for every transition. The new fox sequences are limited to the supplied views. Confirm alignment in motion, including small mobile scenes, before accepting additional art.

### Migration and transaction evidence

Local PostgreSQL 19 via a private Unix socket. Started with the first 55 repository migrations, populated a synthetic profile (23 XP) and 15-coin ledger, applied adventurer and private room, selected the girl, a room layout and pin, then applied equipment layers. Rechecked preserved values and 58 finished migration checksums. No historical SQL edited. The new migration widens the adventurer slot check and adds nullable pet equipment plus per-student uniqueness on existing ownership. No new ownership ledger.

Run node scripts/local-equipment-postgres.mjs only with its dedicated local test cluster and migrations. Four overlapping backend PIDs establish independent connections. Eight selected API cases passed on real PostgreSQL. Cases exercise balance contention, purchase retries and duplicate refunds, stale prices and identity changes, concurrent grants and special claims, equipment replacement and refunds, pet updates and evolution/refund races, reacquisition and room updates versus refund. Requests launched together do not establish exhaustive coverage of every possible lock ordering. The in-memory suite is separate. The ordinary API suite never serves as the multi-connection evidence.

## Decisions and content

E7_5_6_OWNER_REVIEW.json contains 47 review rows including categories and variants, not 47 published products. Draft animal images are in the external review package. Prices remain unset. Confirm starter availability, evolution criteria, catalog eligibility, collectible criteria, special rewards, earning rules and parental spending oversight. Keep legacy 20 quiz XP and 10 attendance XP unchanged pending policy direction. The six unconfigured badge descriptions are not automatic award authorization. The JSON records evidence, pending qualification questions and duplicate protection per badge. Perfect Score retains the existing quiz mechanism. The other six retain reused artwork. No speculative award handlers or new badge policy editor were enabled.

Content verifier passed 5/5. Review package contains 20 proposed stages, 48 new activities and 16 technically playable stages. No new publication. Twelve mandatory Arabic pronunciations and six optional narration scripts remain in the recording manifest. Available speech workflow requires saving a new private voice for Arabic, not authorized here. Qualified pronunciation, curriculum mapping and academic approval are outstanding.

## Manual TEST runbook

1. Keep automatic deployments off. In GitHub confirm the handover SHA on the named branch. In Supabase confirm midad-test-db by project reference. Compare the migration table with the supplied ordered SHA-256 file. Stop on unknown, failed, missing intermediate or divergent migrations, schema conflicts or unexpected data. Hosted history and catalogs remain unverified. The expected suffix after E7.4.3 is 20270104100000_adventurer, 20270105100000_private_room, 20270106100000_equipment_layers in order. Prisma applies all pending migrations, so do not proceed if the actual outstanding list differs without reconciliation.
2. Check TEST origins and credentials privately. No additional hosted variables introduced. Render requires NODE_ENV=production, DATABASE_URL for TEST, JWT_SECRET, TEACHER_INVITE_CODE, FRONTEND_URL, API_URL and CORS_ORIGIN with the exact HTTPS frontend origin. Verify migration connectivity. For full functionality check LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM and existing provider-specific controls. Use isolated providers. No real messages or payments. The basic startup check does not verify providers.
3. Render dashboard → midad-test-api → Settings. Confirm repository root, branch and commands below. Manual Deploy → Deploy a specific commit, choose the verified SHA. Watch the migration log and API readiness. Stop on failure, do not reset or mark migrations applied. Confirm TEST health and finished checksums before the frontend.
4. Vercel → midad-academy-preview → Settings → Build and Deployment. Root apps/web, Next.js, install `cd ../.. && npm ci`, build `cd ../.. && npm run build:web`, default Next output. Verify Preview NEXT_PUBLIC_API_URL, NEXT_PUBLIC_APP_URL, optional NEXT_PUBLIC_WHITEBOARD_WS_URL (wss) and NEXT_PUBLIC_SUPPORT_EMAIL for full checks. Deployments → Create Deployment → use the same commit and Preview target. Do not promote to production. Verify both deployment source SHAs.
5. Check HTTPS, CORS, student login, private room isolation, wardrobe persistence, reduced motion and empty catalog handling. Check parent PIN switching, teacher assignment and restricted retakes, staff MFA and mobile More to worlds, Studio, store, pets, ranks and grants. Check independent and assigned launches for letters, listening, matching, sentences, vowels, memory, maze, racing, stories and treasure with approved eligible content only. Check classroom media, privacy and recovery. Verify historical balances and selections read-only. Record missing catalog or audio separately. Do not seed, grant, purchase or publish to satisfy smoke checks.

Existing Render build and start are structurally sufficient against the repository scripts, conditional on the environment and migration checks above.

```sh
npm ci --include=dev && npm run build:api
```

```sh
export API_URL="$RENDER_EXTERNAL_URL"; node scripts/check-deploy.mjs api && npm run db:migrate:deploy && exec node apps/api/dist/index.js
```

## Performance and visual evidence

These are isolated Chromium observations, not a physical phone benchmark. CDP used 3× CPU slowdown, 70 ms latency and 625,000 bytes/s down. Each row group starts with an empty HTTP cache. The probe waited for the page landmark and visible image decoding. A heading can precede full data readiness. The table reports elapsed milliseconds, API resource entries, resource transfer bytes and CDP JS heap bytes. Image pixel counts in the evidence are not measured decoded memory.

|Page|ms|API|Bytes|Heap|
|---|---:|---:|---:|---:|
|City cold|6367|5|1159453|5182032|
|City repeat|2429|5|3249|7073024|
|World|2717|5|8039|9236260|
|Avatar cold|9130|4|564482|5088640|
|Pets|2943|2|1624|6720228|
|Store|3382|4|416575|8926404|
|Inventory|2139|3|9039|10188812|
|Room cold|6409|4|1039680|6163208|
|Room repeat|2950|4|17338|7696780|

The separate signed-in maze sample reached City at 5425 ms, world at 2164 ms and gameplay at 3008 ms (184074 bytes, p95 frame interval 49.2 ms). The intro p95 spike reached 208 ms in a short sample. Room captures varied from 5.07 to 7.63 seconds cold and 3.00 to 5.65 seconds with a pet on repeat, with p95 frame intervals 16.8 to 33.4 ms. The single 6.41 s cold room probe compares with historical 7.38 s, while both City samples exceed historical 4.7 s. Workloads differ and demonstrate variance. No general speedup established. Keep cold wardrobe and City entry, scene frame spikes and low-end device fit open. The actor uses shared account state and the room requests only its responsive background on entry. No public student cache was added. Separate unthrottled local captures recorded PET/CARD purchase navigation at 305/248 ms. Equipped pet ready at 1971 ms with 26666 pet bytes. These are observations, not production latency guarantees.

The handover includes review/before-E755.png and room/ltr1440.png for comparison, authenticated local screenshots and screen captures. CDP frame timing was bounded to 40 ms–2 s per captured frame for review MP4s. Do not infer frame times from encoded footage. Evidence spans Arabic and English, 320, 390, 430, 768, 1024 and 1440 layouts, reduced motion and actual gameplay. Some captures precede final test synchronization changes. All 517 still images including draft candidates decoded and 20 MP4s decoded with FFmpeg. No claim of human review of every frame. The two fox accessories are hidden during curled rest. Cub supports teal or gold collar and badge, evolved fox gold and badge, legacy fox badge only.

## Verification history

127/127 in a single local API run, plus the separate 8 PostgreSQL cases. Both production builds and Prisma generation and validation passed. No change to 166 original Stitch screen files. The verifier decoded the runtime images and checked 211 files totaling 6,889,136 bytes. The owner package includes migration hashes and npm audit reports. The audit snapshot lists 19 total findings including one development critical and 10 production findings (6 high across es-toolkit, fabric, jsdom, parse5, ws and zod, 3 moderate, 1 low). No forced dependency upgrades. Review applicability and compatible patches before deployment. Do not consider the release security-cleared.

First full browser attempt 155/157, failures in classroom handwriting and the admin name callback. Another attempt recorded 154 passes with a homework timeout and test discovery errors from a duplicate variable introduced during instrumentation. The next had 154 passes with homework, writing and a child image timing failure. An environment restart interrupted a later attempt after six passes. Earlier standalone classroom attempts also timed out awaiting attendance or game UI. These runs are excluded from the final tally. Adjustments wait for the actual catalog, attendance, run and end responses, resolve drawing coordinates inside the canvas, wait for save callbacks and loaded child images, and move multi-context cleanup into Playwright teardown. No timeout increase. No single root cause proven for every earlier failure. A focused homework and writing run passed 3/3. Optional metrics were separated from the functional room test after a timeout and changed to target a base actor independent of equipment. The isolated reward-to-wardrobe flow now targets the actual equip action and respects rate-limit headers. Its capture plus three separate mobile performance probes passed 4/4. These are additional runs.

## Final run and release decision

After fixing the parent image readiness race and isolating fixture teardown, a fresh npm run test:e2e completed in one uninterrupted invocation, exit 0. 157 successful executions across 37 isolated previews, 155 distinct case names. Mobile admin and game homework each ran twice. The room filter also matched the classroom filename and reported a conditional skip there. The real LiveKit classroom case subsequently passed in its own media-enabled preview in four minutes. No missing classroom coverage. All ten independent and ten assigned engines, the Studio and content-library journey, family and role controls, finance, subscriptions, discounts, communication fixtures, maintenance, purchases, refunds, pets, wardrobe and room passed. The final functional room sample measured 7843 ms cold, 3522 ms repeat and 595 ms save. Review/browser.txt in the external package lists individual successes. Chromium ran locally with GPU disabled and fake media devices connected to real local LiveKit. Earlier standalone and interrupted runs do not contribute to this total.

Workspace lint (4 tasks, zero reported warnings/errors) and type-check (8 tasks) passed, with Turbo cache reuse on final checks. Playwright exercised the browser files separately. The production web and API builds predate the last test-only changes. No hosted provider was used to verify these results.

The functional baseline is ready for owner review. This is not a blanket release sign-off. Motion and layering limitations, measured mobile variability, dependency triage, and actual hosted configuration and migration state still need review. Keep draft definitions unpublished. Do not infer rights clearance, curriculum acceptance, physical-device acceptance or hosted readiness from local checks.
