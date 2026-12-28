import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit } from '../lib/academy-operations';
import { independentGameUsage } from '../lib/parent-game-time';
import { definition, latest, lockWorld, mapFor, validatePath } from '../lib/adventure';
import { z } from 'zod';

export function adventureRoutes(app: FastifyInstance) {
  const auth = { preHandler: [app.authenticate] };
  const world = z.string().cuid();
  app.get<{ Params: { id: string } }>('/worlds/:id/path', auth, async (req) => {
    const id = world.parse(req.params.id);
    if (req.user.role === 'ADMIN') {
      const path = await latest(prisma, id);
      const versions = await prisma.educationalGameVersion.findMany({
        where: { game: { worldId: id } },
        select: {
          id: true,
          gameId: true,
          version: true,
          publishedAt: true,
          stageOnly: true,
          game: { select: { title: true } },
        },
        orderBy: { version: 'desc' },
      });
      const counts = await prisma.adventureMilestone.groupBy({
        by: ['scope'],
        where: { worldId: id },
        _count: true,
      });
      return { data: { path, versions, counts } };
    }
    if (req.user.role !== 'STUDENT') throw httpError(403, 'Student access required');
    const s = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: req.user.id } });
    return {
      data: await mapFor(prisma, s.id, s.level, id, (await independentGameUsage(s.id)).exhausted),
    };
  });
  for (const action of ['validate', 'publish'] as const) {
    app.post<{ Params: { id: string } }>('/worlds/:id/path/' + action, auth, async (req) => {
      if (req.user.role !== 'ADMIN') throw httpError(403, 'Administrator required');
      const worldId = world.parse(req.params.id);
      const parsed = definition.safeParse(req.body);
      if (!parsed.success)
        throw httpError(
          400,
          'Invalid field / حقل غير صالح: ' + parsed.error.issues[0].path.join('.')
        );
      const d = parsed.data;
      return prisma.$transaction(async (tx) => {
        await lockWorld(tx, worldId);
        if ((await latest(tx, worldId)).revision !== d.revision)
          throw httpError(409, 'Reload changed path / أعد تحميل المسار');
        await validatePath(tx, worldId, d);
        if (action === 'validate') return { data: d };
        const revision = d.revision + 1;
        await tx.adventurePath.create({
          data: {
            worldId,
            revision,
            metadata: { world: d.world, regions: d.regions },
            stages: {
              create: d.stages.map((s) => ({ key: s.key, versionId: s.versionId, settings: s })),
            },
          },
        });
        await audit(tx, req.user.id, 'GAME_PATH_REVISION', worldId, {
          revision,
          published: d.world.published,
        });
        return { data: { ...d, revision } };
      });
    });
  }
}
