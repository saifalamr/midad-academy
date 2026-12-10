# Phase 6 Batch D visual evidence and deployment follow-up

Each WebP places the unchanged Stitch HTML on the left and React on the right. Captures used identical 390×900 and 1024×900 CSS-pixel viewports, Arabic RTL, light theme, local IBM Plex Sans Arabic and Material Symbols fonts, and controlled data. Fixture ranks, items, and amounts are comparison data only; the application has no default economic thresholds, sample rewards, or sample transaction records. Mean absolute RGB difference is on a 0–255 scale. Reference and implementation main rectangles match in all eight captures, with no broken images.

| Screen | 390px | 1024px |
| --- | ---: | ---: |
| p7-13 My Inventory | [0.92, 1463/1463px](p7-13-my-inventory-390-comparison.webp) | [0.14, 1024/1024px](p7-13-my-inventory-1024-comparison.webp) |
| p7-14 Educational Ranks | [1.77, 1091/1091px](p7-14-educational-ranks-390-comparison.webp) | [0.38, 1024/1024px](p7-14-educational-ranks-1024-comparison.webp) |
| p7-15 Special Rewards | [8.62, 1024/1024px](p7-15-special-rewards-390-comparison.webp) | [3.52, 1024/1024px](p7-15-special-rewards-1024-comparison.webp) |
| p7-16 Points History | [7.76, 1024/1024px](p7-16-points-rewards-history-390-comparison.webp) | [2.99, 1024/1024px](p7-16-points-rewards-history-1024-comparison.webp) |

Remaining differences on p7-15 and p7-16 are actual award values and timestamps, explicit three-balance history display, and filters for course points and collectible items. These are functional information absent from the static reference. No unapproved sample awards or balances are persisted. Responsive checks covered 320, 390, 768, 1024, and 1440px in English LTR and dark theme; the four pages had no horizontal overflow or broken assets.

Migration `20261208100000_rewards_inventory_ranks_special` is additive and has **not been applied to hosted TEST**. It adds rank definitions, special reward definitions and unique student claims, plus owned store-item selection. Existing records remain intact. Future deployment order: back up hosted TEST; apply all pending migrations in timestamp order (Phase 6 A, B, C, then D); regenerate the Prisma client and deploy API; deploy web; configure and publish ranks and special rewards; run student acceptance. For application rollback, revert API/web while retaining additive tables and transaction history.

Authorized administrator APIs support rank and special reward configuration and student grants. Dedicated staff-facing controls remain for the admin phase. Phase 5 educational audio and gameplay acceptance remain open. No hosted database, deployment, TEST account, or course was changed.
