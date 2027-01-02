# Game City production manifest • E7.4.2 planning only

## Reuse audit

The repository contains 32 PNGs in `apps/web/public/stitch`. These are candidates for reuse in existing placements. Their presence alone confers no new derivative or redistribution rights. Check the source agreement before extending use. The older rendered figures have opaque surrounds and need art-direction review before use alongside 2D illustrations.

| Base names (brace groups list alternatives) | Pixels | Existing use or candidate |
|---|---|---|
| midad-logo, hero_mascot_art | 1049×667, 951×694 | Transparent identity assets. Preserve logo geometry. Confirm mascot use |
| world_{challenge_arena,listening_island,reading_castle,word_forest,writing_academy}, journey_island_letters, pet_habitat_garden | 1376×768 | Panorama and map cards. Check cropping before reuse |
| game_world_{letters,pet,stories}, celebration_mascot | 1200×896 | Cover panels and completion |
| avatar_{knight,lion,parrot,robot,scientist}_3d, student_avatar_zaid, teacher_{omar,sara}_avatar | 1024² | Existing identity tiles. Keep staff and student portraits in their current roles |
| pet_{bird,dragon,falcon,rabbit}_3d, pet_fox_companion, badge_trophy_gold | 1024² | Existing companions, badge and rewards |
| game_{camel,cat}_3d, lesson_sun_3d, placement_{apple,book} | 1024² | Potential word-picture cards after academic review |

Retain the geometric player, vehicle and environment fallbacks for development checks. No bundled production pronunciation or narration library was established from public files. Inspect registered recordings and private assets with an authorized reviewer before commissioning audio. Hosted counts, rights and availability remain unknown.

## Production briefs

Each row identifies a reusable master family. Append the approved content ID, variant, pose and revision for each commissioned file. One reviewed object can serve matching, memory, story and hunt. Commission only uncovered uses. P0 supports the proposed first slice, P1 improves consistency, P2 is optional. No row establishes a final world or stage count.

All rows require creator, source, original or licensed classification, evidence of educational use, adaptation and distribution scope, intended use and review decision. Retain signed voice releases for recordings. Reject fixtures and unresolved rights. Every visual needs art-direction, contrast, small-screen, keyboard and RTL review. Additional reviews below use A for academic, C for cultural, V for voice and S for spatial alignment. The owner approves style before variants. Dimensions are master pixels. + means transparent background, – means opaque. States are separate stills unless marked as motion.

### Shared

| ID / category | Destination and purpose | Size / aspect / alpha | Variants and states | Alternative | Priority / checks |
|---|---|---|---|---|---|
| MAP / panorama | City orientation | 2560×1440 16:9 – | Approved landscape, static | journey island | P1 CS |
| REG / region | Landmark and paths | 2000×1200 5:3 – | Per region, static | world panoramas for noninteractive covers | P1 CS |
| PIN / navigation | Stage and path legibility | 256² 1:1 + | Available, locked, current, completed, optional | Existing UI glyphs | P1 S |
| COVER / panel | Introduction and stage summary | 1200×900 4:3 – | One crop per approved environment, static | game_world set | P1 C |
| GUIDE / figure | Introductions and hints | 1024×1280 4:5 + | Neutral, pointing, encouraging, idle blink | hero mascot if cleared | P2 C |
| OBJ / vocabulary | Picture answer, memory face, checkpoint or clue | 1024² 1:1 + | One clear referent per approved meaning, static | Existing word pictures | P0 AC |
| HELP / feedback | Hint, retry, correct | 256² 1:1 + | Static symbols and optional fade | Existing feedback UI | P1 A |
| END / celebration | Completion panel | 1200×900 4:3 – | Still with optional separate sparkles | celebration mascot | P2 C |
| FX / sparkle | All completions | 256² 1:1 + | Short burst and still | CSS highlight | P2 S |

### Engine-specific

