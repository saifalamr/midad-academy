# E7.5.3 • Virtual pets

Local implementation based on 1f9c12f. No hosted inspection, seeding, publication, deployment or change to an award, price or threshold. The audit reported an empty TEST catalog at the time. Current hosted contents are unknown. All illustrated examples use isolated fixtures.

## Authoritative state

- Retained PetDefinition, StudentPet and StudentPetStarterClaim, row locks, multiple ownership, rename, selection, PET/PLAY and education-based evolution. The student catalog joins published definitions and archived owned definitions to live personal pets only. A product receipt can no longer synthesize or revive a pet during selection. Existing orphan product receipts need reconciliation under E7.5.4. Keep PET and CARD products inactive.
- The current stage uses the earned StudentPetEvolution record matching the pet's stage, with definition art as fallback when no matching event exists. The next stage comes from published configuration. Existing criteria use lifetime points, completed learning states, distinct games with completed first attempts and earned badges. Checks and next-stage enforcement stay on the server. An evolution celebration loads the authorized event after confirmation. Replayed requests return the recorded event. A locally refunded and repurchased correctly linked pet retained its identifier, stage and original award. This is observed behavior, not a new refund policy.
- GET /api/pets/companion reads only the signed-in learner's selected, non-revoked pet and a compatible owned layer. Server response is private and uncached. ActivePet validates account identity, aborts stale requests and refreshes on focus, reconnect and mount. No cross-device push. A failed fetch omits this optional display. The existing profile and current page read /api/pets/current. Catalog, Atlas, Vista, current detail, profile and celebration retain distinct layouts. The guide has no StudentPet record. No change to game scoring, parental limits, course access or live synchronization. No pet action calls game completion.
- PATCH /api/pets/:petId/accessory requires a live active pet owned by the caller. It serializes on the same student row as purchase refunds and evolution. StudentStoreSelection already supports one PET_ACCESSORY per account. Selecting another compatible pet carries the slot across. An incompatible choice is dormant, still owned and removable. A refund deletes both ownership and selection. Display checks ownership even if a stale selection exists. The shared slot is a technical limit. Separate saved outfits per pet would require a later decision.
- In mobile More → Virtual pets, administrators can inspect configured art, choose a study in the definition or stage editor and open the grant panel on a published pet. The student picker uses the existing admin overview. Confirming requires a reason in this UI. Legacy clients can still omit it. Admin grants check student existence and publication, reject duplicate live ownership, and record actor, pet, recipient, definition and reason transactionally. The existing admin MFA and legacy audit hooks remain. Store authoring provides built-in paths only for the accessory category. No grant reversal, new purchasing option or public catalog entry was created.

## Rendering and art inventory

| Artwork | Stage and action | Compatible shared slot |
| --- | --- | --- |
| fox-0 through fox-4 | Cub, seated, blink, glance, greet, raised paws | travel-badge, wardrobe-compass, wardrobe-gold, wardrobe-teal |
| fox-5 through fox-9 | Grown study, same five poses | both pins and gold scarf |
| Stitch pet_fox_companion | Legacy static image | travel-badge only |
| Stitch bird, dragon, falcon, rabbit, other URLs | Existing authored image only | no verified bindings |

Bindings follow the precise stage illustration, independent of localized names. The anchors are visual estimates. Verify fur and raised paw overlap manually. Reuse of an accessory image does not grant any wardrobe item. Legacy garden art remains a habitat. Unknown artwork receives no inferred attachments. No supplied production species list justified generating more animals.

ImageGen produced two draft transparent reference sheets. Sharp extracted individual frames to lossily encoded WebP at quality 90. No generated educational text, audio or currency. Current gestures use bounded frame sequences with cleanup, no continuous loop or punitive pet care. Animating the confirmed celebration confers nothing. Both sets face forward. No side locomotion, flight, sleeping sequence, collar or hat rig is claimed. No new capability for legacy airborne species. The guide remains independent. Source hashes and unresolved commercial review are in scripts/game-art/pets.json.

## Operational limits and migration register

No schema change here. The prior 20270104100000_adventurer migration is presumed outstanding until the next authorized hosted history check. No claim about actual hosted migration state. E7.5.2 outstanding work remains clothing, hair, shoes, backpacks, layering, motion refinement and human visual review. E7.4.3 curriculum, academic and pronunciation review remains separate. No following phase is started.

## Performance

Throttled local Chromium at 390 px, 3× CPU and 70 ms latency with 625000 bytes/s downstream. Browser software rendering was used in this run. E7.5.2 figures are historical with a different graphics configuration. One learner had an active pet, scarf and pet pin. Do not infer causal or hosted speed improvements.

| Surface | Prior → current readiness ms | Prior → current game art KiB | Current JS heap MiB | Frame p95 ms |
| --- | --- | --- | --- | --- |
| Entrance | 4380 → 4729 | 319 → 362 | 5.2 | 51.1 |
| World | 1771 → 1506 | 84 → 84 | 6.7 | 27.8 |
| Introduction | 1868 → 1308 | 74 → 74 | 9.7 | 18.5 |
| Maze | 2271 → 1583 | 156 → 156 | 12.9 | 28.7 |

Entrance art grew by 44030 bytes. The additional animated pose and accessory resources on the cold visit are a cost. Subsequent same-origin pages reuse browser cache. No catalog-wide prefetch. The entrance remains over the historical 300 KiB target and maze above 1.5 s. Investigate smaller companion derivatives on hardware before wider use. Short requestAnimationFrame samples use reduced motion. Decoded memory estimates assume four bytes per pixel, not GPU measurements.

At 390 px without throttling, collection readiness measured 1208 ms (2198321 transfer bytes, 17664 pet bytes), detail 527 ms (1877140, 26666), warm City 596 ms (608310, 300). After equip, the detail document's cumulative transfer was 1877596 bytes and pet bytes stayed at 26666. Estimated decoded image footprint in the probe rose from 743824 to 1026848 bytes on detail. This does not isolate compositor time. No physical device measurement.

## Local verification

- Full API run passed 121/121. The first run exposed a special grant query issue and test dates falling into different months in UTC and local course time. Corrected the query and aligned isolated data with course time zones without relaxing assertions. Added checks including concurrent equipment vs refund and evolved reacquisition.
- One complete test:e2e invocation passed 155 executions across its configured groups, including local LiveKit, independent and assigned games, mobile navigation and the pet workflow. Chromium used software rendering. The pet evidence spans Arabic and English at 320, 390, 430, 768, 1024 and 1440 px. Existing switch and PIN tests are separate from the pet journey. A dedicated parent PIN switch with different live companions remains desirable.
- Prisma generation and validation, ESLint, TypeScript and API and web production builds passed. No changes under design/stitch.
- External evidence includes isolated application captures and frame-based MP4 demonstrations with long pauses shortened. The earlier entrance is a comparison capture. No release approval or commercial clearance is implied.

See [E7.5.6 integration and remaining acceptance](PHASE_E7_5_6_FINAL_INTEGRATION.md) for subsequent coverage and the cumulative migration inventory.
