# Phase 6 Batch A visual and implementation evidence

The original Stitch page is on the left and the React page on the right in each WebP. Captures use 390×900 and 1024×900 CSS-pixel viewports, device scale 1, Arabic RTL, the same local IBM Plex Sans Arabic and Material Symbols fonts, and controlled store/student data. The reference item-details page includes sample panels for *other* states; those panels were omitted only from its temporary comparison copy to match the available-item state. Original HTML files were not changed. Mean absolute RGB pixel difference is measured on a 0–255 scale.

| Screen | 390px | 1024px |
| --- | ---: | ---: |
| p7-01 Rewards Hub | [8.48, 1869/1819px](p7-01-rewards-hub-390-comparison.webp) | [2.76, 1024/1024px](p7-01-rewards-hub-1024-comparison.webp) |
| p7-02 Rewards Store | [7.48, 2829/2833px](p7-02-rewards-store-390-comparison.webp) | [4.56, 1061/1063px](p7-02-rewards-store-1024-comparison.webp) |
| p7-03 Item Details | [0.27, 1024/1024px](p7-03-reward-item-details-390-comparison.webp) | [0.10, 1024/1024px](p7-03-reward-item-details-1024-comparison.webp) |
| p7-04 Purchase Celebration | [0.58, 1024/1024px](p7-04-reward-purchase-celebration-390-comparison.webp) | [0.82, 1024/1024px](p7-04-reward-purchase-celebration-1024-comparison.webp) |

The hub differs where the sample shows an invented rank threshold and pet evolution progress; the implementation shows honest unconfigured states and links to existing progress/store pages. The store differs in its functional All filter, real ownership/level states, and omission of sample rarity labels, which have no approved rules. The locked parrot reflects a configured allowed-level list, not a hardcoded level 5. No sample prices, balances, or rewards were seeded into production data.

API verification: concurrent purchases of two items with only enough coins for one produce one success and one conflict; repeating a request key returns the same purchase; duplicate ownership, cross-student purchase reads, unapproved level access, and non-admin refunds are rejected. An authorized refund restores coins once, removes purchased ownership and cosmetic selection, and retains debit/refund history. Three targeted security/economy checks passed including direct Data API table access restrictions. Browser checks confirmed root routing for visitor/student/parent/teacher/admin and no horizontal overflow at 320, 390, 768, 1024, or 1440px in Arabic light and English dark.

The additive migration `20261207090000_rewards_store_foundation` is **not applied to hosted TEST**. Before a future deployment, verify hosted migration history and back up the database, apply unapplied Phase 3–5 prerequisites and this migration in order, deploy API with regenerated Prisma client, then web, and configure approved catalog items/prices and verified source rewards. On rollback, revert application versions and retain the additive tables, ledger, purchases, and ownership records. No hosted records were changed here.

Staff-facing catalog, price, allowed-level, refund, and audit controls remain for the administrator phase; this batch provides administrator-authenticated APIs. Starter pet selection, pet evolution, collectible acquisition through achievements/grants, educational ranks, and full student inventory presentation belong to later approved Phase 6 batches. Phase 5 pronunciation audio and gameplay acceptance remain outstanding.
