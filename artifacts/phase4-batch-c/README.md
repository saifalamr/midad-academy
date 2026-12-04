# Phase 4 Batch C visual evidence

Each `original.png` captures the unchanged supplied Stitch HTML. Each `reference.png` uses that HTML with only controlled data, labels, and UI states aligned to the implementation fixture. `implementation.png` captures the production Next.js build with matched mocked API responses. `comparison.png` places the normalized reference on the left and the implementation on the right. Captures use the same Arabic fonts, icon font, 390px or 1440px viewport, device scale 1, and fixed time of 2026-12-07 13:16 UTC. The `390-en-dark.png` images check English LTR and dark theme.

| Screen | Width | Reference/app height | Mean RGB difference, first 900px |
| --- | ---: | ---: | ---: |
| p5-09 handwriting | 390 | 1113/1113 | 4.3/255 |
| p5-09 handwriting | 1440 | 1024/1024 | 1.2/255 |
| p5-10 progress | 390 | 1719/1719 | 3.7/255 |
| p5-10 progress | 1440 | 1024/1024 | 2.7/255 |
| p5-11 achievements | 390 | 1675/1671 | 6.3/255 |
| p5-11 achievements | 1440 | 1024/1024 | 3.2/255 |

No capture has a broken image or horizontal overflow. The achievements mobile comparison retains a 4px height difference; generic badge icon treatment and live metadata differ from the reference's illustrative rewards and invented thresholds. Actual achievement status, level, reward balances, skill reviews, quiz results, and handwriting submissions come from existing records. Product dependencies and the Batch B mobile schedule discrepancy are recorded in `docs/product/PHASE4_STAFF_FOLLOWUPS.md`.
