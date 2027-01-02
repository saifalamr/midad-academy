# E7.5.2 • Mobile administration and Game City wardrobe

Local work from 3053fda169e47356ee0c1bcdd2f5e8cb7ed6d98d. No hosted migrations or store changes.

## Navigation

On small screens the admin sidebar disappeared and More took users straight to security. AdminBatchA through E now use AdminMobileNav with four primary links plus a grouped native modal containing 27 links. The existing query router and role guards still own access. Use More → Game City for worlds and stages, or More → Game Builder → Game Content Studio. Escape, close and browser history are distinct operations. Parent settings and Teacher More have existing destinations. No equivalent forced-security shortcut was confirmed for other roles.

## Account and data boundaries

Migration 20270104100000_adventurer adds nullable checked fields to StudentProfile and StudentCosmeticOwnership, with one occupied row per student and slot. Backfill only a previously selected approved, owned travel badge. The five profile selections and all purchases remain independent. Apply this migration before serving the updated API on a future authorized release.

Student-only GET and PATCH /api/student-experience/profile/adventurer use authenticated identity. Writes require a matching account header and serialize on the profile row. Initialization checks for a missing server choice inside that lock. The browser reads the existing account-specific midad-art entry only to offer that initialization and preserve local sound preferences. Boy is the display fallback. Explicit reset selects boy and clears adventure slots without touching profile cosmetics. A per-session user object shares one subscription among actors. Refresh on remount, focus and reconnection. Other open devices do not receive live updates.

Ownership, approval, type and exact built-in URL are checked server side. Unknown or unowned items are omitted. Replacing one slot preserves the other. Removing the ownership row removes its equipment automatically. Store archival alone does not destroy ownership. Disabling cosmetic approval suppresses rendering while disabled. No change to the PET/CARD purchase defect, prices, grants, academic validation, pet progression or reward processing. Keep affected products inactive.

Admin store → Explorer equipment uses the existing cosmetic draft and approval operations plus an administrator-only list. Only mapped AVATAR records can attach. The inherited AVATAR classification may also make a layer available as a portrait option. The wardrobe itself never replaces that portrait. No public unowned catalog or checkout was added.

## Rendering and limits

Student avatar page → Explorer wardrobe offers both free bases, owned filters, replace, remove and reset. Shared Actor and Vista consume the same account selection across map, introductions, existing engine feedback and results. The maze rider uses actual validated direction. Racing retains the vehicle and shows the explorer in its surrounding presentation. Story and hunt use their existing character areas.

| Binding | Both explorers | Rear | Limitation |
| --- | --- | --- | --- |
| travel-badge, wardrobe-compass | one pin | hidden | approximate torso anchors |
| wardrobe-teal, wardrobe-gold | one scarf | cropped collar | base gold scarf remains painted in |
| Hair, hats, tops, trousers, shoes, packs | unavailable | unavailable | require compatible layered body and pose art |

| Runtime clips | Coverage and limits |
| --- | --- |
| idle, hello, turn | breathing and blink, wave and partial turn, discrete sprites |
| up, down, walk, run | four frames each, third vertical step uses a reflected lower-leg layer only, lateral mirror for direction. No separate vertical run |
| read, find, think, rest | book and reach sequences, short thinking and seated poses. No independent pickup physics |
| correct, retry, win | reaction poses, celebration includes a jump pose only |
| guide fly, look, point, cheer, hint, sleep, hop, observe | observation reuses thinking and blinking. Separate from collectible pets |

14 clips per adventurer and eight guide clips. These are playback sequences, not 36 independently drawn full animations. No new generated masters. ImageGen supports guided edits but was not used for the reused layers. Motion timers stop on cleanup and respond to reduced motion. The image cache shares URLs across actors. No full wardrobe preload. Final visual review remains necessary for fast turns, vertical foot contact, book occlusion and small board cells.

## Local verification

Two local API runs passed 119/119, including ownership revocation, foreign-role refusal, stale initialization, concurrent replacement and reset. The isolated populated migration check passed (tests/adventurer-migration.test.mjs). Prisma generate and validate, TypeScript, lint (no warnings), web and API builds and runtime digest verification passed. All 166 Stitch references remain unchanged.

Initial full Chromium run with LiveKit and capture instrumentation passed 142/154 executions. Two strict maze locators counted equipment and the extra leg layer as actors. The rendering now retains one actor and a clipped texture for the alternating foot. The tests require the intended direction and independently assert the owned scarf on both moves. Nine timeouts occurred in administration, homework, lesson materials, student journey, registration, writing, whiteboard, scheduling and reporting. The local classroom encountered a build-time origin problem. A dedicated rebuilt run passed 23/23 (ten independent and ten assigned games, builder preview, mobile navigation and wardrobe). Mobile menu coverage includes Escape, back, English active link and Arabic Game City → builder → Studio. Wardrobe coverage includes both free bases, touch, cross-context persistence, removal and six widths from 320 to 1440. Browser simulation only.

### Measurements

The existing art-metrics probe uses a 390px Chromium viewport, 3× CPU throttle, 70 ms network latency and 625000 bytes/s for the maze. Comparison below uses historical E7.4.2C numbers vs the final focused capture with an owned scarf, not a controlled same-machine benchmark. Times and heap vary with machine and recording overhead.

| Step | Ready ms then / now | Art KiB then / now | JS heap MiB now | frame p95 ms now |
| --- | --- | --- | --- | --- |
| Entrance | 3436 / 4380 | 274 / 319 | 5.0 | 34.3 |
| Map | 1076 / 1771 | 84 / 84 | 6.6 | 30.1 |
| Introduction | 826 / 1868 | 74 / 74 | 9.6 | 19.8 |
| Maze | 1485 / 2271 | 174 / 156 | 13.4 | 20.6 |

Entrance exceeds the prior 300 KiB art target and maze readiness exceeds 1.5 seconds. The additional ownership read and selected accessory are specific new dependencies. Intro and map bytes stayed flat but timing increased too, so these samples cannot attribute delay to the equipment alone. Only the selected layers load in gameplay. Further profiling of decode and network scheduling is warranted. No peak decoded memory, physical device test or historical wardrobe benchmark is claimed.

The second full browser command used the same Chromium with --disable-gpu and unchanged assertions and timeouts. It passed 153/154 executions including the expanded wardrobe test. The earlier nine timing failures did not recur. The remaining failure was the local LiveKit WebSocket rejected by the build-time connect-src policy. Rebuilding the web workspace with LIVEKIT_URL=ws://127.0.0.1:7880 and NEXT_PUBLIC_API_URL=http://127.0.0.1:4000 and running npm run test:classroom with the local LiveKit binary passed 1/1. These are combined passes, not a clean uninterrupted full run. Use the actual authorized host origins for any future environment. No CSP change was made.

The expanded wardrobe recording run passed 1/1 separately under default Chromium. A cold local wardrobe navigation through the first decoded base pose measured 2536 ms, 2247314 transferred bytes including 17888 bytes of game art. This includes automation and authentication overhead. The recordings are sampled browser frames with long gaps shortened, unsuitable for benchmarking. Cross-context tests use the same authenticated identity in isolated browser contexts, not two physical devices. No dedicated end-to-end wardrobe tests for switching through a parent PIN, expired subscriptions or archived store products. The generic regression suites cover their existing independent workflows. No new clothing production or comprehensive full-body rig is claimed.

See [E7.5.6 integration and remaining acceptance](PHASE_E7_5_6_FINAL_INTEGRATION.md) for subsequent coverage and the cumulative migration inventory.
