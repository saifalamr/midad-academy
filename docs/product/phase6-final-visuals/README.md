# Phase 6 final visual and quality review

Every linked WebP places the Stitch reference on the left and the React screen on the right. Captures use 390×900 and 1024×900 CSS-pixel viewports, device scale 1, Arabic RTL, light mode, bundled IBM Plex Sans Arabic and Material Symbols fonts, and controlled API data. The original HTML and assets are unchanged. For p7-03, the temporary reference copy hides panels showing other mutually exclusive purchase states to compare the available-item state. Mean absolute RGB difference (MAE) is measured on the common image area, on a 0–255 scale. Heights are reference/implementation pixels.

| Screen | 390px MAE; heights | 1024px MAE; heights |
| --- | ---: | ---: |
| p7-01 Rewards Hub | [2.44; 1869/1849px](p7-01-rewards-hub-390-comparison.webp) | [2.37; 1024/1024px](p7-01-rewards-hub-1024-comparison.webp) |
| p7-02 Rewards Store | [7.48; 2829/2833px](p7-02-rewards-store-390-comparison.webp) | [4.55; 1061/1063px](p7-02-rewards-store-1024-comparison.webp) |
| p7-03 Reward Item Details | [0.27; 1024/1024px](p7-03-reward-item-details-390-comparison.webp) | [0.10; 1024/1024px](p7-03-reward-item-details-1024-comparison.webp) |
| p7-04 Purchase Celebration | [0.58; 1024/1024px](p7-04-reward-purchase-celebration-390-comparison.webp) | [0.82; 1024/1024px](p7-04-reward-purchase-celebration-1024-comparison.webp) |
| p7-05 Avatar Customization | [3.02; 1235/1235px](p7-05-avatar-customization-390-comparison.webp) | [1.03; 1024/1024px](p7-05-avatar-customization-1024-comparison.webp) |
| p7-06 Profile Customization | [5.45; 1024/1024px](p7-06-profile-customization-390-comparison.webp) | [2.04; 1024/1024px](p7-06-profile-customization-1024-comparison.webp) |
| p7-07 Virtual Pet Selection | [2.86; 2169/2169px](p7-07-virtual-pet-selection-390-comparison.webp) | [2.16; 1024/1024px](p7-07-virtual-pet-selection-1024-comparison.webp) |
| p7-08 My Virtual Pet | [9.68; 1024/1024px](p7-08-my-virtual-pet-390-comparison.webp) | [3.49; 1024/1024px](p7-08-my-virtual-pet-1024-comparison.webp) |
| p7-09 Pet Evolution | [1.99; 1133/1133px](p7-09-pet-evolution-390-comparison.webp) | [0.69; 1024/1024px](p7-09-pet-evolution-1024-comparison.webp) |
| p7-10 Evolution Celebration | [0.78; 1024/1024px](p7-10-pet-evolution-celebration-390-comparison.webp) | [1.59; 1024/1024px](p7-10-pet-evolution-celebration-1024-comparison.webp) |
| p7-11 Collectible Card Album | [1.34; 1024/1024px](p7-11-collectible-card-album-390-comparison.webp) | [0.11; 1024/1024px](p7-11-collectible-card-album-1024-comparison.webp) |
| p7-12 Collectible Card Details | [0.02; 1024/1024px](p7-12-collectible-card-details-390-comparison.webp) | [0.01; 1024/1024px](p7-12-collectible-card-details-1024-comparison.webp) |
| p7-13 My Inventory | [0.92; 1463/1463px](p7-13-my-inventory-390-comparison.webp) | [0.14; 1024/1024px](p7-13-my-inventory-1024-comparison.webp) |
| p7-14 Educational Ranks | [1.77; 1091/1091px](p7-14-educational-ranks-390-comparison.webp) | [0.38; 1024/1024px](p7-14-educational-ranks-1024-comparison.webp) |
| p7-15 Special Rewards | [1.65; 1024/1024px](p7-15-special-rewards-390-comparison.webp) | [0.12; 1024/1024px](p7-15-special-rewards-1024-comparison.webp) |
| p7-16 Points and Rewards History | [4.27; 1024/1024px](p7-16-points-rewards-history-390-comparison.webp) | [0.32; 1024/1024px](p7-16-points-rewards-history-1024-comparison.webp) |

Avoidable differences corrected in this pass: the Hub now shows configured rank, remaining XP, selected pet, and the real card-album count; the avatar preview uses the Stitch cream surface and original title spacing; profile background swatches use approved item colors; special rewards show the actual grant amount without repeating it; history shows accurate relative dates and course names while retaining exact timestamps for older records.

Remaining intentional differences: p7-02 keeps a functional All filter and omits Stitch rarity labels without approved store rarity rules. The static reference marks Avatars selected while displaying pets; the app filters truthfully. p7-05 and p7-06 show only approved/owned cosmetics, so unavailable sample chips and their colors differ. p7-08 keeps a functional pet-name editor and does not fabricate equipped accessories; its next-stage card appears only when configured. p7-15 uses actual reward names and amounts, and p7-16 adds a course-points filter and three separate balances. Sample thresholds, prices, awards, or transactions are not application defaults. The p7-01 mobile height difference is content: the reference includes sample pet progression and rank copy not guaranteed for every student.

Functional evidence: local Phase 5–6 API regression tests cover atomic balances, concurrent purchases, idempotency, refunds, equipment authorization, starter uniqueness, evolution, cards, rank calculations, special claims, ledger history, and role access. Browser checks cover root redirects for visitor/student/parent/teacher/admin; layout sweeps at 320, 390, 768, 1024, and 1440px in Arabic RTL/light and English LTR/dark; no horizontal overflow or broken original assets in verified states.

Migration review: the four Phase 6 migrations are additive and introduce no drop, delete, truncate, or destructive data rewrite. They add catalog, ownership, purchases, starter claims, pets, evolution, cards, ranks, special rewards, and selection records with unique keys, foreign keys, value checks, row-level security, and revocation of direct Data API role privileges. Student row locks, unique event source keys, and ownership checks remain in API transactions. These migrations have not been applied to hosted TEST. Before a future release, verify hosted migration history and prerequisites, back up hosted TEST, apply pending migrations in timestamp order, regenerate Prisma Client, deploy API before web, configure published content/rules, and run student acceptance. On application rollback, restore the prior API/web while retaining the additive transaction tables; database rollback would require a backed-up restore plan.

Remaining dependencies: administrator-facing configuration and refund controls, approved rank and reward settings, published pet stages/cards, verified educational audio, and Phase 5 hosted gameplay acceptance. No deployment, hosted migration, merge, or database reset was performed.

Final local verification: 13/13 targeted Phase 5–6 API tests passed, API and web TypeScript checks passed, Prisma schema validation passed, API production build passed, and web production build passed (69 static pages generated). Root redirect checks passed for visitor, student, parent, teacher, and administrator. These checks use local isolated data and are not hosted TEST acceptance.

Pending Phase 6 migrations, in order:

1. `20261207090000_rewards_store_foundation`
2. `20261207140000_rewards_pets_customization`
3. `20261207180000_pet_evolution_collectible_cards`
4. `20261208100000_rewards_inventory_ranks_special`
