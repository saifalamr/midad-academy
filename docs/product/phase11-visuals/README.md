# Phase 11 shared-state visual comparison

The `p12-01`–`p12-05` reference PNGs capture the original Stitch HTML unchanged. Matching `implementation` PNGs capture the corresponding production component or state at the same 390px/1024px viewport, with local IBM Plex Sans Arabic, Outfit, and Material Symbols fonts. `measurements.json` contains viewport overflow, card widths, direction, and theme. `responsive.json` covers five system routes × five widths (320, 390, 768, 1024, 1440) × Arabic/English × light/dark: **100 checks, zero failures**.

| Reference | Implemented state shown | 390px reference / implementation card width | 390px implementation overflow | Remaining intentional difference |
|---|---|---:|---:|---|
| p12-01 | Real application loading | 350 / 350px | 0px | The reference sheet also displays offline, skeleton, empty, error, and success examples simultaneously. |
| p12-02 | Live shared notice dialog | 350 / 350px | 0px | The sheet shows sample appointment actions and validation fields. The production dialog presents actual messages; the original sheet itself overflows 101px at 390px. |
| p12-03 | Forbidden state | 350 / 350px | 0px | The sheet also shows sample search, expired subscription, and locked progress. No fictional 80% progress is displayed. |
| p12-04 | 404 state | 350 / 350px | 0px | The sheet places 404, 500, and maintenance cards together. Production shows one state and omits the fictional maintenance ETA. |
| p12-05 | English LTR dark forbidden state | 350 / 350px | 0px | The sheet includes a sample live lesson and timetable. Production uses verified lesson records in the role screens. |

At 1024px, reference cards range from 304px (three-column sheet) to 468px (two-column sheet), while the standalone implementation cards are 390–440px. Full-page RGB differences would measure gallery composition and intentional sample-data omissions rather than the corresponding product state, so a pixel-parity score is not claimed. Compare the card styling, type, icons, spacing, and responsive overflow in the paired images.
