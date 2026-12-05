# Phase 4 Batch A visual comparison

The `*-original.png` files capture the unchanged Stitch HTML. The `*-reference.png` files capture that HTML after temporary in-browser substitution of sample text and states to match the controlled implementation fixture; no source HTML was edited. The `*-implementation.png` files use the same viewport, Arabic locale, light theme, images, and bundled IBM Plex Sans Arabic font. The `*-comparison.png` files place reference on the left and implementation on the right.

The fixture uses student Zaid, 340 coins, 1,240 lifetime XP, three enrolled courses, two completed lessons of four in the reading course, one live session, one published achievement, and a locked fourth reading lesson. Course progress and rewards shown in the application come from the fixture API responses; no reward or progression rule was added to the application for these captures. The original's sample Game City, homework, and unit states were replaced in the temporary reference DOM with the application's supported states. The reference substitution is recorded in [`scripts/visual/phase4-a-reference-normalization.cjs`](../../scripts/visual/phase4-a-reference-normalization.cjs). All pages were captured at 390, 768, 1024, and 1440px with 900px viewport height and full-page screenshots.

Mean absolute RGB pixel difference, as a percentage of the 0–255 channel range:

| Screen | 390px | 768px | 1024px | 1440px |
| --- | ---: | ---: | ---: | ---: |
| Student Home | 0.056% | 0.057% | 6.749% | 0.203% |
| Learning Journey | 0.072% | 0.083% | 5.649% | 0.174% |
| My Courses | 0.086% | 0.114% | 6.033% | 0.182% |
| Course Workspace | 0.016% | 0.008% | 0.047% | 0.033% |

At exactly 1024px, the original Stitch header on the first three pages creates a 1089px document width. The application instead keeps the document at 1024px, so those three full-page comparisons retain a horizontal layout difference. The implementation had no horizontal overflow or page errors at any captured width. Small residual differences elsewhere are rasterization and controlled reference text/state details; all compared pages have the same full-page height. The `*-en-dark.png` captures check English LTR and dark mode at 390px and 1440px; all four routes were also smoke checked at 1024px with no horizontal overflow or page errors.
