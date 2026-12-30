import { isDeepStrictEqual } from 'node:util';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import {
  assetInput,
  check,
  decision,
  inspect,
  invalid,
  manifest,
  mediaCheck,
  revision,
  validateGame,
} from '../lib/studio';
import { bundled, configured, download, resolveMedia, storeAsset } from '../lib/studio-media';
import {
  createPresentation,
  presentGame,
  parsePresentation,
  validatePresentedAnswer,
  revealMemoryCard,
} from '../lib/game-play';
import { latest } from '../lib/adventure';

export async function studioRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', async (req, reply) => {
    if (req.user.role !== 'ADMIN') throw httpError(403, 'Admin required');
    reply.header('Cache-Control', 'private, no-store');
  });
  app.get('/', async (req) => {
    const q = z
      .object({
        q: z.string().trim().max(120).optional(),
        category: z.string().optional(),
        status: z.string().optional(),
        kind: z.string().optional(),
        engine: z.string().optional(),
        level: z.string().optional(),
        courseId: z.string().optional(),
        offset: z.coerce.number().int().min(0).default(0),
      })
      .parse(req.query);
    const where = {
      category: q.category,
      status: q.status,
      kind: q.kind,
      ...(q.q
        ? {
            OR: [
              { title: { contains: q.q, mode: 'insensitive' as const } },
              { metadata: { path: ['tags'], string_contains: q.q } },
              { metadata: { path: ['objective'], string_contains: q.q } },
            ],
          }
        : {}),
      AND: [
        ...(q.engine
          ? [{ OR: [{ category: q.engine }, { payload: { path: ['type'], equals: q.engine } }] }]
          : []),
        ...(q.courseId
          ? [
              {
                OR: [
                  { metadata: { path: ['courseId'], equals: q.courseId } },
                  { version: { game: { world: { courses: { some: { courseId: q.courseId } } } } } },
                ],
              },
            ]
          : []),
        ...['level'].flatMap((k) => {
          const v = k === 'level' ? q.level : q.courseId;
          return v ? [{ metadata: { path: [k], equals: v } }] : [];
        }),
      ],
    };
    const [rows, count, courses, worlds, versions, legacy] = await Promise.all([
      prisma.gameStudioRevision.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.offset,
        take: 30,
        include: {
          usages: { select: { consumer: { select: { title: true, revision: true, id: true } } } },
          sources: { select: { sourceId: true } },
          decisions: {
            orderBy: { createdAt: 'desc' },
            include: { actor: { select: { name: true } } },
          },
          version: { select: { version: true, publishedAt: true, gameId: true } },
        },
      }),
      prisma.gameStudioRevision.count({ where }),
      prisma.course.findMany({
        select: { id: true, title: true, lessons: { select: { id: true, title: true } } },
      }),
      prisma.educationalGameWorld.findMany({
        select: {
          id: true,
          title: true,
          publishedAt: true,
          courses: { select: { courseId: true } },
          games: {
            select: { id: true, title: true, type: true, difficulty: true, instructions: true },
          },
          paths: {
            orderBy: { revision: 'desc' },
            take: 1,
            select: { metadata: true, _count: { select: { stages: true } } },
          },
        },
      }),
      prisma.educationalGameVersion.findMany({
        select: {
          id: true,
          gameId: true,
          version: true,
          publishedAt: true,
          stageOnly: true,
          studio: { select: { status: true, id: true } },
          pathStages: { select: { key: true } },
        },
      }),
      prisma.educationalGameAudioAsset.findMany({
        select: { id: true, label: true, url: true, verifiedAt: true },
      }),
    ]);
    const data = await Promise.all(
      rows.map(async (row) => {
        let issue = '';
        try {
          await check(prisma, row);
        } catch (e) {
          issue =
            e instanceof z.ZodError
              ? e.issues[0].path.join('.')
              : e instanceof Error && 'statusCode' in e
                ? e.message
                : 'Check content / راجع المحتوى';
        }
        return { ...row, issue };
      })
    );
    return {
      data: {
        rows: data,
        count,
        courses,
        worlds,
        versions,
        legacy,
        bundled: [...bundled],
        storage: configured(),
      },
    };
  });
  app.get<{ Params: { id: string } }>('/path/:id', async (r) => ({
    data: {
      schema: 1,
      kind: 'PATH',
      category: 'PATH',
      title: 'Path',
      metadata: {},
      payload: { worldId: r.params.id, path: await latest(prisma, r.params.id) },
    },
  }));
  app.get<{ Params: { id: string } }>('/version/:id', async (r) => {
    const v = await prisma.educationalGameVersion.findUniqueOrThrow({
      where: { id: r.params.id },
      include: { game: true },
    });
    return {
      data: {
        schema: 1,
        title: v.game.title,
        category: v.game.type,
        kind: 'CONFIG',
        metadata: {},
        payload: v.content,
      },
    };
  });
  app.post('/exchange', { bodyLimit: 524288 }, async (r) => {
    const { save, previous, document } = z
      .object({ save: z.boolean(), previous: z.string().uuid().optional(), document: manifest })
      .strict()
      .parse(r.body);
    const payload = await inspect(prisma, document);
    const refs = await mediaCheck(prisma, payload, false);
    const importKey = document.metadata.importKey;
    if (importKey) {
      const family = 'exchange:' + importKey;
      const current = await prisma.gameStudioRevision.findFirst({
        where: { family },
        orderBy: { revision: 'desc' },
      });
      if (previous && current?.id !== previous)
        throw httpError(409, 'Check source revision / راجع النسخة الأصلية');
      if (current && !previous) {
        if (
          current.kind !== document.kind ||
          current.title !== document.title ||
          current.category !== document.category ||
          !isDeepStrictEqual(current.payload, payload) ||
          !isDeepStrictEqual(current.metadata, document.metadata)
        )
          throw httpError(409, 'Import conflict / تعارض مع نسخة موجودة');
        return { data: save ? current : { ...document, payload }, existing: true };
      }
    }
    if (!save) return { data: { ...document, payload } };
    return {
      data: await revision(
        prisma,
        r.user.id,
        {
          previous,
          importKey,
          kind: document.kind,
          title: document.title,
          category: document.category,
          metadata: document.metadata,
          payload,
        },
        refs
      ),
    };
  });
  app.post('/assets', async (r) => {
    const f = await r.file({ limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1 } });
    if (!f) invalid('File required');
    const input = await f.toBuffer(),
      field = f.fields.details;
    if (
      f.file.truncated ||
      !field ||
      Array.isArray(field) ||
      field.type !== 'field' ||
      typeof field.value !== 'string' ||
      field.value.length > 16000
    )
      invalid('Asset details required');
    let info: unknown;
    try {
      info = JSON.parse(field.value);
    } catch {
      invalid('Invalid asset details');
    }
    const data = assetInput.parse(info);
    if (
      data.previous &&
      !(await prisma.gameStudioRevision.count({ where: { kind: 'ASSET', id: data.previous } }))
    )
      invalid('Unknown asset');
    const stored = await storeAsset(input, f.mimetype);
    return { data: await revision(prisma, r.user.id, { ...data, ...stored, kind: 'ASSET' }, []) };
  });
  app.get<{ Params: { id: string } }>('/assets/:id', async (r) => {
    const row = await prisma.gameStudioRevision.findFirstOrThrow({
      where: { id: r.params.id, kind: 'ASSET' },
    });
    return { data: download(row.id, (row.payload as { format: string }).format) };
  });
  app.post('/review', async (r) => {
    const { id, status, feedback } = z
      .object({
        id: z.string().uuid(),
        status: z.enum(['REVIEW', 'APPROVED', 'CHANGES', 'PUBLISHED', 'ARCHIVED']),
        feedback: z.string().trim().min(1).max(1500),
      })
      .strict()
      .parse(r.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const row = await tx.gameStudioRevision.findUniqueOrThrow({ where: { id } });
        if (row.kind === 'GAME' && status === 'PUBLISHED') invalid('Use the game publish action');
        return decision(tx, row, r.user.id, status, feedback);
      }),
    };
  });
  app.post('/try', { bodyLimit: 786432 }, async (r) => {
    const input = z
      .object({
        config: z.unknown(),
        presentation: z.unknown(),
        itemId: z.string().max(80),
        response: z.unknown(),
        flip: z.string().uuid().optional(),
      })
      .strict()
      .parse(r.body);
    const content = validateGame(input.config);
    await mediaCheck(prisma, content, false);
    const p = parsePresentation(input.presentation);
    try {
      if (input.flip)
        return {
          data: await resolveMedia(revealMemoryCard(content, p, input.itemId, input.flip), true),
        };
      return { data: validatePresentedAnswer(content, p, input.itemId, input.response) };
    } catch {
      invalid('Check the answer / راجع الإجابة');
    }
  });
  app.post('/preview', async (r) => {
    const content = validateGame(r.body);
    await mediaCheck(prisma, content, false);
    const p = createPresentation(content);
    return {
      data: await resolveMedia({ content: presentGame(content, p), presentation: p }, true),
    };
  });
}
