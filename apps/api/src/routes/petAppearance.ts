import type { Prisma } from '@prisma/client';

export const cub = '/game-art/pets/fox-0.webp';
export const adult = '/game-art/pets/fox-5.webp';
export const ornaments = [
  '/game-art/v1/travel-badge.webp',
  '/game-art/v1/wardrobe-compass.webp',
  '/game-art/v1/wardrobe-teal.webp',
  '/game-art/v1/wardrobe-gold.webp',
];
export function fits(url: string, art: string | null) {
  return (
    !!art &&
    ornaments.includes(art) &&
    (url === cub ||
      (url === adult && !art.includes('wardrobe-teal')) ||
      (url === '/stitch/pet_fox_companion.png' && art.endsWith('badge.webp')))
  );
}
export const earnedArt = {
  evolutions: { select: { toStage: true, stage: { select: { imageUrl: true } } } },
} as const;
export function appearance(p: {
  stage: number;
  definition: { imageUrl: string };
  evolutions: { toStage: number; stage: { imageUrl: string } }[];
}) {
  return p.evolutions.find((e) => e.toStage === p.stage)?.stage.imageUrl ?? p.definition.imageUrl;
}
export async function accessories(
  tx: Prisma.TransactionClient,
  studentId: string,
  url: string,
  onlySelected = false
) {
  const selection = await tx.studentStoreSelection.findUnique({
    where: { studentId_kind: { studentId, kind: 'PET_ACCESSORY' } },
  });
  if (onlySelected && !selection) return [];
  const items = await tx.studentStoreOwnership.findMany({
    where: {
      studentId,
      itemId: onlySelected ? selection?.itemId : undefined,
      item: { kind: 'PET_ACCESSORY' },
    },
    select: { item: { select: { id: true, name: true, imageUrl: true } } },
  });
  return items.map(({ item }) => ({
    ...item,
    compatible: fits(url, item.imageUrl),
    selected: selection?.itemId === item.id,
    equipped: selection?.itemId === item.id && fits(url, item.imageUrl),
  }));
}
