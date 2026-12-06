# Phase 6 Batch B visual and implementation evidence

Each WebP shows the unchanged Stitch HTML on the left and the React implementation on the right. Captures use Arabic RTL, light theme, bundled IBM Plex Sans Arabic and Material Symbols fonts, and identical 390×900 or 1024×900 viewports. Mock API responses align the student, owned cosmetics, balance, pet images, and educational progress with the references where approved data exists. Mean absolute RGB difference is measured on a 0–255 scale over the common image height. Reference sample labels and locked cards that imply unapproved ownership or progression rules were retained only on the reference side; they explain much of the difference.

| Screen | 390px difference; heights | 1024px difference; heights |
| --- | ---: | ---: |
| p7-05 Avatar Customization | [14.05; 1235/1223px](p7-05-avatar-customization-390-comparison.webp) | [6.40; 1024/1024px](p7-05-avatar-customization-1024-comparison.webp) |
| p7-06 Profile Customization | [7.01; 1024/1024px](p7-06-profile-customization-390-comparison.webp) | [2.64; 1024/1024px](p7-06-profile-customization-1024-comparison.webp) |
| p7-07 Virtual Pet Selection | [2.86; 2169/2169px](p7-07-virtual-pet-selection-390-comparison.webp) | [2.16; 1024/1024px](p7-07-virtual-pet-selection-1024-comparison.webp) |
| p7-08 My Virtual Pet | [8.33; 1024/1024px](p7-08-my-virtual-pet-390-comparison.webp) | [3.29; 1024/1024px](p7-08-my-virtual-pet-1024-comparison.webp) |

The avatar grid shows approved owned cosmetics plus published store cosmetics as locked links; only owned cosmetics can be equipped. The profile controls show only approved, owned cosmetics. The reference's invented name effects, badges, and decorations cannot be equipped. The pet screens show actual published pet catalog data, ownership, coin prices, completed lessons, achievements, and XP. The reference's fixed evolution threshold and level gate are omitted until administrators configure rules in Batch C. The pet name editor adds a small control panel absent from the static reference. No sample reward amounts or progress were inserted into production data.

The additive migration `20261207140000_rewards_pets_customization` is pending; it adds cosmetic kinds and color, pet definitions, owned pets, starter-claim records, interactions, and row security. Existing records stay intact. For future deployment, back up hosted TEST, apply pending migrations in timestamp order, regenerate and deploy the API Prisma client/API, then deploy web. Keep additive data on application rollback. Configure and publish approved starter pets, optional priced store links, and cosmetics before functional student acceptance. No hosted migration or deployment occurred in this batch.

Targeted API tests passed 4/4 across Batch A and B. Browser checks covered 320, 390, 768, 1024, and 1440px in English dark mode with no horizontal overflow or broken images; mocked controls submitted cosmetic saves, pet interactions, and name changes.
