# Batch D controlled visual comparisons

Original Stitch HTML was kept unchanged. `original` captures are the raw reference. `reference` captures normalize only text and reward/progress fixture values to match the implementation; `implementation` captures use the same viewport, fixture, date, and font. `comparison` files place the reference on the left and implementation on the right. The 390px English/dark captures check direction and theme; 768px and 1024px captures check additional responsive widths.

| Screen | Width | Reference/app height | Mean RGB difference /255 |
|---|---:|---:|---:|
| p5-12 profile | 390 | 1219/1219 | 3.1 |
| p5-12 profile | 1440 | 1024/1024 | 1.6 |
| p5-13 notifications | 390 | 1133/1133 | 6.1 |
| p5-13 notifications | 1440 | 1024/1024 | 2.6 |
| p5-14 celebration | 390 | 1024/1024 | 2.2 |
| p5-14 celebration | 1440 | 1024/1024 | 0.8 |

No horizontal overflow or broken image was observed. Notification metadata and icon selection are driven by real notification data, so exact pixels can vary with its authoring and age. The profile shows only owned, approved cosmetics; the locked card is disabled. Celebration uses actual recorded rewards and course completion, without a fabricated level threshold.
