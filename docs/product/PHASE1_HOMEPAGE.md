# Phase 1 homepage implementation record

Branch: `feat/phase1-homepage` from `chore/phase0-design-governance` at `07c37b14a811468ea14682b2b0b00eb2e300f3eb`.

## References and assets

- Original desktop and mobile HTML: `design/stitch/screens/public/HomepageDesktop.html` and `HomepageMobile.html` (byte-for-byte copies of the supplied text).
- The embedded 951×694 RGBA hero matches `design/stitch/ASSET_MAP.md` entry `hero_mascot_art.png`; extracted to `apps/web/public/stitch/hero_mascot_art.png`.
- The three game card URLs correspond by subject to `game_world_letters.jpg`, `game_world_stories.jpg`, and `game_world_pet.jpg`. Their external URLs returned 403, and the images displayed in chat did not provide workspace file bytes. These three runtime assets remain absent. The game cards therefore cannot pass visual acceptance yet.
- `apps/web/public/stitch/midad-logo.png` is a trimmed copy of the existing transparent repository logo. Detached scan artifact and outer whitespace were removed. The original logo image displayed in chat was not available as a file for byte-level comparison.

## Action mapping

| Designed or existing action | Current treatment | Status |
| --- | --- | --- |
| Sign in and parent registration | Existing `/login` and `/register` routes | Connected |
| Catalog discovery and enrollment | Existing live `/api/courses/catalog` through `MonthlyCatalog`; enrollment to `/academy?course=…` | Preserved and tested with mocked API responses |
| Course inquiry | Existing `courseInquiryUrl` in `MonthlyCatalog` | Preserved |
| Parent/student/teacher/admin workspace on `/` | Existing `HomeExperience` | Preserved and parent path tested |
| Placement CTA | Links to existing `/contact` information; full optional placement workflow is Phase 3 | Dependency; not accepted as a placement flow |
| Game previews | Disabled and labeled “معاينة قريباً” | Dependency; game engine and assets unavailable |
| English language toggle | Not rendered; no localized homepage implementation found | Outstanding approved requirement |
| Theme switch | Header button; mobile menu entry | Working, visual dark-mode comparison has no matching supplied reference |
| FAQ | Native expandable details | Working |
| Privacy and terms | Existing `/privacy` and `/terms` information routes | Connected |

Mockup course names, prices, trust metrics, and age claims were removed or replaced with real catalog data or factual wording. Parent dashboard figures remain inside a clearly labeled illustrative example.

## Verification and limits

- TypeScript: `npx tsc --noEmit -p apps/web/tsconfig.json` passed.
- Targeted ESLint: no errors; eight `img` optimization warnings in the converted reference component.
- Playwright: 390px and 1440px screenshots captured for both reference and implementation; reference screenshots have three broken game images and use fallback icons/fonts. The implementation likewise lacks those three images. Pixel mean RGB differences over the common full-page crop were 22.3 (desktop) and 27.4 (mobile); these figures do not establish visual acceptance because content and assets differ.
- Responsive checks at 320, 768, and 1024px: no horizontal overflow.
- Functional checks used mocked API responses: live catalog card and enrollment link, auth entry links, mobile menu, theme switch, and signed-in parent workspace path passed. Hosted behavior was not tested.
- Production build is blocked by the existing workspace dependency state: installed Next is 14.2.35 while the package requests 16.4.6, `--webpack` is rejected, and `@fontsource` packages are absent. `npm` registry lookup failed. Local visual checks used temporary untracked font CSS fallbacks in `node_modules`.

No database, infrastructure, deployment, or other application pages were changed. Phase 1 is **not ready for visual or functional acceptance** until missing assets and deferred designed actions are resolved and verification is repeated with the correct toolchain.
