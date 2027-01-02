# MIDAD Game City • proposed art bible

**Owner visual approval required before production.** This document proposes a direction for proof frames. It approves no cast, place names, world count, costume, illustration or curriculum. It extends the Stitch contract in `design/stitch/DESIGN.md`, especially Game City p6-01 through p6-11 and p6-15. Keep the existing MIDAD wordmark, approved screens and navigation intact.

## A world drawn for reading

Use luminous, hand-shaped 2D environments. The silhouette should tell a child where to go even at phone size. Build each frame in three planes. Use cool, low-contrast distant shapes, a warm middle plane with a distinctive landmark, and a quiet playable surface with the strongest edges on interactive objects. Reserve still, solid surfaces for Arabic. Never bake a letter, diacritic, feedback message or answer into an illustration.

| Role | Existing colors | Proposed use |
| --- | --- | --- |
| Structure | #093B54, #06293B | Ink, contour, headings and signs |
| Focus | #E29526, #F3AB3C | Selected handles, lamps, route accents with navy labels |
| Reading | #FAF9F6, #FDF5E6, #E7F1F5 | Paper, dialogue and calm sky |
| Environmental accents | #E3F6F1, #FFEFE5, #F0ECFC, #FFF8E1 | Water, clay, twilight and light |
| Night UI | #0B131B, #14212E | Backdrop and raised panels. Keep the instructional plane legible |
| Feedback | #1B6D24, #BA1A1A | Pair a check or retry gesture with text. Reserve semantic colors for status |

At 1× aim for 2–3 logical pixels on a 64-pixel object silhouette, 1–2 inside. Round corners and taper strokes. Use one upper-left key light, one soft occlusion shadow and a small reflected color. Let flat color occupy most of the surface. Restrict paper grain and geometric ornament to quiet peripheral areas. Avoid lens flares, dense repeating patterns behind text, competing glows and faux metallic currency effects.

Keep IBM Plex Sans Arabic per Stitch. Start reading text at 20 logical pixels and isolated letters at 40, with line height around 1.8–2. Test joined forms and stacked marks above and below the baseline. Never letter-space Arabic or crop its bounding box. Keep passages RTL and isolate embedded numbers. Aim for WCAG AA contrast, 4.5:1 for body text and 3:1 for large text, meaningful graphics and controls. Provide shape, text and focus cues alongside color. Test at 200% zoom and 320 CSS pixels.

## Environment vocabulary

- A world map reads from a large landmark to clear branching paths. Region maps zoom into the same geology and local building materials. Keep authored routes, locks and stage markers in the UI layer. Add new regions by composing reusable terrain and a distinctive landmark.
- For a village, consider shaded courtyards, plaster walls and carved wooden screens. An educational building might use a recognizable arch and a book emblem. For a library use low shelves, bound volumes and filtered window light. Avoid illegible imitation script.
- Gardens use irrigation channels, citrus silhouettes and benches. Distinguish a spring-fed oasis from a dune landscape using water edges and vegetation. For a forest use stepped canopy values. Give mountains distinct ridgelines and switchbacks. A coastal setting can use a shaded landing and sail silhouettes. These are explorations for selection.
- Keep references regionally coherent. Document sources for geography, craft, plants, clothing and architecture. Commission regional cultural review before combining influences. Avoid sacred writing on floors, collectible tokens or disposable props, and avoid presenting an invented setting as documentary history.

## Character sheets

Propose a friendly rounded silhouette with a large readable face, simple hands and a clear center of gravity. Prototype a 3.5-head standing figure alongside a nonhuman guide, with varied skin tones and hair, mobility and clothing options. Neither is a named or approved character. Test the silhouette at 48 pixels. Include front, three-quarter and side turnarounds, neutral, curious, encouraging, thinking and delighted expressions, pointing, waving, reading, idle and stepping poses. Retry poses model thinking without shame. No loss, distress or pleading animations.

Keep face, hair, headwear, body, clothing, carried object and ground shadow on aligned layers. Use consistent eye line, feet baseline and left/right views for asymmetric designs. Define attachment points at head, shoulders and hands in the source sheet. These are preparation for future compatibility, not new avatar mechanics. Preserve existing user avatars and companion ownership.

## Engine-specific composition

