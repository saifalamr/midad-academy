import {roomSlot} from './privateRoom';
import {appearance,earnedArt,fits} from "./petAppearance";
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { audit } from '../lib/academy-operations';

const id = z.string().cuid();
const media = z.string().max(2048).refine((value) => value.startsWith('https://') || value.startsWith('/stitch/'));
const rankInput = z.object({ name: z.string().trim().min(1).max(100), description: z.string().trim().min(1).max(1000), minimumXp: z.number().int().nonnegative().max(100_000_000), published: z.boolean() }).strict();
const rewardInput = z.object({ name: z.string().trim().min(1).max(120), description: z.string().trim().min(1).max(1500), imageUrl: media.nullable().optional(), xp: z.number().int().nonnegative().max(1_000_000), coins: z.number().int().nonnegative().max(1_000_000), minimumXp: z.number().int().positive().nullable().optional(), minimumLessons: z.number().int().positive().nullable().optional(), minimumGames: z.number().int().positive().nullable().optional(), requiredBadgeIds: z.array(id).max(50).default([]), published: z.boolean() }).strict().refine((value) => value.xp > 0 || value.coins > 0, 'A reward amount is required');
class InventoryError extends Error { constructor(public status: number, message: string) { super(message); } }

export async function rewardInventoryRoutes(app: FastifyInstance) {
  async function studentFor(request: { user: { id: string; role: string } }, reply: { code: (status: number) => { send: (body: object) => unknown } }) {
    if (request.user.role !== 'STUDENT') { reply.code(403).send({ error: 'Student access required' }); return null; }
    const student = await prisma.studentProfile.findUnique({ where: { userId: request.user.id }, select: { id: true } });
    if (!student) { reply.code(404).send({ error: 'Student profile not found' }); return null; }
    return student.id;
  }
  async function educationalProgress(tx: typeof prisma | Parameters<Parameters<typeof prisma.$transaction>[0]>[0], studentId: string) {
    const [student, lessons, games, achievements] = await Promise.all([
      tx.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { totalPoints: true } }),
      tx.learningState.count({ where: { studentId, completedAt: { not: null } } }),
      tx.educationalGameAttempt.findMany({ where: { attemptNo:1,studentId, status: 'COMPLETE' }, select: { version: { select: { gameId: true } } } }),
      tx.achievement.findMany({ where: { studentId }, select: { badgeId: true } }),
    ]);
    return { xp: student.totalPoints, lessons, games: new Set(games.map((row) => row.version.gameId)).size, badgeIds: new Set(achievements.map((row) => row.badgeId)) };
  }
  function eligible(definition: { minimumXp: number | null; minimumLessons: number | null; minimumGames: number | null; requiredBadgeIds: string[] }, progress: Awaited<ReturnType<typeof educationalProgress>>) {
    const configured = definition.minimumXp != null || definition.minimumLessons != null || definition.minimumGames != null || definition.requiredBadgeIds.length > 0;
    return configured && (definition.minimumXp == null || progress.xp >= definition.minimumXp) && (definition.minimumLessons == null || progress.lessons >= definition.minimumLessons) && (definition.minimumGames == null || progress.games >= definition.minimumGames) && definition.requiredBadgeIds.every((badgeId) => progress.badgeIds.has(badgeId));
  }
  app.get('/inventory', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const [cosmetics, selections, pets, cards, store, badges, storeSelections] = await Promise.all([
      prisma.studentCosmeticOwnership.findMany({ where: { studentId, item: { approved: true } }, include: { item: true } }),
      prisma.studentCosmeticSelection.findMany({ where: { studentId }, select: { kind: true, itemId: true } }),
      prisma.studentPet.findMany({ where: { studentId, revokedAt: null }, include: { definition: true,...earnedArt } }),
      prisma.studentCollectibleCard.findMany({ where: { studentId, revokedAt: null }, include: { card: true } }),
      prisma.studentStoreOwnership.findMany({ where: { studentId }, include: { item: true } }),
      prisma.achievement.findMany({ where: { studentId }, include: { badge: true } }),
      prisma.studentStoreSelection.findMany({ where: { studentId }, select: { itemId: true } }),
    ]);
    const selected = new Map(selections.map((row) => [row.kind, row.itemId]));
    const activePet=pets.find(p=>p.selected);
    const selectedStoreItems = new Set(storeSelections.map((row) => row.itemId));
    const items = [
      ...cosmetics.map((row) => ({ roomSlot:row.item.kind==="BACKGROUND"?roomSlot(row.item.imageUrl):undefined, id: row.itemId, kind: row.item.kind, name: row.item.name, imageUrl: row.item.imageUrl, source:store.some(o=>o.item.cosmeticItemId===row.itemId)?"PURCHASE":"GRANT",ownedAt: row.grantedAt, selected: selected.get(row.item.kind) === row.itemId, detailUrl: '/student/profile/customize', selectionId: row.itemId })),
      ...pets.map((row) => ({ id: row.id, kind: 'PET', name: row.name, imageUrl: appearance(row), source:row.source,ownedAt: row.acquiredAt, selected: row.selected, detailUrl: '/student/pets/current', selectionId: row.definitionId })),
      ...cards.map((row) => ({ id: row.cardId, kind: 'CARD', name: row.card.name, imageUrl: row.card.imageUrl, source:row.source,ownedAt: row.acquiredAt, selected: false, detailUrl: `/student/cards/${row.cardId}`, selectionId: null })),
      ...store.filter(row=>!row.item.cosmeticItemId&&!['PET','CARD'].includes(row.item.kind)).map((row) => ({ id: row.itemId, kind: row.item.kind, name: row.item.name, imageUrl: row.item.imageUrl, source:"PURCHASE",ownedAt: row.acquiredAt, selected: (selectedStoreItems.has(row.itemId)||row.petSlot==="collar") && (row.item.kind!=='PET_ACCESSORY'||!!activePet&&fits(appearance(activePet),row.item.imageUrl)), detailUrl: row.item.kind==="PET_ACCESSORY"?"/student/pets/current":row.item.published?`/student/store/items/${row.itemId}`:"/student/rewards", selectionId: row.item.kind === 'CELEBRATION' ? row.itemId : null })),
      ...badges.map((row) => ({ id: row.badgeId, kind: 'BADGE', name: row.badge.name, imageUrl: row.badge.iconUrl, ownedAt: row.earnedAt, selected: false, detailUrl: '/student/achievements', selectionId: null })),
    ].sort((a, b) => b.ownedAt.getTime() - a.ownedAt.getTime());
    return { data: { count: items.length, items } };
  });
  app.patch('/inventory/celebration', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const { itemId } = z.object({ itemId: id.nullable() }).strict().parse(request.body);
    try {
      const selection = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
        if (!itemId) { await tx.studentStoreSelection.deleteMany({ where: { studentId, kind: 'CELEBRATION' } }); return null; }
        const ownership = await tx.studentStoreOwnership.findUnique({ where: { studentId_itemId: { studentId, itemId } }, include: { item: true } });
        if (!ownership || ownership.item.kind !== 'CELEBRATION') throw new InventoryError(403, 'Owned celebration required');
        return tx.studentStoreSelection.upsert({ where: { studentId_kind: { studentId, kind: 'CELEBRATION' } }, create: { studentId, kind: 'CELEBRATION', itemId }, update: { itemId, selectedAt: new Date() } });
      });
      return { data: selection };
    } catch (error) { if (error instanceof InventoryError) return reply.code(error.status).send({ error: error.message }); throw error; }
  });
  app.get('/ranks', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const [student, ranks] = await Promise.all([
      prisma.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { totalPoints: true } }),
      prisma.educationalRank.findMany({ where: { published: true }, orderBy: { minimumXp: 'asc' } }),
    ]);
    const currentIndex = ranks.reduce((index, rank, i) => student.totalPoints >= rank.minimumXp ? i : index, -1);
    const current = currentIndex < 0 ? null : ranks[currentIndex];
    const next = ranks[currentIndex + 1] ?? null;
    const start = current?.minimumXp ?? 0;
    const target = next?.minimumXp ?? start;
    const percent = next ? Math.max(0, Math.min(100, Math.round((student.totalPoints - start) / Math.max(1, target - start) * 100))) : current ? 100 : 0;
    return { data: { lifetimeXp: student.totalPoints, currentRankId: current?.id ?? null, nextRankId: next?.id ?? null, progressPercent: percent, ranks } };
  });
  app.get('/special', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const [definitions, grants, progress] = await Promise.all([
      prisma.specialRewardDefinition.findMany({ where: { OR: [{ published: true }, { grants: { some: { studentId, claimedAt: null } } }] }, orderBy: { createdAt: 'desc' } }),
      prisma.studentSpecialReward.findMany({ where: { studentId }, include: { definition: true }, orderBy: { createdAt: 'desc' } }),
      educationalProgress(prisma, studentId),
    ]);
    const granted = new Map(grants.map((row) => [row.definitionId, row]));
    const available = definitions.filter((row) => !granted.get(row.id)?.claimedAt && (granted.has(row.id) || eligible(row, progress))).map((row) => {
      const grant = granted.get(row.id);
      return { ...row, name: grant?.name ?? row.name, xp: grant?.xp ?? row.xp, coins: grant?.coins ?? row.coins, source: grant?.source ?? 'EDUCATIONAL' };
    });
    return { data: { available, claimed: grants.filter((row) => row.claimedAt).map((row) => ({ ...row.definition, name: row.name, source: row.source, claimedAt: row.claimedAt, xp: row.xp, coins: row.coins })) } };
  });
  app.post<{ Params: { definitionId: string } }>('/special/:definitionId/claim', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const definitionId = id.parse(request.params.definitionId);
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
        const existing = await tx.studentSpecialReward.findUnique({ where: { studentId_definitionId: { studentId, definitionId } } });
        if (existing?.claimedAt) return existing;
        const definition = await tx.specialRewardDefinition.findFirst({ where: { id: definitionId, ...(existing ? {} : { published: true }) } });
        if (!definition) throw new InventoryError(404, 'Special reward not available');
        if (!existing && !eligible(definition, await educationalProgress(tx, studentId))) throw new InventoryError(403, 'Educational requirements not met');
        const grant = existing ?? await tx.studentSpecialReward.create({ data: { studentId, definitionId, source: 'EDUCATIONAL', name: definition.name, xp: definition.xp, coins: definition.coins } });
        const event = await tx.studentRewardEvent.create({ data: { studentId, event: 'special_reward', sourceKey: `special_reward:${grant.id}`, xp: grant.xp, coins: grant.coins } });
        if (grant.xp) await tx.studentProfile.update({ where: { id: studentId }, data: { totalPoints: { increment: grant.xp } } });
        return tx.studentSpecialReward.update({ where: { id: grant.id }, data: { claimedAt: new Date(), awardEventId: event.id } });
      });
      return reply.code(201).send({ data: result });
    } catch (error) { if (error instanceof InventoryError) return reply.code(error.status).send({ error: error.message }); throw error; }
  });
  app.get('/history', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const [student, rewards, legacy, purchases, special] = await Promise.all([
      prisma.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { totalPoints: true } }),
      prisma.studentRewardEvent.findMany({ where: { studentId }, include: { course: { select: { title: true } } }, orderBy: { createdAt: 'desc' } }),
      prisma.pointTransaction.findMany({ where: { studentId }, orderBy: { createdAt: 'desc' } }),
      prisma.studentStorePurchase.findMany({ where: { studentId }, include: { item: { select: { name: true } } } }),
      prisma.studentSpecialReward.findMany({ where: { studentId, claimedAt: { not: null } } }),
    ]);
    const purchaseByEvent = new Map(purchases.flatMap((row) => [[row.debitEventId, row], ...(row.refundEventId ? [[row.refundEventId, row] as const] : [])]));
    const specialByEvent = new Map(special.filter((row) => row.awardEventId).map((row) => [row.awardEventId, row]));
    const rows = [
      ...rewards.map((row) => ({ id: row.id, event: row.event, title: purchaseByEvent.get(row.id)?.item.name ?? specialByEvent.get(row.id)?.name ?? row.event, xp: row.xp, coins: row.coins, coursePoints: row.coursePoints, courseId: row.courseId, courseName: row.course?.title ?? null, createdAt: row.createdAt })),
      ...legacy.map((row) => ({ id: row.id, event: row.event, title: row.event, xp: row.points, coins: 0, coursePoints: 0, courseId: null, courseName: null, createdAt: row.createdAt })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const totals = rewards.reduce((sum, row) => ({ coins: sum.coins + row.coins, coursePoints: sum.coursePoints + row.coursePoints }), { coins: 0, coursePoints: 0 });
    return { data: { balances: { lifetimeXp: student.totalPoints, coins: totals.coins, coursePoints: totals.coursePoints }, events: rows } };
  });
  app.get('/admin/ranks', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    return { data: await prisma.educationalRank.findMany({ orderBy: { minimumXp: 'asc' } }) };
  });
  app.post('/admin/ranks', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    return reply.code(201).send({ data: await prisma.educationalRank.create({ data: rankInput.parse(request.body) }) });
  });
  app.put<{ Params: { rankId: string } }>('/admin/ranks/:rankId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const updated = await prisma.educationalRank.updateMany({ where: { id: id.parse(request.params.rankId) }, data: rankInput.parse(request.body) });
    if (!updated.count) return reply.code(404).send({ error: 'Rank not found' });
    return { data: await prisma.educationalRank.findUniqueOrThrow({ where: { id: request.params.rankId } }) };
  });
  app.get('/admin/special', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    return { data: await prisma.specialRewardDefinition.findMany({ orderBy: { createdAt: 'desc' } }) };
  });
  app.post('/admin/special', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const body = rewardInput.parse(request.body);
    if (body.requiredBadgeIds.length !== await prisma.badge.count({ where: { id: { in: body.requiredBadgeIds } } })) return reply.code(400).send({ error: 'Unknown badge' });
    return reply.code(201).send({ data: await prisma.specialRewardDefinition.create({ data: { ...body, imageUrl: body.imageUrl ?? null, minimumXp: body.minimumXp ?? null, minimumLessons: body.minimumLessons ?? null, minimumGames: body.minimumGames ?? null } }) });
  });
  app.put<{ Params: { definitionId: string } }>('/admin/special/:definitionId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const body = rewardInput.parse(request.body);
    if (body.requiredBadgeIds.length !== await prisma.badge.count({ where: { id: { in: body.requiredBadgeIds } } })) return reply.code(400).send({ error: 'Unknown badge' });
    const changed = await prisma.specialRewardDefinition.updateMany({ where: { id: id.parse(request.params.definitionId) }, data: { ...body, imageUrl: body.imageUrl ?? null, minimumXp: body.minimumXp ?? null, minimumLessons: body.minimumLessons ?? null, minimumGames: body.minimumGames ?? null } });
    if (!changed.count) return reply.code(404).send({ error: 'Special reward not found' });
    return { data: await prisma.specialRewardDefinition.findUniqueOrThrow({ where: { id: request.params.definitionId } }) };
  });
  app.post('/admin/special/grants', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const { studentId, definitionId,reason } = z.object({ studentId: id, definitionId: id,reason:z.string().trim().min(1).max(500) }).strict().parse(request.body);
    try {
      const grant = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
        const definition = await tx.specialRewardDefinition.findFirst({ where: { id: definitionId, published: true } });
        if (!definition) throw new InventoryError(404, 'Published special reward not found');
        const existing = await tx.studentSpecialReward.findUnique({ where: { studentId_definitionId: { studentId, definitionId } } });
        if (existing) return existing;
        const created = await tx.studentSpecialReward.create({ data: { studentId, definitionId, source: 'ADMIN', grantedById: request.user.id, name: definition.name, xp: definition.xp, coins: definition.coins } });
        await audit(tx, request.user.id, 'ADMIN_SPECIAL_REWARD_GRANTED', created.id, { studentId, definitionId,reason });
        return created;
      });
      return reply.code(201).send({ data: grant });
    } catch (error) { if (error instanceof InventoryError) return reply.code(error.status).send({ error: error.message }); throw error; }
  });
}
