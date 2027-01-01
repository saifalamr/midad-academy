import { clearDisplay, roomSlot } from './privateRoom';
import type { Prisma } from '@prisma/client';
import { ornaments, appearance, earnedArt, fits } from './petAppearance';
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

const id = z.string().cuid();
const purchaseIdSchema = z.string().uuid();
const kind = z.enum([
  'AVATAR',
  'FRAME',
  'TITLE',
  'BACKGROUND',
  'NAME_EFFECT',
  'CELEBRATION',
  'PET',
  'PET_ACCESSORY',
  'CARD',
]);
const mediaUrl = z
  .string()
  .max(2048)
  .refine(
    (url) => url.startsWith('https://') || url.startsWith('/stitch/') || !!roomSlot(url) || ornaments.includes(url)
  );
const itemInput = z
  .object({
    kind,
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(1500),
    imageUrl: mediaUrl.nullable().optional(),
    priceCoins: z.number().int().positive().max(1_000_000).nullable(),
    published: z.boolean(),
    cosmeticItemId: id.nullable().optional(),
    allowedLevels: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  })
  .strict();
const purchaseInput = z
  .object({
    expectedVersion: z.string().datetime().optional(),
    itemId: id,
    idempotencyKey: z.string().uuid(),
  })
  .strict();
class StoreError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}
const isCosmetic = (value: string) =>
  ['AVATAR', 'FRAME', 'TITLE', 'BACKGROUND', 'NAME_EFFECT'].includes(value);

