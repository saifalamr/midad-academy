# Phase 1 homepage implementation record

Branch: `feat/phase1-homepage`. Stitch desktop and mobile HTML in `design/stitch/screens/public/` remain the visual reference; `design/stitch/ASSET_MAP.md` identifies the source imagery.

## Asset provenance

- The embedded 951×694 RGBA hero was extracted from the supplied Stitch HTML without changing its pixels.
- The uploaded `design/stitch/assets/game_world_{letters,stories,pet}.jpeg` files each pass image decoding at 1200×896. Their bytes are PNG despite the `.jpeg` suffix. Byte-identical copies are served from `apps/web/public/stitch/` under `.png` names, and the corresponding cards reference those paths.
- The uploaded `design/stitch/assets/2-midad-logo-c7a7d1.png` is a valid 1400×1400 RGB PNG. `apps/web/public/stitch/midad-logo.png` preserves its navy and gold artwork, crops unused canvas, and removes its white background. The resulting 1049×667 PNG is RGBA with alpha from 0 to 255 and transparent corners. Light and dark composites are in `artifacts/phase1/` for inspection.

## Behavior and remaining dependencies

- Sign in, parent registration, course inquiry, live catalog discovery and enrollment, FAQ, theme switch, and the existing parent/student/teacher/admin homepage routing are preserved.
- Mock course cards and unverified trust metrics in the Stitch HTML are replaced with live catalog data and factual copy. The empty catalog state is shown when the API supplies no courses. Parent dashboard figures are explicitly labeled as an illustrative example.
- The placement CTA leads to existing contact information. An operational placement workflow depends on Phase 3.
- Game preview actions remain visibly unavailable until the game experience is implemented in Phase 9. The original artwork is present.
- An English homepage toggle is deferred until approved localization copy and behavior exist. No nonfunctional language switch is shown.

## Verification

- `npm ci` with a writable temporary cache restored the lockfile dependencies, including Next 16.4.6 and the bundled IBM Plex Arabic fonts. `npm run build --workspace @arabic-platform/web` passed, including TypeScript and static page generation.
- Complete Stitch reference and implementation captures at 1440px and 390px are in `artifacts/phase1/`. The local reference render uses the unchanged HTML with local Tailwind, image, and icon font resources so external CDN availability does not affect the comparison. Both renders load the hero and all three game scenes.
- The hero, benefit cards, game artwork, parent illustration, FAQ, and call to action match the supplied layout in their respective sections. Page heights differ because the implementation shows live catalog state, omits unverified metrics, and uses a functional footer. The desktop and mobile overlay images in `artifacts/phase1/` show the comparison across the common page height.
- Browser checks at 320, 390, 768, 1024, and 1440px found no horizontal overflow or broken images. Mobile menu, mobile section navigation, dark theme, and auth entry links passed. Live backend behavior still needs staging verification with real API data and credentials.

No database, infrastructure, deployment configuration, or unrelated page was changed. Phase 1 homepage is ready for review; placement, game previews, and English localization remain dependent on their approved later phases.
