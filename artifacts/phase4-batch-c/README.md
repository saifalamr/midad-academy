# Phase 4 Batch C visual evidence

Each `original.png` captures the unchanged supplied Stitch HTML. Each `reference.png` uses that HTML with only controlled data, labels, and UI states aligned to the implementation fixture. `implementation.png` captures the production Next.js build with matched mocked API responses. `comparison.png` places the normalized reference on the left and the implementation on the right. Captures use the same Arabic fonts, icon font, 390px or 1440px viewport, device scale 1, and fixed time of 2026-12-07 13:16 UTC. The `390-en-dark.png` images check English LTR and dark theme.

| Screen | Width | Reference/app height | Mean RGB difference, full page |
| --- | ---: | ---: | ---: |
| p5-09 handwriting | 390 | 1113/1113 | 3.8/255 |
| p5-09 handwriting | 1440 | 1024/1024 | 1.1/255 |
| p5-10 progress | 390 | 1719/1719 | 4.0/255 |
| p5-10 progress | 1440 | 1024/1024 | 2.3/255 |
| p5-11 achievements | 390 | 1675/1675 | 6.1/255 |
| p5-11 achievements | 1440 | 1024/1024 | 2.8/255 |

No capture has a broken image or horizontal overflow. Generic badge icon treatment and live metadata differ from the reference's illustrative rewards and invented thresholds. Actual achievement status, level, reward balances, skill reviews, quiz results, and handwriting submissions come from existing records. Product dependencies are recorded in `docs/product/PHASE4_STAFF_FOLLOWUPS.md`.

Final Phase 4 review: the 4px p5-11 mobile height difference is corrected; the capture is now 1675/1675px.
