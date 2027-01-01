import type { Prisma } from '@prisma/client';

export const cub = '/game-art/pets/fox-0.webp';
export const adult = '/game-art/pets/fox-5.webp';
export const ornaments = [
  '/game-art/v1/travel-badge.webp',
  '/game-art/v1/wardrobe-compass.webp',
  '/game-art/v1/wardrobe-teal.webp',
  '/game-art/v1/wardrobe-gold.webp',
];
export function petSlot(art: string | null) {
  return art === ornaments[2] || art === ornaments[3] ? 'collar' : 'badge';
}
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

  const items = await tx.studentStoreOwnership.findMany({
    where: {
      studentId,
      OR: onlySelected
        ? [{ petSlot: 'collar' }, ...(selection ? [{ itemId: selection.itemId }] : [])]
        : undefined,
      item: { kind: 'PET_ACCESSORY' },
    },
    select: { petSlot: true, item: { select: { id: true, name: true, imageUrl: true } } },
  });
  return items.map(({ item, petSlot: stored }) => ({
    slot: petSlot(item.imageUrl),
    ...item,
    compatible: fits(url, item.imageUrl),
    selected: selection?.itemId === item.id || stored === petSlot(item.imageUrl),
    equipped:
      (selection?.itemId === item.id || stored === petSlot(item.imageUrl)) &&
      fits(url, item.imageUrl),
  }));
}
