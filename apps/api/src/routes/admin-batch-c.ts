import {latest,lockWorld,validatePath} from '../lib/adventure';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { audit } from '../lib/academy-operations';
import { httpError } from '../lib/access';

const cuid = z.string().cuid();
const challengeUpdate = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(1000),
    cadence: z.enum(['DAILY', 'WEEKLY']),
    metric: z.enum(['GAMES_COMPLETED', 'EARNED_XP']),
    target: z.number().int().positive(),
    rewardRuleEvent: z
      .string()
      .regex(/^[a-z][a-z0-9_]{1,63}$/)
      .nullable(),
    worldId: cuid.nullable(),
    activeFrom: z.coerce.date(),
    activeUntil: z.coerce.date(),
  })
  .strict()
  .refine((v) => v.activeUntil > v.activeFrom, 'End must follow start')
  .refine((v) => v.metric !== 'EARNED_XP' || !v.worldId, 'Earned XP is academy-wide');

// Registered only inside the administrator router, which requires role and staff MFA.
export async function adminBatchCRoutes(app: FastifyInstance) {
  app.get('/batch-c/overview', async () => {
    const [
      worlds,
      courses,
      games,
      audio,
      challenges,
      settings,
      rules,
      items,
      pets,
      cards,
      ranks,
      cosmetics,
      badges,
    ] = await Promise.all([
      prisma.educationalGameWorld.findMany({
        include: { courses: { select: { courseId: true } }, _count: { select: { games: true } } },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.course.findMany({
        select: { id: true, title: true, level: true },
        orderBy: { title: 'asc' },
      }),
      prisma.educationalGame.findMany({
        include: {
          versions: { orderBy: { version: 'desc' }, take: 1 },
          _count: { select: { assignments: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.educationalGameAudioAsset.findMany({
        select: { id: true, label: true, url: true, verifiedAt: true },
        orderBy: { label: 'asc' },
      }),
      prisma.educationalGameChallenge.findMany({ orderBy: { activeFrom: 'desc' }, take: 100 }),
      prisma.gameCitySettings.findUnique({ where: { id: 'academy' } }),
      prisma.rewardRule.findMany({ orderBy: { event: 'asc' } }),
      prisma.rewardStoreItem.findMany({
        include: { _count: { select: { purchases: true } } },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.petDefinition.findMany({
        include: {
          stages: { orderBy: { stage: 'asc' } },
          _count: { select: { studentPets: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.collectibleCard.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }),
      prisma.educationalRank.findMany({ orderBy: { minimumXp: 'asc' } }),
      prisma.studentCosmeticItem.findMany({
        where: { approved: true },
        select: { id: true, name: true, kind: true },
        orderBy: { name: 'asc' },
      }),
      prisma.badge.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    ]);
    return {
      data: {
        worlds,
        courses,
        games,
        audio,
        challenges,
        settings,
        rules,
        items,
        pets,
        cards,
        ranks,
        cosmetics,
        badges,
      },
    };
  });

  app.get<{ Params: { id: string } }>('/batch-c/games/:id', async (request) => {
    const game = await prisma.educationalGame.findUnique({
      where: { id: cuid.parse(request.params.id) },
      include: { versions: { orderBy: { version: 'desc' } } },
    });
    if (!game) throw httpError(404, 'Game not found');
    return { data: game };
  });

  app.post<{ Params: { id: string } }>('/batch-c/worlds/:id/unpublish', async (request) => {
    return {
      data: await prisma.$transaction(async (tx) => {
        const world = await tx.educationalGameWorld.findUnique({
          where: { id: cuid.parse(request.params.id) },
        });
        if (!world) throw httpError(404, 'World not found');
        const saved = await tx.educationalGameWorld.update({
          where: { id: world.id },
          data: { publishedAt: null },
        });
        await audit(tx, request.user.id, 'GAME_WORLD_UNPUBLISHED', saved.id);
        return saved;
      }),
    };
  });

  app.post<{ Params: { id: string } }>('/batch-c/games/:id/unpublish', async (request) => {
    return {
      data: await prisma.$transaction(async (tx) => {
        const game = await tx.educationalGame.findUnique({
          where: { id: cuid.parse(request.params.id) },
          select: { id: true,worldId:true },
        });
        if (!game) throw httpError(404, 'Game not found');
        await lockWorld(tx,game.worldId);
        const path=await latest(tx,game.worldId)
        if(path.world.published)await validatePath(tx,game.worldId,path,undefined,game.id)
        const published=await tx.gameStudioRevision.findMany({where:{version:{gameId:game.id},status:'PUBLISHED'}})
 for(const v of published)await tx.gameStudioRevision.update({where:{id:v.id,status:'PUBLISHED'},data:{status:'APPROVED',decisions:{create:{actorId:request.user.id,status:'UNPUBLISHED',feedback:'Game unpublished'}}}})
        const changed = await tx.educationalGameVersion.updateMany({
          where: { gameId: game.id, publishedAt: { not: null } },
          data: { publishedAt: null },
        });
        await audit(tx, request.user.id, 'GAME_UNPUBLISHED', game.id, { versions: changed.count });
        return { id: game.id, versionsUnpublished: changed.count };
      }),
    };
  });

  app.put<{ Params: { id: string } }>('/batch-c/challenges/:id', async (request) => {
    const body = challengeUpdate.parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const existing = await tx.educationalGameChallenge.findUnique({
          where: { id: cuid.parse(request.params.id) },
        });
        if (!existing) throw httpError(404, 'Challenge not found');
        if (existing.publishedAt)
          throw httpError(
            409,
            'Published challenges cannot be edited while progress is being tracked'
          );
        if (
          body.worldId &&
          !(await tx.educationalGameWorld.findFirst({
            where: { id: body.worldId, publishedAt: { not: null } },
            select: { id: true },
          }))
        )
          throw httpError(400, 'Published world required');
        if (
          body.rewardRuleEvent &&
          !(await tx.rewardRule.findFirst({
            where: { event: body.rewardRuleEvent, enabled: true },
            select: { event: true },
          }))
        )
          throw httpError(400, 'Enabled reward rule required');
        const saved = await tx.educationalGameChallenge.update({
          where: { id: existing.id },
          data: body,
        });
        await audit(tx, request.user.id, 'CHALLENGE_UPDATED', saved.id);
        return saved;
      }),
    };
  });

  app.post<{ Params: { id: string } }>('/batch-c/challenges/:id/unpublish', async (request) => {
    return {
      data: await prisma.$transaction(async (tx) => {
        const existing = await tx.educationalGameChallenge.findUnique({
          where: { id: cuid.parse(request.params.id) },
        });
        if (!existing) throw httpError(404, 'Challenge not found');
        const saved = await tx.educationalGameChallenge.update({
          where: { id: existing.id },
          data: { publishedAt: null },
        });
        await audit(tx, request.user.id, 'CHALLENGE_UNPUBLISHED', saved.id);
        return saved;
      }),
    };
  });
}
