# Batch B visual comparison

The `original.png` images are captures of the supplied Stitch HTML. The `reference.png` images use the same HTML with only fixture text, dates, and progress normalized to the implementation's controlled API data. The `implementation.png` images are production Next.js captures with those API responses mocked. Each `comparison.png` places the normalized reference on the left and implementation on the right. All captures use device scale 1, Arabic RTL, frozen time 2026-12-07 13:16 UTC, and 390px or 1440px viewport width. The `390-en-dark.png` captures check English LTR and dark theme.

| Screen | Width | Reference/app height | Mean RGB difference, first 900px |
| --- | ---: | ---: | ---: |
| p5-05 schedule | 390 | 1247/1221 | 6.4/255 |
| p5-05 schedule | 1440 | 1024/1024 | 2.5/255 |
| p5-06 interactive lesson | 390 | 1024/1024 | 2.3/255 |
| p5-06 interactive lesson | 1440 | 1024/1024 | 0.7/255 |
| p5-07 homework center | 390 | 1257/1257 | 6.2/255 |
| p5-07 homework center | 1440 | 1024/1024 | 2.8/255 |
| p5-08 homework activity | 390 | 1425/1425 | 2.3/255 |
| p5-08 homework activity | 1440 | 1024/1024 | 1.4/255 |

The schedule's 26px mobile height difference comes from its last completed-session card. No captures show broken images or horizontal overflow. Authored Arabic course, lesson, and homework content remains in Arabic in English UI; interface labels and direction switch to English/LTR. Staff-facing authoring and review follow-ups are in `docs/product/PHASE4_STAFF_FOLLOWUPS.md`.