| Experience | Art direction and functional checks |
| --- | --- |
| Letter recognition | Large clear glyph window, simple focus halo. Surrounding art cannot indicate the correct choice. |
| Listening and sound | One speaker emblem and calm playback pulse. Distinguish ready, playing, unavailable and replay visually. |
| Word matching | Equal-framed object art with one unambiguous referent. Consistent baseline and apparent scale. |
| Sentence construction | Quiet tile surfaces and directional insertion cue. Keep written order independent of art and UI locale. |
| Harakat and Madd | Clear headroom, extra descender space and optional highlighting that preserves the authored string. |
| Memory matching | Uniform backs and borders. No pair-specific shadows, color leakage or cropped fronts. |
| Language Maze | Seamless floors, recognizable wall caps, gate with closed and open silhouettes, high-contrast player and collectible. Mark the exit visually and textually. |
| Word Racing | Distinct lane edges, sectional landmarks, stable vehicle footprint, visible obstacles and finish. Emphasize learning stops, no implied speed penalty. |
| Interactive Stories | Keep portraits and text separate from the illustration. Use expressions to convey intent without suggesting that a narrative preference is wrong. |
| Treasure Hunt | Compose a searchable illustration with deliberate negative space and clue objects. Test both hidden and revealed markers and the accessible object list. |

## Delivery contract for review

| Family | Proposed master / ratio | Web target per file | Alignment |
| --- | --- | --- | --- |
| Maps and panoramas | 2560×1440 / 16:9 | 600 KiB | Center. Keep focal art within central 60% |
| Interactive scene | 2000×1200 / 5:3 | 450 KiB | Top left, retain entire coordinate plane |
| Cover and completion panel | 1200×900 / 4:3 | 250 KiB | Center, reserve space for live labels |
| Full figure | 1024×1280 / 4:5 | 180 KiB | Center feet at (0.5, 0.94) |
| Portrait and picture card | 1024×1024 / 1:1 | 150 KiB | Eyes near 40% height or object center |
| Tile, marker, vehicle | 512×512 / 1:1 | 70 KiB | Center, or bottom center for standing sprites |
| Icon and thumbnail | 256×256 / 1:1 | 25 KiB | Optical center, 8% internal clearance |

Budgets are proposals for individual delivery variants, not current enforced upload limits. Retain layered masters and source license records separately. Use sRGB, export at 1× and 2× for the intended logical slot, PNG or lossless WebP for transparent shapes, WebP or high-quality JPEG for opaque scenery. Check alpha edges over cream and navy. Keep SVG as trusted source material outside the upload channel. Make sprite cells equal size with identical anchors and padding. Runtime sprite animation requires a supported renderer. Supply a single still for current slots.

Use normalized anchors in [0,1] measured from the top left. Scene authoring uses left, top and size percentages of the original plane. Export 5:3 backgrounds and test the complete image without center cropping or directional mirroring. Preserve object proportions with contain fitting. Supply separately composed thumbnail crops. Only noninteractive scenery may bleed beyond the viewport. Test 320, 390, 768 and 1440 pixels in both directions.

Name sources by family, stable brief ID, view, state, scale and revision, e.g. `objects/obj-001/front-idle-2x-r03.png`. Keep text and metadata in the studio. Never encode student identifiers or credentials. Use immutable asset IDs in content.

## Motion and sound

Use eased 150–250 ms feedback and brief 250–400 ms scene entrances. Keep text stationary. Match movement to actual verified actions and keep control positions stable. Completion may show one short burst away from reading material. Reduced motion replaces travel and pulses with static state changes. No flashing, countdown urgency, continuous attention loops or random reward sounds.

Record educational audio as a separate dry voice stem with human-reviewed transcript, pronunciation and usage consent. Supply mono PCM16 WAV at a supported sample rate, clean starts and ends, no clipped syllables. Keep short optional nonverbal effects on a separate channel that can be silenced. Never obscure or overlap a lesson recording. No music is required. Playback and reading alternatives must work independently.

## Owner review gates

Review a day and night palette sheet, map and region crop, representative portrait turnaround, reading and diacritic stress frame, one maze tile junction, one racing stop, a branching scene and a hidden-object overlay. Compare phone and desktop size, high zoom, reduced motion and both directions. Obtain art, cultural, rights, accessibility and academic sign-off separately before commissioning production variants.

## E7.4.2B • owner-approved direction and production review

The owner approved the E7.4.2A illustrated direction and concepts. This supersedes the initial pending direction gate above. The new E7.4.2B masters, artwork integration, rights and academic review remain separate gates.

Keep the book-roof library at the heart of the town, observatory northwest, forest to the west, garden southwest, harbor southeast and palm oasis northeast. The new map tests a track east of town. Retain open space for later exploration without assigning curriculum, ownership or access. Orient art independently from UI language. The arch, sail and book silhouette can recur at different scales. Group foliage and distant rock shapes, with left-side warm sunlight, cream walking planes and cool shaded edges. Keep type, interaction regions and progress states out of scenery.