const delivery = {
  cosmeticItem: true,
  petDefinition: true,
  collectibleCard: true,
} as const;
type Product = Prisma.RewardStoreItemGetPayload<{ include: typeof delivery }>;
function deliverable(item: Product) {
  if (!item.priceCoins || item.priceCoins < 1) return false;
  if (isCosmetic(item.kind))
    return (
      item.cosmeticItem?.approved &&
      item.cosmeticItem.kind === item.kind &&
      (item.kind !== 'AVATAR' || !!item.cosmeticItem.imageUrl)
    );
  if (item.cosmeticItemId) return false;
  switch (item.kind) {
    case 'PET':
      return item.petDefinition?.published && !!item.petDefinition.imageUrl;
    case 'CARD':
      return item.collectibleCard?.published && !!item.collectibleCard.imageUrl;
    case 'PET_ACCESSORY':
      return !!item.imageUrl && ornaments.includes(item.imageUrl);
    case 'CELEBRATION':
      return true;
    default:
      return false;
  }
}
async function lockDelivery(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "PetDefinition" WHERE "storeItemId"=${id} FOR SHARE`;
  await tx.$queryRaw`SELECT id FROM "CollectibleCard" WHERE "storeItemId"=${id} FOR SHARE`;
  await tx.$queryRaw`SELECT id FROM "StudentCosmeticItem" WHERE id=(SELECT "cosmeticItemId" FROM "RewardStoreItem" WHERE id=${id}) FOR SHARE`;
}
async function linkedOwnership(studentId: string) {
  const [pets, cards] = await Promise.all([
    prisma.studentPet.findMany({
      where: { studentId, revokedAt: null },
      select: {
        definition: { select: { storeItemId: true, imageUrl: true } },
        stage: true,
        ...earnedArt,
      },
    }),
    prisma.studentCollectibleCard.findMany({
      where: { studentId, revokedAt: null },
      select: { card: { select: { storeItemId: true } } },
    }),
  ]);
  return {
    ids: new Set([
      ...pets.map((p) => p.definition.storeItemId),
      ...cards.map((c) => c.card.storeItemId),
    ]),
    art: pets.map(appearance),
  };
}
function present(
  item: Product,
  owned: boolean,
  linked: Awaited<ReturnType<typeof linkedOwnership>>,
  level: string
) {
  const linkedKind = item.kind === 'PET' || item.kind === 'CARD';
  const delivered = linkedKind ? linked.ids.has(item.id) : owned;
  const incompatible =
    item.kind === 'PET_ACCESSORY' && !linked.art.some((src) => fits(src, item.imageUrl));
  return {
    ...item,
    incompatible,
    petDefinition: undefined,
    collectibleCard: undefined,
    cosmeticItem: undefined,
    roomSlot:item.kind==='BACKGROUND'?roomSlot(item.cosmeticItem?.imageUrl??null):undefined,
    imageUrl:
      item.imageUrl ??
      item.petDefinition?.imageUrl ??
      item.collectibleCard?.imageUrl ??
      item.cosmeticItem?.imageUrl,
    owned: delivered,
    locked:
      incompatible ||
      (!delivered && owned) ||
      (item.allowedLevels.length > 0 && !item.allowedLevels.includes(level)),
  };
}
export async function rewardStoreRoutes(app: FastifyInstance) {
  async function studentId(userId: string) {
    return (await prisma.studentProfile.findUnique({ where: { userId }, select: { id: true } }))
      ?.id;
  }
  async function studentAccess(
    request: { user: { id: string; role: string } },
    reply: { code: (status: number) => { send: (value: object) => unknown } }
  ) {
    if (request.user.role !== 'STUDENT') {
      reply.code(403).send({ error: 'Student access required' });
      return null;
    }
    const student = await studentId(request.user.id);
    if (!student) {
      reply.code(404).send({ error: 'Student profile not found' });
      return null;
    }
    return student;
  }
  app.get('/hub', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentAccess(request, reply);
    if (!student) return;
    const [profile, totals, owned, cosmeticOwned, selectedAvatar, history] = await Promise.all([
      prisma.studentProfile.findUniqueOrThrow({
        where: { id: student },
        select: {
          totalPoints: true,
          level: true,
          user: { select: { name: true, avatarUrl: true } },
        },
      }),
      prisma.studentRewardEvent.aggregate({
        where: { studentId: student },
        _sum: { coins: true, coursePoints: true },
      }),
      prisma.studentStoreOwnership.findMany({
        where: { studentId: student },
        include: { item: true },
        orderBy: { acquiredAt: 'desc' },
        take: 20,
      }),
      prisma.studentCosmeticOwnership.findMany({
        where: { studentId: student, item: { approved: true } },
        include: { item: true },
        orderBy: { grantedAt: 'desc' },
        take: 20,
      }),
      prisma.studentCosmeticSelection.findUnique({
        where: { studentId_kind: { studentId: student, kind: 'AVATAR' } },
        select: { item: { select: { approved: true, imageUrl: true } } },
      }),
      prisma.studentRewardEvent.findMany({
        where: { studentId: student },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);
    const linkedCosmetics = new Set(
      owned.map((entry) => entry.item.cosmeticItemId).filter(Boolean)
    );
    const collection = [
      ...owned,
      ...cosmeticOwned
        .filter((entry) => !linkedCosmetics.has(entry.itemId))
        .map((entry) => ({
          item: {
            id: entry.item.id,
            kind: entry.item.kind,
            name: entry.item.name,
            imageUrl: entry.item.imageUrl,
          },
          acquiredAt: entry.grantedAt,
        })),
    ].sort((a, b) => b.acquiredAt.getTime() - a.acquiredAt.getTime());
    return {
      data: {
        student: {
          name: profile.user.name,
          avatarUrl:
            (selectedAvatar?.item.approved && selectedAvatar.item.imageUrl) ||
            profile.user.avatarUrl,
          level: profile.level,
        },
        balances: {
          lifetimeXp: profile.totalPoints,
          coins: totals._sum.coins ?? 0,
          coursePoints: totals._sum.coursePoints ?? 0,
        },
        owned: collection,
        history,
      },
    };
  });
  app.get('/items', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentAccess(request, reply);
    if (!student) return;
    const [items, owned, cosmeticOwned, totals] = await Promise.all([
      prisma.rewardStoreItem.findMany({
        include: delivery,
        where: { published: true, priceCoins: { not: null } },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.studentStoreOwnership.findMany({
        where: { studentId: student },
        select: { itemId: true },
      }),
      prisma.studentCosmeticOwnership.findMany({
        where: { studentId: student, item: { approved: true } },
        select: { itemId: true },
      }),
      prisma.studentRewardEvent.aggregate({ where: { studentId: student }, _sum: { coins: true } }),
    ]);
    const level = (
      await prisma.studentProfile.findUniqueOrThrow({
        where: { id: student },
        select: { level: true },
      })
    ).level;
    const ownedIds = new Set(owned.map((entry) => entry.itemId));
    const cosmeticIds = new Set(cosmeticOwned.map((entry) => entry.itemId));
    const linked = await linkedOwnership(student);
    return {
      data: {
        balance: totals._sum.coins ?? 0,
        items: items
          .filter(deliverable)
          .map((item) =>
            present(
              item,
              ownedIds.has(item.id) ||
                Boolean(item.cosmeticItemId && cosmeticIds.has(item.cosmeticItemId)),
              linked,
              level
            )
          ),
        ownedCount:
          owned.length +
          cosmeticOwned.filter(
            (entry) =>
              !items.some((item) => ownedIds.has(item.id) && item.cosmeticItemId === entry.itemId)
          ).length,
      },
    };
  });
  app.get<{ Params: { itemId: string } }>(
    '/items/:itemId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const student = await studentAccess(request, reply);
      if (!student) return;
      const itemId = id.parse(request.params.itemId);
      const [item, owned, totals] = await Promise.all([
        prisma.rewardStoreItem.findFirst({
          include: delivery,
          where: { id: itemId, published: true, priceCoins: { not: null } },
        }),
        prisma.studentStoreOwnership.findUnique({
          where: { studentId_itemId: { studentId: student, itemId } },
        }),
        prisma.studentRewardEvent.aggregate({
          where: { studentId: student },
          _sum: { coins: true },
        }),
      ]);
      if (!item || !deliverable(item))
        return reply.code(404).send({ error: 'Store item not found' });
      const level = (
        await prisma.studentProfile.findUniqueOrThrow({
          where: { id: student },
          select: { level: true },
        })
      ).level;
      const cosmeticOwned = item.cosmeticItemId
        ? await prisma.studentCosmeticOwnership.findUnique({
            where: { studentId_itemId: { studentId: student, itemId: item.cosmeticItemId } },
          })
        : null;
      return {
        data: {
          item: present(
            item,
            Boolean(owned || cosmeticOwned),
            await linkedOwnership(student),
            level
          ),
          balance: totals._sum.coins ?? 0,
        },
      };
    }
  );
  app.get<{ Params: { purchaseId: string } }>(
    '/purchases/:purchaseId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const student = await studentAccess(request, reply);
      if (!student) return;
      const purchase = await prisma.studentStorePurchase.findFirst({
        where: { id: purchaseIdSchema.parse(request.params.purchaseId), studentId: student },
        include: { item: true },
      });
      if (!purchase) return reply.code(404).send({ error: 'Purchase not found' });
      return { data: purchase };
    }
  );
  app.get('/history', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentAccess(request, reply);
    if (!student) return;
    const [rewards, legacyPoints] = await Promise.all([
      prisma.studentRewardEvent.findMany({ where: { studentId: student } }),
      prisma.pointTransaction.findMany({ where: { studentId: student } }),
    ]);
    return {
      data: [
        ...rewards,
        ...legacyPoints.map((event) => ({
          id: event.id,
          studentId: student,
          courseId: null,
          event: event.event,
          sourceKey: event.eventKey,
          xp: event.points,
          coins: 0,
          coursePoints: 0,
          createdAt: event.createdAt,
          legacy: true,
        })),
      ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    };
  });
  app.post('/purchases', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentAccess(request, reply);
    if (!student) return;
    const body = purchaseInput.parse(request.body);
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${student} FOR UPDATE`;
        const previous = await tx.studentStorePurchase.findUnique({
          where: {
            studentId_idempotencyKey: { studentId: student, idempotencyKey: body.idempotencyKey },
          },
          include: { item: true },
        });
        if (previous) {
          if (previous.refundedAt) throw new StoreError(409, 'Purchase already refunded');
          if (previous.itemId !== body.itemId)
            throw new StoreError(409, 'Idempotency key belongs to another item');
          return previous;
        }
        await tx.$queryRaw`SELECT id FROM "RewardStoreItem" WHERE id = ${body.itemId} FOR SHARE`;
        await lockDelivery(tx, body.itemId);
        const item = await tx.rewardStoreItem.findFirst({
          where: { id: body.itemId, published: true, priceCoins: { gt: 0 } },
          include: delivery,
        });
        if (item && body.expectedVersion && body.expectedVersion !== item.updatedAt.toISOString())
          throw new StoreError(409, 'Store item changed. Refresh and confirm again');
        if (!item || !item.priceCoins) throw new StoreError(404, 'Store item not available');
        const level = (
          await tx.studentProfile.findUniqueOrThrow({
            where: { id: student },
            select: { level: true },
          })
        ).level;
        if (item.allowedLevels.length && !item.allowedLevels.includes(level))
          throw new StoreError(403, 'Approved level required');
        if (
          await tx.studentStoreOwnership.findUnique({
            where: { studentId_itemId: { studentId: student, itemId: item.id } },
          })
        )
          throw new StoreError(409, 'Item already owned');
        if (
          item.cosmeticItemId &&
          (await tx.studentCosmeticOwnership.findUnique({
            where: { studentId_itemId: { studentId: student, itemId: item.cosmeticItemId } },
          }))
        )
          throw new StoreError(409, 'Cosmetic already owned');
        if (
          isCosmetic(item.kind) &&
          (!item.cosmeticItem?.approved || item.cosmeticItem.kind !== item.kind)
        )
          throw new StoreError(409, 'Approved cosmetic required');
        if (!deliverable(item)) throw new StoreError(409, 'No compatible published delivery');
        if (item.kind === 'PET_ACCESSORY') {
          const pets = await tx.studentPet.findMany({
            where: { studentId: student, revokedAt: null },
            select: { stage: true, definition: { select: { imageUrl: true } }, ...earnedArt },
          });
          if (!pets.some((p) => fits(appearance(p), item.imageUrl)))
            throw new StoreError(409, 'No compatible owned pet');
        }
        const totals = await tx.studentRewardEvent.aggregate({
          where: { studentId: student },
          _sum: { coins: true },
        });
        if ((totals._sum.coins ?? 0) < item.priceCoins)
          throw new StoreError(409, 'Insufficient coins');
        const purchaseId = randomUUID();
        const debit = await tx.studentRewardEvent.create({
          data: {
            studentId: student,
            event: 'store_purchase',
            sourceKey: `store_purchase:${purchaseId}`,
            coins: -item.priceCoins,
          },
        });
        const purchase = await tx.studentStorePurchase.create({
          data: {
            id: purchaseId,
            studentId: student,
            itemId: item.id,
            idempotencyKey: body.idempotencyKey,
            priceCoins: item.priceCoins,
            debitEventId: debit.id,
          },
          include: { item: true },
        });
        await tx.studentStoreOwnership.create({
          data: { studentId: student, itemId: item.id, purchaseId },
        });
        if (item.cosmeticItemId)
          await tx.studentCosmeticOwnership.create({
            data: { studentId: student, itemId: item.cosmeticItemId },
          });
        if (item.kind === 'PET') {
          const definition = item.petDefinition;
          if (!definition?.published)
            throw new StoreError(409, 'Published pet definition required');
          const existingPet = await tx.studentPet.findUnique({
            where: { studentId_definitionId: { studentId: student, definitionId: definition.id } },
          });
          if (existingPet && !existingPet.revokedAt) throw new StoreError(409, 'Pet already owned');
          await tx.studentPet.upsert({
            where: { studentId_definitionId: { studentId: student, definitionId: definition.id } },
            create: {
              studentId: student,
              definitionId: definition.id,
              source: 'PURCHASE',
              purchaseId,
              name: definition.name,
            },
            update: { source: 'PURCHASE', purchaseId, revokedAt: null },
          });
        }
        if (item.kind === 'CARD') {
          const card = item.collectibleCard;
          if (!card?.published) throw new StoreError(409, 'Published card definition required');
          const existingCard = await tx.studentCollectibleCard.findUnique({
            where: { studentId_cardId: { studentId: student, cardId: card.id } },
          });
          if (existingCard && !existingCard.revokedAt)
            throw new StoreError(409, 'Card already owned');
          await tx.studentCollectibleCard.upsert({
            where: { studentId_cardId: { studentId: student, cardId: card.id } },
            create: { studentId: student, cardId: card.id, source: 'PURCHASE', purchaseId },
            update: { source: 'PURCHASE', purchaseId, grantedById: null, revokedAt: null },
          });
        }
        return purchase;
      });
      return reply.code(201).send({ data: result });
    } catch (error) {
      if (error instanceof StoreError)
        return reply.code(error.status).send({ error: error.message });
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002')
        return reply.code(409).send({ error: 'Item already purchased' });
      throw error;
    }
  });
  app.get('/admin/items', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN')
      return reply.code(403).send({ error: 'Administrator access required' });
    return { data: await prisma.rewardStoreItem.findMany({ orderBy: { createdAt: 'desc' } }) };
  });
  app.post('/admin/items', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN')
      return reply.code(403).send({ error: 'Administrator access required' });
    const body = itemInput.parse(request.body);
    if (body.published && !body.priceCoins)
      return reply.code(400).send({ error: 'Published item needs an approved price' });
    if (isCosmetic(body.kind) && (body.published || body.cosmeticItemId)) {
      const cosmetic = body.cosmeticItemId
        ? await prisma.studentCosmeticItem.findUnique({ where: { id: body.cosmeticItemId } })
        : null;
      if (
        !cosmetic ||
        cosmetic.kind !== body.kind ||
        (body.published && (!cosmetic.approved || (body.kind === 'AVATAR' && !cosmetic.imageUrl)))
      )
        return reply.code(400).send({ error: 'Matching approved cosmetic required' });
    } else if (body.cosmeticItemId)
      return reply.code(400).send({ error: 'Only cosmetic items may link cosmetics' });
    if (
      body.published &&
      (['PET', 'CARD'].includes(body.kind) ||
        (body.kind === 'PET_ACCESSORY' && !ornaments.includes(body.imageUrl ?? '')))
    )
      return reply
        .code(400)
        .send({ error: 'Save draft and link compatible artwork or definition first' });
    return reply.code(201).send({
      data: await prisma.rewardStoreItem.create({
        data: {
          ...body,
          imageUrl: body.imageUrl ?? null,
          cosmeticItemId: body.cosmeticItemId ?? null,
        },
      }),
    });
  });
  app.patch<{ Params: { itemId: string } }>(
    '/admin/items/:itemId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      if (request.user.role !== 'ADMIN')
        return reply.code(403).send({ error: 'Administrator access required' });
      const itemId = id.parse(request.params.itemId);
      const body = itemInput.parse(request.body);
      if (body.published && !body.priceCoins)
        return reply.code(400).send({ error: 'Published item needs an approved price' });
      if (isCosmetic(body.kind) && (body.published || body.cosmeticItemId)) {
        const cosmetic = body.cosmeticItemId
          ? await prisma.studentCosmeticItem.findUnique({ where: { id: body.cosmeticItemId } })
          : null;
        if (
          !cosmetic ||
          cosmetic.kind !== body.kind ||
          (body.published && (!cosmetic.approved || (body.kind === 'AVATAR' && !cosmetic.imageUrl)))
        )
          return reply.code(400).send({ error: 'Matching approved cosmetic required' });
      } else if (body.cosmeticItemId)
        return reply.code(400).send({ error: 'Only cosmetic items may link cosmetics' });
      try {
        const updated = await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM "RewardStoreItem" WHERE id=${itemId} FOR NO KEY UPDATE`;
          await lockDelivery(tx, itemId);
          const current = await tx.rewardStoreItem.findUnique({
            where: { id: itemId },
            include: { ...delivery, _count: { select: { purchases: true } } },
          });
          if (!current) throw new StoreError(404, 'Store item not found');
          if (
            (current._count.purchases || current.petDefinition || current.collectibleCard) &&
            (current.kind !== body.kind ||
              current.cosmeticItemId !== (body.cosmeticItemId ?? null) ||
              (current.kind === 'PET_ACCESSORY' && current.imageUrl !== (body.imageUrl ?? null)))
          )
            throw new StoreError(409, 'Linked item identity cannot change');
          const saved = await tx.rewardStoreItem.update({
            where: { id: itemId },
            data: {
              ...body,
              imageUrl: body.imageUrl ?? null,
              cosmeticItemId: body.cosmeticItemId ?? null,
            },
            include: delivery,
          });
          if (saved.published && !deliverable(saved))
            throw new StoreError(409, 'No compatible published delivery');
          return saved;
        });
        return { data: updated };
      } catch (error) {
        if (error instanceof StoreError)
          return reply.code(error.status).send({ error: error.message });
        throw error;
      }
    }
  );
  app.get('/admin/history', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN')
      return reply.code(403).send({ error: 'Administrator access required' });
    const { studentId } = z.object({ studentId: id }).parse(request.query);
    const events = await prisma.auditEvent.findMany({
      where: {
        action: {
          in: [
            'VIRTUAL_REFUND',
            'CARD_GRANTED',
            'COSMETIC_GRANTED',
            'PET_GRANTED',
            'ADMIN_SPECIAL_REWARD_GRANTED',
          ],
        },
        details: { path: ['studentId'], equals: studentId },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        createdAt: true,
        actor: { select: { name: true } },
        action: true,
        targetId: true,
        details: true,
      },
    });
    return { data: events };
  });
  app.get('/admin/purchases', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN')
      return reply.code(403).send({ error: 'Administrator access required' });
    const { studentId } = z.object({ studentId: id }).parse(request.query);
    return {
      data: await prisma.studentStorePurchase.findMany({
        where: { studentId },
        select: { id: true, priceCoins: true, refundedAt: true, item: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    };
  });
  app.post<{ Params: { purchaseId: string } }>(
    '/admin/purchases/:purchaseId/refund',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      if (request.user.role !== 'ADMIN')
        return reply.code(403).send({ error: 'Administrator access required' });
      const purchaseId = purchaseIdSchema.parse(request.params.purchaseId);
      const { reason } = z
        .object({ reason: z.string().trim().min(1).max(500) })
        .parse(request.body);
      try {
        const refunded = await prisma.$transaction(async (tx) => {
          const base = await tx.studentStorePurchase.findUnique({ where: { id: purchaseId } });
          if (!base) throw new StoreError(404, 'Purchase not found');
          await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${base.studentId} FOR UPDATE`;
          const purchase = await tx.studentStorePurchase.findUniqueOrThrow({
            where: { id: purchaseId },
            include: { item: true },
          });
          if (purchase.refundedAt) throw new StoreError(409, 'Already refunded');
          const owned = await tx.studentStoreOwnership.findUnique({
            where: { studentId_itemId: { studentId: base.studentId, itemId: base.itemId } },
          });
          if (!owned || owned.purchaseId !== purchase.id)
            throw new StoreError(409, 'Purchased item ownership changed');
          const refund = await tx.studentRewardEvent.create({
            data: {
              studentId: base.studentId,
              event: 'store_refund',
              sourceKey: `store_refund:${purchase.id}`,
              coins: purchase.priceCoins,
            },
          });
          await tx.studentStoreOwnership.delete({
            where: { studentId_itemId: { studentId: base.studentId, itemId: base.itemId } },
          });
          await tx.studentStoreSelection.deleteMany({
            where: { studentId: base.studentId, itemId: base.itemId },
          });
          if (purchase.item.kind === 'PET')
            await tx.studentPet.updateMany({
              where: { studentId: base.studentId, source: 'PURCHASE', purchaseId, revokedAt: null },
              data: { selected: false, revokedAt: new Date() },
            });
          if (purchase.item.kind === 'CARD') {
            const card = await tx.studentCollectibleCard.findFirst({
              where: { studentId: base.studentId, source: 'PURCHASE', purchaseId, revokedAt: null },
              select: { cardId: true },
            });
            if (card) await clearDisplay(tx, base.studentId, card.cardId, 'card');
            await tx.studentCollectibleCard.updateMany({
              where: { studentId: base.studentId, source: 'PURCHASE', purchaseId, revokedAt: null },
              data: { revokedAt: new Date() },
            });
          }
          const itemId = purchase.item.cosmeticItemId;
          if (itemId) {
            const studentId = base.studentId;
            const other = await tx.studentStoreOwnership.findFirst({
              where: { studentId, item: { cosmeticItemId: itemId } },
            });
            if (!other) {
              if (purchase.item.kind === 'AVATAR') {
                const cosmetic = await tx.studentCosmeticItem.findUniqueOrThrow({
                  where: { id: itemId },
                });
                const profile = await tx.studentProfile.findUniqueOrThrow({
                  where: { id: studentId },
                });
                if (
                  cosmetic.imageUrl &&
                  !(await tx.studentCosmeticOwnership.findFirst({
                    where: {
                      studentId,
                      itemId: { not: itemId },
                      item: { kind: 'AVATAR', approved: true, imageUrl: cosmetic.imageUrl },
                    },
                  }))
                )
                  await tx.user.updateMany({
                    where: { id: profile.userId, avatarUrl: cosmetic.imageUrl },
                    data: { avatarUrl: null },
                  });
              }
              await tx.studentCosmeticSelection.deleteMany({ where: { studentId, itemId } });
              await clearDisplay(tx, studentId, itemId, 'decoration');
              await tx.studentCosmeticOwnership.deleteMany({ where: { studentId, itemId } });
            }
          }
          await tx.auditEvent.create({
            data: {
              actorId: request.user.id,
              action: 'VIRTUAL_REFUND',
              targetId: purchaseId,
              details: { studentId: base.studentId, reason, coins: purchase.priceCoins },
            },
          });
          return tx.studentStorePurchase.update({
            where: { id: purchase.id },
            data: {
              refundedAt: new Date(),
              refundedById: request.user.id,
              refundEventId: refund.id,
            },
          });
        });
        return { data: refunded };
      } catch (error) {
        if (error instanceof StoreError)
          return reply.code(error.status).send({ error: error.message });
        throw error;
      }
    }
  );
}
