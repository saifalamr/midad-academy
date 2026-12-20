# Phase 10 Batch D visual comparison

Source HTML remains unchanged. The paired PNG files show each p11-23–p11-26 screen at 390×1024 and 1024×1024. `measurements.json` contains the raw geometry and pixel measurements. The implementation used a controlled, API-mocked finance fixture. The Stitch pages retain their static financial examples, so mean pixel differences include text and record-count differences and are not a pixel-parity claim.

| Screen | 390px MAE /255 | 1024px MAE /255 |
| --- | ---: | ---: |
| Financial dashboard | 9.43 | 4.68 |
| Payments and invoices | 7.53 | 4.08 |
| Subscriptions | 7.33 | 4.22 |
| Discounts and coupons | 7.39 | 6.48 |

All eight pairs have the same heading Y (89px) and main width as the reference. The implementation has zero page-level horizontal overflow at 320, 390, 1024, and 1440px. The payment and coupon tables scroll within their cards on narrow screens. Browser runs reported no page errors. Currency figures, invoices, discounts, subscriptions, and collection rates from Stitch are sample content; the application displays only database records. There is no inferred ARR, sibling discount, tax, or automatic renewal rate.

**Known deviations:** The financial dashboard uses verified revenue and payment counts in place of unsupported ARR and collection-rate examples. The subscription grid has one actual configured course in the controlled fixture instead of three static cards. The coupon table omits the sample automatic sibling discount because its rules are unapproved. Reference and implementation fixture text therefore differ; these are functional data differences. Header action and navigation geometry now follow the Stitch structure.

Browser verification used mocked API records and cannot prove payment provider behavior or hosted database reporting. API tests cover authorization, MFA, verified totals, coupon validation, and audit. No real charges were initiated.