| ID / category | Destination and purpose | Size / aspect / alpha | Variants and states | Alternative | Priority / checks |
|---|---|---|---|---|---|
| GLYPH / tile | Letters and Madd reading surface | 512² 1:1 + | Rest, focus, selected | Live text and CSS preferred | P2 A |
| SOUND / icon | Listening replay | 256² 1:1 + | Ready, playing, unavailable | Current audio controls | P2 A |
| PAIR / card back | Memory and matching | 512² 1:1 – | Uniform back, turn, matched | Existing card UI and OBJ faces | P1 S |
| SLOT / strip | Sentence insertion | 512×128 4:1 + | Empty, target, placed | Existing CSS positions | P2 A |
| TILE / terrain | Maze movement | 512² 1:1 – | Ground, edge, wall, corner, intersection, static | Grid renderer | P1 S |
| GATE / obstacle | Maze lock and exit | 512² 1:1 + | Closed, opening, open, exit | PIN and current gate | P1 S |
| MOVE / sprite | Maze player | 512² 1:1 + | Four directions, idle and step | Geometric player | P1 CS |
| ROAD / track | Racing distance | 2000×1200 5:3 – | Start, section, finish, static | Track renderer | P1 S |
| RIDE / vehicle | Racing player | 512² 1:1 + | Idle, moving, stopped | Geometric vehicle | P1 CS |
| STOP / marker | Racing checkpoint | 512² 1:1 + | Obstacle, waiting, cleared | GATE or PIN | P1 S |
| SCENE / illustration | Stories and hunts | 2000×1200 5:3 – | Per unique location, static, object-free interaction zones | REG if coordinates align | P0 ACS |
| FACE / portrait | Story dialogue | 1024² 1:1 + | Listening, speaking, happy, thoughtful | Approved GUIDE crops | P0 AC |
| FIND / clue | Hunt and interactive story objects | 512² 1:1 + | Hidden context, revealed, collected | OBJ with UI overlay | P0 AS |
| GOAL / destination | Hunt conclusion | 1024² 1:1 + | Sealed and revealed educational objective | END panel | P1 ACS |

### Audio

Audio has no image aspect, alpha or animation. Use separate mono PCM16 WAV takes, 24 or 48 kHz, under 5 MiB each. Maintain transcript, locale, speaker, recording date, consent and usage links. Reuse a take only when the reading and context agree.

| ID / category | Destination | Variants and fallback | Priority / checks |
|---|---|---|---|
| VO-L / pronunciation | Letters, listening, Madd | Per approved phonetic context. Review existing takes first | P0 AV |
| VO-W / prompt | Vocabulary and checkpoint listening | Per approved word or phrase. Reuse VO-L only for identical prompts | P0 AV |
| VO-S / narration | Sentences, dialogue and passages | Per speaker and scene. Keep readable passage available | P1 ACV |
| VO-H / clue | Hunt and maze | Per clue. Prefer equivalent approved text where permitted | P1 AV |
| SFX / decoration | Optional movement and feedback | One quiet cue each for turn, unlock, discovery. Silence is acceptable | P2 C |

See [art specifications](MIDAD_GAME_ART_BIBLE.md) for anchors, naming, output budgets and motion. Confirm rendering slots with engineering before ordering variants. The manifest includes future art needs beyond the currently bindable fields.

## E7.4.2B • delivered preview inventory

Package IDs are local to the art pack, version 1. The authoritative detailed list is runtime/manifest.json in the external package. Inspect original names, crop rectangles, dimensions, hashes, display anchors, intended usage and review state before attaching any derivative to Studio. All entries remain draft. Rights clearance, pronunciation and instructional approval are independent.

| Family | Runtime count | Delivered scope |
|---|---:|---|
| coast | 2 | Desktop and phone overview. Same geography, independent preview pins |
| places, regions | 8 | Court, library, garden, arena, forest, desert, harbor, mountain |
| landmarks | 6 | Pavilion, library, wind towers, observatory, harbor, house |
| girl, boy, turn | 40 | 16 body frames each plus four left and feedback studies per child |
| guide | 16 | Views, idle, blink, steps, flight, landing, point, thought, cheer, rest |
| wardrobe | 16 | Hair, hats, neckwear, tops, trousers, shoes, bag and compass studies |
| garden | 16 | Floor, hedge segments, gates, checkpoint, arches, plants, bridge and rocks |
| travel | 16 | Road, cart states, obstacles, hunt objects, four accessory layers |
| interface | 16 | Navigation, progress, audio, cards, frame, tile, accent and cloud |
| objects, more | 15 | Six approved concept referents and nine new illustration studies |
| fixture, end | 2 | Existing sun test illustration and approved completion image |
| cue0–cue5 | 6 | Short Sound effects reused across event intents |

