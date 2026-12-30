import { randomUUID } from 'node:crypto';
import { EducationalGameType, type Prisma, type GameStudioRevision } from '@prisma/client';
import { z } from 'zod';
import { parseGameContent } from './educational-games';
import { definition, validatePath } from './adventure';
import { assetPrefix, audioLink, bundled, mediaRefs } from './studio-media';
import { httpError } from './access';

type Tx = Prisma.TransactionClient;
const label = z.string().trim().min(1).max(200),
  note = z.string().trim().max(2000);
const meta = z
  .object({
    tags: note.optional(),
    importKey: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{2,79}$/)
      .optional(),
    courseId: label.optional(),
    lessonId: label.optional(),
    curriculumNodeId: label.optional(),
    rightsEvidence: note.optional(),
    level: label.optional(),
    objective: note.optional(),
    skill: label.optional(),
    difficulty: label.optional(),
    ageMin: z.number().int().nonnegative().optional(),
    ageMax: z.number().int().nonnegative().optional(),
    competency: label.optional(),
    prerequisites: note.optional(),
    fixture: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.ageMin === undefined || v.ageMax === undefined || v.ageMin <= v.ageMax);
export const assetInput = z
  .object({
    title: label,
    category: label,
    previous: z.string().uuid().optional(),
    metadata: z
      .object({
        tags: note,
        source: label,
        rights: z.enum(['ORIGINAL', 'AUTHORIZED', 'LICENSED', 'FIXTURE', 'UNKNOWN']),
        license: note,
        evidence: note,
        use: label,
        language: label,
        transcript: note,
        alt: note,
        decorative: z.boolean(),
        anchorX: z.number().min(0).max(1),
        anchorY: z.number().min(0).max(1),
      })
      .strict(),
  })
  .strict();
export const manifest = z
  .object({
    schema: z.literal(1),
    title: label,
    category: label,
    metadata: meta,
    kind: z.enum(['TEXT', 'ACTIVITY', 'CONFIG', 'PATH', 'ASSET_METADATA']),
    payload: z.unknown(),
  })
  .strict();
export function invalid(message: string): never {
  throw httpError(400, message);
}
const engine = z.nativeEnum(EducationalGameType);
export const binding = z
  .object({ revisionId: z.string().uuid(), itemId: label.optional() })
  .strict();
