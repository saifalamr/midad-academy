# MIDAD Academy — Feature Mapping (initial planning inventory)

## Status and method
This is a provisional mapping from the historical project handover and approved requirements, not a fresh repository audit. Baseline reported by Codex: staging 4a8b2ca6749833d8f2eef400966350b7bbf40c8d; documentation branch chore/phase0-design-governance, commit 35c1330c214eb629857d76f474e382524ad4fe44. Verify current remote state before work. Source implementation does not prove hosted acceptance. Use targeted inspection only for the current phase.

| Capability | Historical baseline / reported source | Required treatment |
|---|---|---|
| Public site, catalog, auth, recovery | Existing | Preserve routes and actions; adopt Stitch design; parent registration remains protected |
| Parent-child accounts | Existing linking and switching | Preserve ownership; add/verify independent child login, PIN and controls |
| Courses, enrollment, applications | Existing course, lesson, enrollment, application models | Preserve; extend per-course enrollment, entitlement and individual/group scheduling as needed |
| Placement | Full hybrid workflow not established | Implement optional free electronic and teacher assessment, booking and recommendations |
| Curriculum and progression | Existing lessons, content, skills and progress | Extend admin-owned tracks/levels, teacher assessment and controlled unlocks |
| Scheduling and service requests | Existing sessions, rescheduling, absence/makeup and requests | Preserve; enforce fixed group/flexible individual and admin makeup approval |
| Classroom | Existing LiveKit, Yjs whiteboard, permissions, attendance, materials | Preserve lifecycle and isolation; extend live games and monitoring; no recording |
| Homework and handwriting | Existing submissions, grading, writing tasks and results | Preserve; integrate configurable educational games and teacher evaluation |
| Reports | Existing attendance, quiz, grade, skill and published reports | Preserve; extend automatic activity evidence plus teacher evaluation |
| Game city | Full game engine/city not established | Implement level/entitlement gates, reusable templates, library and individual competition |
| Live games | New approved capability | Implement individual monitoring and synchronized teacher-led group games |
| Gamification | Badge, Achievement and PointTransaction historically reported | Inspect and extend distinct XP/coins/course points, challenges and rankings |
| Store, pets, collectibles | Full system not established | Implement earned-coin cosmetics, admin rewards, inventory and progress-driven evolution |
| Parent observation | Existing eligible read-only observation | Preserve and test read-only access and child/session isolation |
| Payments | Existing one-time Stripe, reservations and manual payment evidence | Preserve; extend bank transfer, discounts and consent-based renewal; no assumed recurring support |
| Communication | Existing service requests/admin-parent conversation | Extend supervised direct teacher-parent messaging |
| Notifications | Existing in-app and optional WhatsApp outbox | Verify existing delivery; extend email and WhatsApp as needed; push future |
| Security | Existing role/ownership checks, cookies, audit | Preserve; extend mandatory admin/teacher 2FA, parent PIN, consent, privacy and time controls |
| Admin | Existing people/courses/schedules/materials/homework/requests/audit | Preserve; extend curriculum, placement, games, rewards and finance management |

## Per-phase mapping protocol
Before implementation, map each relevant SCREEN_MAP ID and every visible action to its actual route/component, existing handler/API, required data and authorization. Use one status: existing verified, existing needs verification, approved new, ambiguous/out of scope, or existing missing from design. Record exact source paths only after inspection. Include existing actions absent from Stitch. Do not invent endpoints or database models in advance. Use ASSET_MAP.md to match assets and inspect actual files before renaming; preserve formats and transparency. Resolve conflicting references explicitly.

Suggested per-phase record: screen ID | action | current route/component | API/data | role/ownership | status | required change | acceptance test. Keep records concise and update only affected rows. A feature is complete only after functional and visual verification, not merely after rendering.
