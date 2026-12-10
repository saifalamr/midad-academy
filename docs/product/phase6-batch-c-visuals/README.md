# Phase 6 Batch C evidence and follow-ups

Each WebP places unchanged Stitch HTML on the left and React on the right. Captures used identical 390×900 and 1024×900 CSS-pixel viewports, Arabic RTL, light theme, local IBM Plex Sans Arabic and Material Symbols fonts, and controlled data. The fixtures reproduce Stitch's sample stages, card art, and presentation state solely for comparison; no sample thresholds, prices, or rewards were written to application data. Mean absolute RGB difference is on a 0–255 scale.

| Screen | 390px | 1024px |
| --- | ---: | ---: |
| p7-09 Pet Evolution | [1.99, 1133/1133px](p7-09-pet-evolution-390-comparison.webp) | [0.69, 1024/1024px](p7-09-pet-evolution-1024-comparison.webp) |
| p7-10 Evolution Celebration | [0.78, 1024/1024px](p7-10-pet-evolution-celebration-390-comparison.webp) | [1.59, 1024/1024px](p7-10-pet-evolution-celebration-1024-comparison.webp) |
| p7-11 Card Album | [1.34, 1024/1024px](p7-11-collectible-card-album-390-comparison.webp) | [0.11, 1024/1024px](p7-11-collectible-card-album-1024-comparison.webp) |
| p7-12 Card Details | [0.02, 1024/1024px](p7-12-collectible-card-details-390-comparison.webp) | [0.01, 1024/1024px](p7-12-collectible-card-details-1024-comparison.webp) |

Remaining content differences are intentional: an unowned card hides its artwork and name in the album; the detail screen only offers audio when an administrator has verified a recording; evolution rewards and stages appear only when configured and earned. The reference's sample 1,500 XP, 10 lessons, and 50 coins are not defaults. Evolution celebrations read the stored event and never issue rewards on revisit.

Migration `20261207180000_pet_evolution_collectible_cards` is additive and **not applied to hosted TEST**. It adds pet stage configuration, permanent evolution events, collectible card catalog and ownership, constraints, and row security. Existing pet, card store, reward, student, and course records remain intact. Future deployment order: back up hosted TEST; verify and apply pending migrations in timestamp order (including Phase 6 Batch A `20261207090000_rewards_store_foundation` and Batch B `20261207140000_rewards_pets_customization` if absent); regenerate Prisma client and deploy API; deploy web; configure and publish stages/cards; then run student acceptance. On application rollback, revert API/web versions while retaining the additive tables and transaction history.

Administrator-authenticated configuration APIs exist for stages, cards, verified card audio metadata, and card grants. Dedicated staff-facing controls remain for the future admin phase. The existing asset set contains no verified card pronunciation audio, so the card audio action appears only after an administrator supplies and verifies a real recording. Phase 5 pronunciation audio and gameplay acceptance remain open. No hosted data, deployment, or TEST account was changed.
