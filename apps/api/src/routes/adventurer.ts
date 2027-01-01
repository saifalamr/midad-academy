import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

// Only reviewed built-in references have frame bindings. Never infer a slot from a name.
const bindings = new Map([
  ['/game-art/v1/wardrobe-puff.webp', 'hair'],
  ['/game-art/v1/wardrobe-curls.webp', 'hair'],
  ['/game-art/v1/wardrobe-sunhat.webp', 'hat'],
  ['/game-art/v1/wardrobe-shirt.webp', 'shirt'],
  ['/game-art/v1/wardrobe-jacket.webp', 'jacket'],
  ['/game-art/v1/wardrobe-vest.webp', 'jacket'],
  ['/game-art/v1/wardrobe-tunic.webp', 'outfit'],
  ['/game-art/v1/wardrobe-green.webp', 'trousers'],
  ['/game-art/v1/wardrobe-blue.webp', 'trousers'],
  ['/game-art/v1/wardrobe-boots.webp', 'shoes'],
  ['/game-art/v1/wardrobe-shoes.webp', 'shoes'],
  ['/game-art/v1/wardrobe-pack.webp', 'pack'],
  ['/game-art/v1/wardrobe-bag.webp', 'accent'],

  ['/game-art/v1/travel-badge.webp', 'pin'],
  ['/game-art/v1/wardrobe-compass.webp', 'pin'],
  ['/game-art/v1/wardrobe-teal.webp', 'scarf'],
  ['/game-art/v1/wardrobe-gold.webp', 'scarf'],
]);
const hero = z.enum(['boy', 'girl']);
const change = z.discriminatedUnion('action', [
  z.object({ action: z.literal('choose'), hero }).strict(),
  z.object({ action: z.literal('initialize'), hero }).strict(),
  z.object({ action: z.literal('reset') }).strict(),
  z
    .object({
      action: z.literal('equip'),
      slot: z.enum([
        'pin',
        'scarf',
        'hair',
        'hat',
        'shirt',
        'jacket',
        'outfit',
        'trousers',
        'shoes',
        'pack',
        'accent',
      ]),
      itemId: z.string().cuid().nullable(),
    })
    .strict(),
]);

export function registerAdventurer(app: FastifyInstance) {
  app.get('/cosmetics/adventure', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN')
      return reply.code(403).send({ error: 'Administrator access required' });
    return {
      data: await prisma.studentCosmeticItem.findMany({
        where: { kind: 'AVATAR', imageUrl: { in: [...bindings.keys()] } },
        select: { id: true, name: true, imageUrl: true, approved: true },
        orderBy: { createdAt: 'desc' },
      }),
    };
  });
  app.route({
    method: ['GET', 'PATCH'],
    url: '/profile/adventurer',
    preHandler: [app.authenticate],
    async handler(request, reply) {
      if (request.user.role !== 'STUDENT')
        return reply.code(403).send({ error: 'Student access required' });
      const userId = request.user.id;
      const input = request.method === 'PATCH' ? change.parse(request.body) : null;
      reply.header('Cache-Control', 'private, no-store');
      if (input && request.headers['x-appearance-account'] !== userId)
        return reply.code(409).send({ error: 'Account changed' });
      const result = await prisma.$transaction(async (tx) => {
        if (input)
          await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE "userId"=${userId} FOR UPDATE`;
        const student = await tx.studentProfile.findUnique({
          where: { userId },
          select: {
            id: true,
            adventurer: true,
            cosmeticSelections: { where: { kind: 'AVATAR' }, select: { itemId: true } },
          },
        });
        if (!student) return null;
        const studentId = student.id;
        const owned = await tx.studentCosmeticOwnership.findMany({
          where: {
            studentId,
            item: { kind: 'AVATAR', approved: true, imageUrl: { in: [...bindings.keys()] } },
          },
          select: {
            adventureSlot: true,
            item: { select: { id: true, name: true, imageUrl: true } },
          },
        });
        const items = owned.map(({ item, adventureSlot }) => ({
          ...item,
          slot: bindings.get(item.imageUrl!)!,
          equipped: adventureSlot === bindings.get(item.imageUrl!),
        }));
        if (
          input?.action === 'equip' &&
          input.itemId &&
          !items.some((i) => i.id === input.itemId && i.slot === input.slot)
        )
          return null;
        // Retain legacy opted-in pins on accounts that have never used the wardrobe.
        let adventurer = student.adventurer;
        if (!adventurer && !items.some((i) => i.equipped && i.slot === 'pin')) {
          const legacy = items.find(
            (i) =>
              i.id === student.cosmeticSelections[0]?.itemId &&
              i.imageUrl === '/game-art/v1/travel-badge.webp'
          );
          if (legacy) {
            legacy.equipped = true;
            if (
              input &&
              input.action !== 'reset' &&
              (input.action !== 'equip' || input.slot !== 'pin')
            )
              await tx.studentCosmeticOwnership.update({
                where: { studentId_itemId: { studentId, itemId: legacy.id } },
                data: { adventureSlot: 'pin' },
              });
          }
        }
        if (
          input?.action === 'choose' ||
          input?.action === 'reset' ||
          (input?.action === 'initialize' && !adventurer)
        ) {
          adventurer = input.action === 'reset' ? 'boy' : input.hero;
          await tx.studentProfile.update({ where: { id: studentId }, data: { adventurer } });
        }
        if (input?.action === 'equip' || input?.action === 'reset') {
          const slot = input.action === 'equip' ? input.slot : undefined;
          const id = input.action === 'equip' ? input.itemId : null;

          if (!adventurer) {
            adventurer = 'boy';
            await tx.studentProfile.update({ where: { id: studentId }, data: { adventurer } });
          }
          const clear = !slot
            ? undefined
            : !id
              ? [slot]
              : slot === 'outfit'
                ? [slot, 'shirt', 'jacket', 'trousers']
                : ['shirt', 'jacket', 'trousers'].includes(slot)
                  ? [slot, 'outfit']
                  : [slot];
          await tx.studentCosmeticOwnership.updateMany({
            where: { studentId, adventureSlot: clear ? { in: clear } : { not: null } },
            data: { adventureSlot: null },
          });
          if (id)
            await tx.studentCosmeticOwnership.update({
              where: { studentId_itemId: { studentId, itemId: id } },
              data: { adventureSlot: slot },
            });
          for (const item of items)
            if (!clear || clear.includes(item.slot)) item.equipped = item.id === id;
        }
        return { userId, hero: adventurer, items };
      });
      if (!result) return reply.code(403).send({ error: 'Owned compatible equipment required' });
      return { data: result };
    },
  });
}
