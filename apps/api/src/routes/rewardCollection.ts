import { appearance,earnedArt,cub,adult } from './petAppearance';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

const id = z.string().cuid();
const media = z.string().max(2048).refine((value) => value.startsWith('https://') || value.startsWith('/stitch/') || value===cub || value===adult);
const requirement = { minimumXp: z.number().int().positive().max(100_000_000).nullable().optional(), minimumLessons: z.number().int().positive().max(100_000).nullable().optional(), minimumGames: z.number().int().positive().max(100_000).nullable().optional(), requiredBadgeIds: z.array(id).max(50).default([]) };
const stageInput = z.object({ title: z.string().trim().min(1).max(100), description: z.string().trim().min(1).max(1000), imageUrl: media, ...requirement, rewardCoins: z.number().int().nonnegative().max(1_000_000).default(0), rewardCosmeticItemId: id.nullable().optional(), published: z.boolean() }).strict().refine((value) => value.minimumXp != null || value.minimumLessons != null || value.minimumGames != null || value.requiredBadgeIds.length > 0, 'Evolution needs a configured educational requirement');
const cardInput = z.object({ name: z.string().trim().min(1).max(100), category: z.string().trim().min(1).max(80), rarity: z.string().trim().min(1).max(80), description: z.string().trim().min(1).max(1500), imageUrl: media, audioUrl: media.nullable().optional(), audioVerified: z.boolean().default(false), ...requirement, published: z.boolean(), storeItemId: id.nullable().optional() }).strict();
class CollectionError extends Error { constructor(public status: number, message: string) { super(message); } }
type Criteria = { minimumXp: number | null; minimumLessons: number | null; minimumGames: number | null; requiredBadgeIds: string[] };
function configured(c: Criteria) { return c.minimumXp != null || c.minimumLessons != null || c.minimumGames != null || c.requiredBadgeIds.length > 0; }
async function progress(tx: typeof prisma | Parameters<Parameters<typeof prisma.$transaction>[0]>[0], studentId: string) {
  const [profile, lessons, attempts, achievements] = await Promise.all([
    tx.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { totalPoints: true } }),
    tx.learningState.count({ where: { studentId, completedAt: { not: null } } }),
    tx.educationalGameAttempt.findMany({ where: { attemptNo:1,studentId, status: 'COMPLETE' }, select: { version: { select: { gameId: true } } } }),
    tx.achievement.findMany({ where: { studentId }, select: { badgeId: true } }),
  ]);
  return { lifetimeXp: profile.totalPoints, completedLessons: lessons, completedGames: new Set(attempts.map((item) => item.version.gameId)).size, badgeIds: achievements.map((item) => item.badgeId) };
}
function evaluate(c: Criteria, p: Awaited<ReturnType<typeof progress>>) {
  const checks = [
    ...(c.minimumXp == null ? [] : [{ kind: 'xp', current: p.lifetimeXp, target: c.minimumXp }]),
    ...(c.minimumLessons == null ? [] : [{ kind: 'lessons', current: p.completedLessons, target: c.minimumLessons }]),
    ...(c.minimumGames == null ? [] : [{ kind: 'games', current: p.completedGames, target: c.minimumGames }]),
    ...c.requiredBadgeIds.map((badgeId) => ({ kind: 'badge', badgeId, current: Number(p.badgeIds.includes(badgeId)), target: 1 })),
  ];
  return { eligible: checks.length > 0 && checks.every((check) => check.current >= check.target), checks };
}
export async function rewardCollectionRoutes(app: FastifyInstance) {
  async function studentFor(request: { user: { id: string; role: string } }, reply: { code: (status: number) => { send: (body: object) => unknown } }) {
    if (request.user.role !== 'STUDENT') { reply.code(403).send({ error: 'Student access required' }); return null; }
    const student = await prisma.studentProfile.findUnique({ where: { userId: request.user.id }, select: { id: true } });
    if (!student) { reply.code(404).send({ error: 'Student profile not found' }); return null; }
    return student.id;
  }
  app.get('/pets/evolution', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const pet = await prisma.studentPet.findFirst({ where: { studentId, selected: true, revokedAt: null }, include: { ...earnedArt,definition: { include: { stages: { where: { published: true }, orderBy: { stage: 'asc' } } } } } });
    if (!pet) return reply.code(404).send({ error: 'Selected pet required' });
    const snapshot = await progress(prisma, studentId);
    return { data: { pet: { id: pet.id, name: pet.name, stage: pet.stage, imageUrl:pet.definition.imageUrl,currentImageUrl:appearance(pet) }, stages: pet.definition.stages.map((stage) => ({ ...stage, ...evaluate(stage, snapshot), completed: pet.stage >= stage.stage })), progress: snapshot } };
  });
  app.post<{ Params: { petId: string } }>('/pets/:petId/evolve', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const { targetStage } = z.object({ targetStage: z.number().int().min(2).max(100) }).strict().parse(request.body);
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
        const pet = await tx.studentPet.findFirst({ where: { id: id.parse(request.params.petId), studentId, revokedAt: null }, include: { definition: true } });
        if (!pet) throw new CollectionError(404, 'Owned pet not found');
        const previous = await tx.studentPetEvolution.findUnique({ where: { petId_toStage: { petId: pet.id, toStage: targetStage } }, include: { stage: true } });
        if (previous) return previous;
        if (targetStage !== pet.stage + 1) throw new CollectionError(409, 'Next configured stage required');
        const stage = await tx.petEvolutionStage.findUnique({ where: { definitionId_stage: { definitionId: pet.definitionId, stage: targetStage } } });
        if (!stage?.published) throw new CollectionError(409, 'Evolution stage not published');
        const snapshot = await progress(tx, studentId);
        if (!evaluate(stage, snapshot).eligible) throw new CollectionError(403, 'Educational requirements not met');
        if (stage.rewardCosmeticItemId) {
          const cosmetic = await tx.studentCosmeticItem.findUnique({ where: { id: stage.rewardCosmeticItemId } });
          if (!cosmetic?.approved) throw new CollectionError(409, 'Approved evolution cosmetic required');
        }
        const reward = stage.rewardCoins ? await tx.studentRewardEvent.create({ data: { studentId, event: 'pet_evolution', sourceKey: `pet_evolution:${pet.id}:${targetStage}`, coins: stage.rewardCoins } }) : null;
        const cosmeticAlreadyOwned = stage.rewardCosmeticItemId ? await tx.studentCosmeticOwnership.findUnique({ where: { studentId_itemId: { studentId, itemId: stage.rewardCosmeticItemId } } }) : null;
        const grantedCosmeticId = cosmeticAlreadyOwned ? null : stage.rewardCosmeticItemId;
        if (grantedCosmeticId) await tx.studentCosmeticOwnership.create({ data: { studentId, itemId: grantedCosmeticId } });
        await tx.studentPet.update({ where: { id: pet.id }, data: { stage: targetStage, progressSnapshot: snapshot } });
        return tx.studentPetEvolution.create({ data: { studentId, petId: pet.id, stageId: stage.id, fromStage: pet.stage, toStage: targetStage, rewardEventId: reward?.id, rewardCoins: stage.rewardCoins, rewardCosmeticItemId: grantedCosmeticId, progressSnapshot: snapshot }, include: { stage: true } });
      });
      return reply.code(201).send({ data: result });
    } catch (error) { if (error instanceof CollectionError) return reply.code(error.status).send({ error: error.message }); throw error; }
  });
  app.get<{ Params: { evolutionId: string } }>('/pets/evolutions/:evolutionId', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const event = await prisma.studentPetEvolution.findFirst({ where: { id: id.parse(request.params.evolutionId), studentId }, include: { stage: true, pet: { include: { definition: { include: { stages: true } } } } } });
    if (!event) return reply.code(404).send({ error: 'Evolution not found' });
    const rewardCosmetic = event.rewardCosmeticItemId ? await prisma.studentCosmeticItem.findUnique({ where: { id: event.rewardCosmeticItemId }, select: { name: true } }) : null;
    return { data: { ...event, rewardCosmetic } };
  });
  app.get('/cards', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const [cards, owned, storeOwned] = await Promise.all([
      prisma.collectibleCard.findMany({ where: { OR: [{ published: true }, { ownerships: { some: { studentId, revokedAt: null } } }] }, include: { storeItem: { select: { published: true, priceCoins: true } } }, orderBy: { createdAt: 'asc' } }),
      prisma.studentCollectibleCard.findMany({ where: { studentId, revokedAt: null }, select: { cardId: true } }),
      prisma.studentStoreOwnership.findMany({ where: { studentId }, select: { itemId: true } }),
    ]);
    const ownedIds = new Set(owned.map((x) => x.cardId)); const boughtIds = new Set(storeOwned.map((x) => x.itemId));
    return { data: { ownedCount: cards.filter((card) => ownedIds.has(card.id) || card.storeItemId && boughtIds.has(card.storeItemId)).length, totalCount: cards.length, categories: [...new Set(cards.map((card) => card.category))], cards: cards.map((card) => { const isOwned = ownedIds.has(card.id) || Boolean(card.storeItemId && boughtIds.has(card.storeItemId)); return { id: card.id, name: isOwned ? card.name : null, category: card.category, rarity: isOwned ? card.rarity : null, description: isOwned ? card.description : null, imageUrl: isOwned ? card.imageUrl : null, owned: isOwned, claimable: configured(card), storeItemId: card.storeItem?.published ? card.storeItemId : null, priceCoins: card.storeItem?.published ? card.storeItem.priceCoins : null }; }) } };
  });
  app.get<{ Params: { cardId: string } }>('/cards/:cardId', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    const card = await prisma.collectibleCard.findFirst({ where: { id: id.parse(request.params.cardId), OR: [{ published: true }, { ownerships: { some: { studentId, revokedAt: null } } }] }, include: { storeItem: { select: { published: true, priceCoins: true } } } });
    if (!card) return reply.code(404).send({ error: 'Card not found' });
    const ownership = await prisma.studentCollectibleCard.findUnique({ where: { studentId_cardId: { studentId, cardId: card.id } } });
    const storeOwnership = card.storeItemId ? await prisma.studentStoreOwnership.findUnique({ where: { studentId_itemId: { studentId, itemId: card.storeItemId } } }) : null;
    const snapshot = await progress(prisma, studentId);
    const owned = Boolean(ownership && !ownership.revokedAt || storeOwnership);
    return { data: { id: card.id, name: card.name, category: card.category, rarity: card.rarity, description: card.description, imageUrl: owned ? card.imageUrl : null, audioUrl: owned && card.audioVerified ? card.audioUrl : null, owned, acquisition: evaluate(card, snapshot), claimable: configured(card), storeItemId: card.storeItem?.published ? card.storeItemId : null, priceCoins: card.storeItem?.published ? card.storeItem.priceCoins : null } };
  });
  app.post<{ Params: { cardId: string } }>('/cards/:cardId/claim', { preHandler: [app.authenticate] }, async (request, reply) => {
    const studentId = await studentFor(request, reply); if (!studentId) return;
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
        const card = await tx.collectibleCard.findFirst({ where: { id: id.parse(request.params.cardId), published: true } });
        if (!card) throw new CollectionError(404, 'Card not published');
        const existing = await tx.studentCollectibleCard.findUnique({ where: { studentId_cardId: { studentId, cardId: card.id } } });
        if (existing && !existing.revokedAt) return existing;
        const storeOwnership = card.storeItemId ? await tx.studentStoreOwnership.findUnique({ where: { studentId_itemId: { studentId, itemId: card.storeItemId } } }) : null;
        if (storeOwnership) return tx.studentCollectibleCard.upsert({ where: { studentId_cardId: { studentId, cardId: card.id } }, create: { studentId, cardId: card.id, source: 'PURCHASE', purchaseId: storeOwnership.purchaseId }, update: { source: 'PURCHASE', purchaseId: storeOwnership.purchaseId, revokedAt: null } });
        if (!configured(card)) throw new CollectionError(403, 'Achievement acquisition not configured');
        const snapshot = await progress(tx, studentId);
        if (!evaluate(card, snapshot).eligible) throw new CollectionError(403, 'Educational requirements not met');
        return tx.studentCollectibleCard.upsert({ where: { studentId_cardId: { studentId, cardId: card.id } }, create: { studentId, cardId: card.id, source: 'ACHIEVEMENT' }, update: { revokedAt: null, source: 'ACHIEVEMENT', purchaseId: null, grantedById: null } });
      });
      return reply.code(201).send({ data: result });
    } catch (error) { if (error instanceof CollectionError) return reply.code(error.status).send({ error: error.message }); throw error; }
  });
  app.put<{ Params: { definitionId: string; stage: string } }>('/admin/pets/:definitionId/stages/:stage', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const definitionId = id.parse(request.params.definitionId); const number = z.coerce.number().int().min(2).max(100).parse(request.params.stage); const body = stageInput.parse(request.body);
    if (!await prisma.petDefinition.findUnique({ where: { id: definitionId } })) return reply.code(404).send({ error: 'Pet definition not found' });
    if (body.rewardCosmeticItemId && !await prisma.studentCosmeticItem.findFirst({ where: { id: body.rewardCosmeticItemId, approved: true } })) return reply.code(400).send({ error: 'Approved cosmetic required' });
    if (body.requiredBadgeIds.length !== await prisma.badge.count({ where: { id: { in: body.requiredBadgeIds } } })) return reply.code(400).send({ error: 'Unknown achievement badge' });
    if (await prisma.studentPetEvolution.count({ where: { stage: { definitionId, stage: number } } })) return reply.code(409).send({ error: 'Earned stage cannot change' });
    if (body.published && number > 2 && !await prisma.petEvolutionStage.findFirst({ where: { definitionId, stage: number - 1, published: true } })) return reply.code(409).send({ error: 'Publish preceding stage first' });
    if (!body.published && await prisma.petEvolutionStage.count({ where: { definitionId, stage: { gt: number }, published: true } })) return reply.code(409).send({ error: 'Later published stage depends on this stage' });
    return { data: await prisma.petEvolutionStage.upsert({ where: { definitionId_stage: { definitionId, stage: number } }, create: { ...body, definitionId, stage: number, minimumXp: body.minimumXp ?? null, minimumLessons: body.minimumLessons ?? null, minimumGames: body.minimumGames ?? null, rewardCosmeticItemId: body.rewardCosmeticItemId ?? null }, update: { ...body, minimumXp: body.minimumXp ?? null, minimumLessons: body.minimumLessons ?? null, minimumGames: body.minimumGames ?? null, rewardCosmeticItemId: body.rewardCosmeticItemId ?? null } }) };
  });
  app.get('/admin/cards', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    return { data: await prisma.collectibleCard.findMany({ orderBy: { createdAt: 'desc' } }) };
  });
  app.post('/admin/cards', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const body = cardInput.parse(request.body);
    if (body.audioVerified && (!body.audioUrl || !await prisma.educationalGameAudioAsset.findFirst({ where: { url: body.audioUrl, verifiedAt: { not: null } }, select: { id: true } }))) return reply.code(400).send({ error: 'Admin-verified audio asset required' });
    if (body.storeItemId && !await prisma.rewardStoreItem.findFirst({ where: { id: body.storeItemId, kind: 'CARD' } })) return reply.code(400).send({ error: 'CARD store item required' });
    if (body.requiredBadgeIds.length !== await prisma.badge.count({ where: { id: { in: body.requiredBadgeIds } } })) return reply.code(400).send({ error: 'Unknown achievement badge' });
    return reply.code(201).send({ data: await prisma.collectibleCard.create({ data: { ...body, audioUrl: body.audioUrl ?? null, storeItemId: body.storeItemId ?? null, minimumXp: body.minimumXp ?? null, minimumLessons: body.minimumLessons ?? null, minimumGames: body.minimumGames ?? null } }) });
  });
  app.put<{ Params: { cardId: string } }>('/admin/cards/:cardId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const cardId = id.parse(request.params.cardId); const body = cardInput.parse(request.body);
    if (body.audioVerified && (!body.audioUrl || !await prisma.educationalGameAudioAsset.findFirst({ where: { url: body.audioUrl, verifiedAt: { not: null } }, select: { id: true } }))) return reply.code(400).send({ error: 'Admin-verified audio asset required' });
    if (body.storeItemId && !await prisma.rewardStoreItem.findFirst({ where: { id: body.storeItemId, kind: 'CARD' } })) return reply.code(400).send({ error: 'CARD store item required' });
    if (body.requiredBadgeIds.length !== await prisma.badge.count({ where: { id: { in: body.requiredBadgeIds } } })) return reply.code(400).send({ error: 'Unknown achievement badge' });
    const current = await prisma.collectibleCard.findUnique({ where: { id: cardId }, select: { storeItemId: true } });
    if (!current) return reply.code(404).send({ error: 'Card not found' });
    if (current.storeItemId !== (body.storeItemId ?? null)) {
      const purchases = current.storeItemId ? await prisma.studentStorePurchase.count({ where: { itemId: current.storeItemId, refundedAt: null } }) : 0;
      if (purchases || await prisma.studentCollectibleCard.count({ where: { cardId, revokedAt: null } })) return reply.code(409).send({ error: 'Owned card store link cannot change' });
    }
    return { data: await prisma.collectibleCard.update({ where: { id: cardId }, data: { ...body, audioUrl: body.audioUrl ?? null, storeItemId: body.storeItemId ?? null, minimumXp: body.minimumXp ?? null, minimumLessons: body.minimumLessons ?? null, minimumGames: body.minimumGames ?? null } }) };
  });
  app.post('/admin/cards/grants', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const { studentId, cardId } = z.object({ studentId: id, cardId: id }).strict().parse(request.body);
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
        const card = await tx.collectibleCard.findFirst({ where: { id: cardId, published: true } });
        if (!card) throw new CollectionError(404, 'Published card not found');
        const existing = await tx.studentCollectibleCard.findUnique({ where: { studentId_cardId: { studentId, cardId } } });
        if (existing && !existing.revokedAt) throw new CollectionError(409, 'Card already owned');
        if (card.storeItemId && await tx.studentStoreOwnership.findUnique({ where: { studentId_itemId: { studentId, itemId: card.storeItemId } } })) throw new CollectionError(409, 'Card already owned');
        return tx.studentCollectibleCard.upsert({ where: { studentId_cardId: { studentId, cardId } }, create: { studentId, cardId, source: 'GRANT', grantedById: request.user.id }, update: { source: 'GRANT', grantedById: request.user.id, purchaseId: null, revokedAt: null } });
      });
      return reply.code(201).send({ data: result });
    } catch (error) { if (error instanceof CollectionError) return reply.code(error.status).send({ error: error.message }); throw error; }
  });
}