The guide, cosmetic layers and markers do not create any inventory records. Preserve the existing FRAME, TITLE, AVATAR, BACKGROUND and NAME_EFFECT distinctions. No wearable IDs, prices or grants were added. Preview accessory attachment is limited to a front brooch. The wardrobe studies still require fit masks and per-view anchors.

Production review should prioritize walk-cycle cleanup, left/right continuity, image margins, precise alignments at tile seams, narration review, additional audio variety, region art at final authoring dimensions and asset accessibility labels. Keep originals separate from runtime bytes. Never ingest review screenshots or a flattened grid as a functional board.

## E7.4.2C • built-in application set

The earlier 159-file figure describes the external B pack. The student build uses a selection plus derivatives. The public set in `apps/web/public/game-art/v1/` is inventoried in `scripts/game-art/runtime.json`. The app imports only the clip table in `apps/web/src/components/game-city/motion.json`. Run `node scripts/game-art/runtime.mjs` at the repository root to check the committed set without external inputs.

| Family | Files | Bytes | Use |
| --- | ---: | ---: | --- |
| Children, guide, turns and steps | 104 | 2206102 | Poses, cycles and reactions |
| Map, places, regions and ending | 20 | 2205702 | Scenery including responsive sizes |
| Interface | 16 | 316934 | Markers, cards, tiles and sound controls |
| Garden | 11 | 249338 | Grid and gates |
| Travel | 11 | 317088 | Racing, exploration and badge |
| Objects | 2 | 45126 | Decorative cues only |
| PCM effects | 6 | 140904 | Optional event sounds |

The inventory includes alternate poses and some unused variations. File presence does not mean equipment eligibility. All curriculum references require a separate human decision. Keep Studio media, private assets, originals, and test recordings outside the public manifest. Version the directory before replacing cached files. No hosted storage changes were made.

### E7.5.2 • Wardrobe bindings

Three E7.4.2B WebP derivatives (wardrobe-teal, wardrobe-gold and wardrobe-compass) join the existing travel-badge. See scripts/game-art/runtime.json for per-file provenance and digests. The runtime now contains 173 files, 5,563,892 bytes including sound. No new sound, storefront listing or purchase entitlement. The other 13 wardrobe studies remain outside the runtime. Inspect the vest source in particular before reuse, as its derivative shows multiple pieces. No rights clearance is implied.

### E7.5.3 • Draft fox frames

The prior 173 files remain in v1. Ten additional 240×240 transparent WebPs in game-art/pets total 181448 bytes. See scripts/game-art/pets.json for individual hashes, prompts, reference hashes, approval status and outstanding variations. Do not register a pet or item merely because its illustration ships with the web build. The six original Stitch companion and garden PNGs remain unchanged.

## E7.5.5 • Private room

scripts/game-art/room.json records the reference, generation prompt, master and runtime fingerprints. One residence has two responsive WebP encodings under apps/web/public/game-art/room, 720 × 480 and 1440 × 960. These add two runtime files to the 183 existing files. Existing objects-book, travel-journal, travel-lens, objects-key, travel-chest and travel-opened assets provide independent decoration layers. The review master stays outside the application bundle. Rights review is pending.

## E7.5.6 integrated inventory

211 runtime files, 6,889,136 bytes. See scripts/game-art/runtime.json (187 including six cues), pets.json (22), room.json (2), integration.json (generation references and master digest). Run node scripts/game-art/check-layers.mjs to reconcile disk membership, sizes, SHA-256, WebP decode, dimensions and applicable alpha channels. The 26 additions comprise 14 wardrobe layers including backpack views and 12 fox frames. Recovered wardrobe studies and reference-guided OpenAI ImageGen assets require human alignment and commercial rights review. Review-only rabbit and turtle are outside runtime.