The lead explorer retains the high curl puff, teal ribbon, saffron neck scarf, ink vest, pale shirt, teal trousers, leather boots and cross-body satchel. The boy option uses a shorter curl silhouette and identical travel kit. Match the original compact proportions and shared posture. Anchor walking feet at (0.5, 267/280) on a 280-square frame. Keep the high puff inside the silhouette margin. Use separate left views instead of reversing directional props. Compare hands, hair mass, eye spacing, near leg and strap side between frames before rigging. The straps and leg phases still require cleanup. The reference sheet is raster art. Only isolated components can be moved independently.

The guiding bird has three prominent saffron crest tips, a curving dark bill, ivory chest and paired cream wing stripes. Center flight frames on the canvas, then proof body alignment at each wing extreme. Avoid making the guide a pet entitlement or implying reward eligibility. Show a single gentle response and let motion settle. Provide a static endpoint under reduced motion. Short optional effects must remain separate from speech, with silence by default.

Compare the new map with 01-world, characters with 02-adventurer and 03-companion and environments with 04–07 in the approved package. Keep the original 08 object silhouettes and 09 encouragement gesture. Proof the mobile rendering before commissioning full-size masters. Do not substitute interpolated enlargements for layered source artwork.

## E7.4.2C • student presentation

The owner authorized the B direction for repository integration and local testing. Retain the A and B references above. The new vertical walks and activity sheets still need motion review. No commercial clearance, curriculum sign-off or deployment follows from visual approval.

* Keep the map, roads, walls, labels and pins on separate layers. LTR physical coordinates stay fixed when labels change language. Position markers using the catalogue order unless an explicit cartographic binding is established. An illustration never grants entry.
* Use the 280 square working canvas with the ground at y 267. Anchor the base figure to the floor and the flight clip to its center. Keep a clear border around alpha. Register a wearable only for poses with reviewed anchors and an explicit ownership mapping. Keep the guide separate from owned animals.
* Prefer the small scenery derivative below 681 CSS pixels. Preserve authored image and recording references. Show object labels, spoken content, prices, results and diacritics in the application layer.
* Idle and looking loops allow long rests. Movement and response clips end. Show static poses under reduced motion. Do not flash, cover a task or use a reaction to imply an academic grade. Allow the learner to mute decorative sound independently.
* Before broader release, review alternating feet in vertical cycles, hand continuity in reading and reaching, scale between standing and seated poses, side-specific accessories, and tile joins. The three new source sheets are raster studies with extracted frames, without editable costume layers.

### E7.5.2 • Explorer attachments

Keep the approved base portraits and profile identities independent. In the square adventurer sprite use torso-relative percentage anchors from AdventureArt.tsx. Apply the scarf before the pin, mirror anchors with lateral movement only, hide the clasp from behind and mask the scarf tails on back views. A compass is a small clasp here, never a currency or award. Check seated and book poses against hands before approving further variants. Existing garments and hair are painted into these sprites. A standalone clothing study cannot be treated as an articulated replacement. Require matched occlusion masks and front, side and back fits before offering more categories. Commercial clearance remains a separate review.

### E7.5.3 • Collectible companion study

The hoopoe remains the instructional guide. Place an owned companion on a separate line outside the interactive scene and keep its orientation independent of text direction. The optional seated fox study uses cream and cinnamon fur, with a teal forehead star on the grown design. Both sets share a square 240 px canvas, paws at y=230, and a finite gesture followed by stillness. Prefer a still image when motion is reduced. Require owner approval, source review and commercial rights review before using the study in a published definition.

## E7.5.5 • Explorer residence

Keep the coastal window centered, wardrobe on the left and cushion and display shelving on the right in both languages. The unlettered architectural shell is built in. Draw the selected adventurer, companion, desk object and three shelf contents independently. Localize controls outside the art. The room uses the library environment as its lighting and palette reference. Visual and commercial rights review remain open.

## E7.5.6 fitting and motion review

Use the existing adventurer silhouette. Backpacks use separate front/side and rear presentation. Recovered wardrobe studies are overlays, with direction, pose and ground contact checked in the authenticated stack. Keep clothing behind carried items where appropriate. Review boot and hem alignment during stride and arm occlusion during gestures. The fox has two walking and curled-rest sets, one per stage. Keep the hoopoe independent. Rabbit and turtle remain external concept candidates. Neither technical validation nor a preview grants commercial clearance.