export function validateGame(data: unknown, expected?: EducationalGameType) {
  try {
    const parsed = parseGameContent(data, expected ?? z.object({ type: engine }).parse(data).type);
    if (parsed.items.some((i) => i.id in Object.prototype)) invalid('Reserved ID');
    return parsed;
  } catch (e) {
    if (e instanceof z.ZodError) throw e;
    throw httpError(400, e instanceof Error ? e.message : 'Invalid content');
  }
}
export async function inspect(tx: Tx, input: z.infer<typeof manifest>) {
  const { metadata: m, kind, payload } = input;
  if (m.courseId && !(await tx.course.count({ where: { id: m.courseId } })))
    invalid('Unknown course / مقرر غير موجود');
  if (
    m.lessonId &&
    (!m.courseId || !(await tx.lesson.count({ where: { id: m.lessonId, courseId: m.courseId } })))
  )
    invalid('Check course and lesson / راجع الدرس والمقرر');
  if (
    m.curriculumNodeId &&
    (!m.courseId ||
      !(await tx.curriculumNode.count({
        where: { id: m.curriculumNodeId, program: { courses: { some: { id: m.courseId } } } },
      })))
  )
    invalid('Curriculum node does not belong to course / تحقق من ارتباط المنهج بالمقرر');
  switch (kind) {
    case 'TEXT':
      return z
        .object({ text: z.string().trim().min(1).max(6000) })
        .strict()
        .parse(payload);
    case 'ASSET_METADATA':
      return assetInput.shape.metadata.parse(payload);
    case 'ACTIVITY': {
      const game = validateGame(payload);
      if (game.items.length !== 1 || 'board' in game)
        invalid('Choose one reusable activity / اختر نشاطاً واحداً');
      return game;
    }
    case 'CONFIG':
      return validateGame(payload);
    case 'PATH': {
      const p = z.object({ worldId: label, path: definition }).strict().parse(payload);
      if (p.path.stages.length > 200 || p.path.regions.length > 100)
        invalid('Split the manifest / قسّم الملف');
      await validatePath(tx, p.worldId, p.path);
      return p;
    }
  }
}
export async function mediaCheck(tx: Tx, payload: unknown, ready: boolean) {
  const refs = mediaRefs(payload);
  const ids: string[] = [],
    legacy: string[] = [];
  for (const [ref, audio] of refs) {
    if (ref.startsWith(assetPrefix))
      ids.push(z.string().uuid().parse(ref.slice(assetPrefix.length)));
    else if (!audio && bundled.has(ref)) continue;
    else if (audio && audioLink(ref)) legacy.push(ref);
    else invalid('Use an existing library reference / اختر ملفاً من المكتبة');
  }
  if (ids.length) {
    const assets = await tx.gameStudioRevision.findMany({
      where: { kind: 'ASSET', id: { in: ids } },
    });
    if (
      assets.length !== ids.length ||
      assets.some(
        (a) =>
          a.status === 'ARCHIVED' ||
          (ready && a.status !== 'PUBLISHED') ||
          refs.get(assetPrefix + a.id) !== ((a.payload as { format: string }).format === 'wav')
      )
    )
      invalid('Missing, mismatched or unpublished asset / ملف مفقود أو غير منشور أو غير مطابق');
  }
  if (
    legacy.length &&
    (await tx.educationalGameAudioAsset.count({
      where: { url: { in: legacy }, ...(ready ? { verifiedAt: { not: null } } : {}) },
    })) !== legacy.length
  )
    invalid('Register and verify recordings / سجّل التسجيلات واعتمدها');
  return ids;
}
export async function check(tx: Tx, row: GameStudioRevision) {
  if ((row.metadata as { fixture?: boolean }).fixture) invalid('Fixture only / للاختبار فقط');
  if (row.family.startsWith('exchange:e743-')) {
    const document = manifest.parse({
      schema: 1,
      kind: row.kind,
      title: row.title,
      category: row.category,
      metadata: row.metadata,
      payload: row.payload,
    });
    const m = document.metadata;
    if (!m.courseId || !m.level || !m.curriculumNodeId || !m.objective || !m.rightsEvidence)
      invalid(
        'Record course, level, curriculum node, objective and rights evidence / أضف المقرر والمستوى وعقدة المنهج والهدف ودليل الحقوق'
      );
    await inspect(tx, document);
  }
  if (row.kind === 'ASSET') {
    const m = assetInput.shape.metadata.parse(row.metadata);
    if (
      ['UNKNOWN', 'FIXTURE'].includes(m.rights) ||
      !m.evidence ||
      (m.rights === 'LICENSED' && !m.license)
    )
      invalid('Rights evidence required / أرفق إثبات الحقوق');
    if (
      !m.decorative &&
      !((row.payload as { format: string }).format === 'wav' ? m.transcript : m.alt)
    )
      invalid('Provide accessible text / أضف نصاً بديلاً');
    return;
  }
  if (row.kind === 'ASSET_METADATA') invalid('Metadata only. Attach a file / أرفق الملف');
  if (row.kind === 'GAME' || row.kind === 'CONFIG' || row.kind === 'ACTIVITY') {
    const game = validateGame(row.payload);
    if (game.type === 'LISTENING_SOUND' && game.items.some((i) => !i.promptAudioUrl))
      invalid('Missing pronunciation / التسجيل مطلوب');
  }
  if (row.kind === 'PATH')
    await inspect(
      tx,
      manifest.parse({
        schema: 1,
        title: row.title,
        category: row.category,
        metadata: row.metadata,
        kind: row.kind,
        payload: row.payload,
      })
    );
  await mediaCheck(tx, row.payload, true);
  if (
    await tx.gameStudioUse.count({
      where: { consumerId: row.id, source: { status: { not: 'PUBLISHED' } } },
    })
  )
    invalid('Publish sources first / انشر المصادر أولاً');
}
export async function revision(
  tx: Tx,
  actor: string,
  body: {
    title: string;
    kind: string;
    category: string;
    metadata: Prisma.InputJsonValue;
    payload: Prisma.InputJsonValue;
    id?: string;
    previous?: string;
    importKey?: string;
  },
  refs: string[]
) {
  const { previous, importKey, ...data } = body;
  const old = previous
    ? await tx.gameStudioRevision.findUniqueOrThrow({ where: { id: previous } })
    : null;
  if (old?.family.startsWith('exchange:') && old.family !== 'exchange:' + importKey)
    invalid('Keep the original import key / احتفظ بمعرف الاستيراد');
  if (old && old.kind !== data.kind) invalid('Revision type mismatch');
  return tx.gameStudioRevision.create({
    data: {
      ...data,
      authorId: actor,
      family: old?.family ?? (importKey ? 'exchange:' + importKey : randomUUID()),
      revision: (old?.revision ?? 0) + 1,
      sources: { create: refs.map((sourceId) => ({ sourceId })) },
    },
  });
}
export async function decision(
  tx: Tx,
  row: GameStudioRevision,
  actorId: string,
  status: string,
  feedback: string
) {
  const transitions: Record<string, string[]> = {
    DRAFT: ['REVIEW', 'ARCHIVED'],
    REVIEW: ['CHANGES', 'APPROVED'],
    CHANGES: ['ARCHIVED'],
    APPROVED: ['PUBLISHED', 'ARCHIVED'],
    PUBLISHED: ['ARCHIVED'],
  };
  if (!transitions[row.status]?.includes(status))
    throw httpError(409, 'Invalid review transition / حالة مراجعة غير صالحة');
  if (status === 'APPROVED' || status === 'PUBLISHED') await check(tx, row);
  if (
    status === 'ARCHIVED' &&
    ((row.versionId && row.status === 'PUBLISHED') ||
      (await tx.gameStudioUse.count({ where: { sourceId: row.id } })))
  )
    throw httpError(409, 'In use / قيد الاستخدام');
  return tx.gameStudioRevision.update({
    where: { id: row.id, status: row.status },
    data: { status, decisions: { create: { actorId, status, feedback } } },
  });
}
