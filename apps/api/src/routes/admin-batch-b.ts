import { currencies } from '../lib/finance';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit } from '../lib/academy-operations';

const key = z.string().min(1).max(100);
const title = z.string().trim().min(2).max(200);
const description = z.string().trim().max(5000);
const programInput = z.object({
  title,
  description: description.default(''),
  audience: z.enum(['ALL', 'ARABIC_SPEAKERS', 'NON_ARABIC_SPEAKERS']).default('ALL'),
});
const nodeInput = z.object({
  kind: z.enum(['LEVEL', 'UNIT', 'LESSON', 'SKILL']),
  title,
  description: description.default(''),
  parentId: key.nullable().default(null),
  position: z.number().int().min(0).max(10000),
  assetIds: z.array(key).max(50).default([]),
  gameIds: z.array(key).max(50).default([]),
});
const assetInput = z.object({
  title,
  description: description.default(''),
  type: z.enum(['VIDEO', 'PDF', 'IMAGE', 'EXERCISE']),
  url: z
    .string()
    .url()
    .max(2000)
    .refine((value) => /^https?:\/\//i.test(value), 'استخدم رابط HTTP أو HTTPS'),
  approved: z.boolean().default(false),
});

export async function adminBatchBRoutes(app: FastifyInstance) {
  app.get('/batch-b/overview', async () => {
    const [
      programs,
      assets,
      courses,
      applications,
      sessions,
      questions,
      rubrics,
      attempts,
      teachers,
      students,
      games,
    ] = await Promise.all([
      prisma.curriculumProgram.findMany({
        include: { nodes: { orderBy: { position: 'asc' } }, _count: { select: { courses: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.educationalAsset.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.course.findMany({
        include: {
          teacher: { select: { user: { select: { name: true } } } },
          curriculum: { select: { title: true } },
          progressionRules: { orderBy: { id: 'asc' } },
          _count: { select: { enrollments: true, classSessions: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.courseApplication.findMany({
        include: {
          student: { select: { user: { select: { name: true } } } },
          parent: { select: { user: { select: { name: true } } } },
          course: { select: { title: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.classSession.findMany({
        include: {
          course: { select: { title: true } },
          teacher: { select: { user: { select: { name: true } } } },
        },
        orderBy: { scheduledAt: 'desc' },
        take: 200,
      }),
      prisma.placementQuestion.findMany({ orderBy: { position: 'asc' } }),
      prisma.placementRubric.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.placementAttempt.findMany({
        select: {
          id: true,
          status: true,
          createdAt: true,
          recommendedLevel: true,
          student: { select: { age: true, user: { select: { name: true } } } },
          assignedTeacher: { select: { user: { select: { name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.teacherProfile.findMany({
        select: { id: true, user: { select: { name: true } } },
        orderBy: { user: { name: 'asc' } },
      }),
      prisma.studentProfile.findMany({
        where: { parentId: { not: null } },
        select: { id: true, user: { select: { name: true } } },
        orderBy: { user: { name: 'asc' } },
      }),
      prisma.educationalGame.findMany({
        where: { versions: { some: { publishedAt: { not: null } } } },
        select: { id: true, title: true },
        orderBy: { title: 'asc' },
      }),
    ]);
    return {
      data: {
        programs,
        assets,
        courses,
        currencies,
        applications,
        sessions,
        questions,
        rubrics,
        attempts,
        teachers,
        students,
        games,
      },
    };
  });

  app.post('/batch-b/programs', async (request, reply) => {
    const body = programInput.parse(request.body);
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.curriculumProgram.create({ data: body });
      await audit(tx, request.user.id, 'CURRICULUM_CREATED', row.id);
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  app.patch<{ Params: { id: string } }>('/batch-b/programs/:id', async (request) => {
    const body = programInput
      .partial()
      .extend({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional() })
      .parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const current = await tx.curriculumProgram.findUnique({ where: { id: request.params.id } });
        if (!current) throw httpError(404, 'المنهج غير موجود');
        if (
          body.status === 'PUBLISHED' &&
          !(await tx.curriculumNode.count({ where: { programId: current.id, kind: 'LESSON' } }))
        )
          throw httpError(409, 'أضف درسًا قبل النشر');
        const row = await tx.curriculumProgram.update({ where: { id: current.id }, data: body });
        await audit(tx, request.user.id, 'CURRICULUM_UPDATED', row.id, { status: row.status });
        return row;
      }),
    };
  });
  app.post<{ Params: { id: string } }>('/batch-b/programs/:id/nodes', async (request, reply) => {
    const body = nodeInput.parse(request.body);
    const row = await prisma.$transaction(async (tx) => {
      const program = await tx.curriculumProgram.findUnique({ where: { id: request.params.id } });
      if (!program) throw httpError(404, 'المنهج غير موجود');
      if (program.status === 'ARCHIVED') throw httpError(409, 'المنهج مؤرشف');
      const parent = body.parentId
        ? await tx.curriculumNode.findFirst({ where: { id: body.parentId, programId: program.id } })
        : null;
      if (body.parentId && !parent) throw httpError(404, 'العنصر الأب غير موجود في المنهج');
      const expected = { LEVEL: null, UNIT: 'LEVEL', LESSON: 'UNIT', SKILL: 'LESSON' }[body.kind];
      if ((parent?.kind ?? null) !== expected) throw httpError(400, 'ترتيب هيكل المنهج غير صالح');
      if (
        body.assetIds.length !== new Set(body.assetIds).size ||
        body.gameIds.length !== new Set(body.gameIds).size
      )
        throw httpError(400, 'تكرار المرفقات');
      if (
        (await tx.educationalAsset.count({
          where: { id: { in: body.assetIds }, approved: true },
        })) !== body.assetIds.length
      )
        throw httpError(400, 'اختر موادًا تعليمية معتمدة');
      if (
        (await tx.educationalGame.count({
          where: { id: { in: body.gameIds }, versions: { some: { publishedAt: { not: null } } } },
        })) !== body.gameIds.length
      )
        throw httpError(400, 'اختر ألعابًا منشورة');
      const saved = await tx.curriculumNode.create({
        data: {
          programId: program.id,
          parentId: body.parentId,
          kind: body.kind,
          title: body.title,
          description: body.description,
          position: body.position,
          requirements: { assetIds: body.assetIds, gameIds: body.gameIds },
        },
      });
      await audit(tx, request.user.id, 'CURRICULUM_NODE_CREATED', saved.id);
      return saved;
    });
    return reply.code(201).send({ data: row });
  });
  app.patch<{ Params: { id: string } }>('/batch-b/nodes/:id', async (request) => {
    const body = nodeInput
      .pick({ title: true, description: true, position: true })
      .partial()
      .parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const current = await tx.curriculumNode.findUnique({ where: { id: request.params.id } });
        if (!current) throw httpError(404, 'العنصر غير موجود');
        await tx.$queryRaw`SELECT id FROM "CurriculumProgram" WHERE id = ${current.programId} FOR UPDATE`;
        if (body.position !== undefined) {
          const siblings = await tx.curriculumNode.findMany({
            where: { programId: current.programId, parentId: current.parentId },
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
          });
          const ordered = siblings.filter((node) => node.id !== current.id);
          ordered.splice(Math.min(body.position, ordered.length), 0, current);
          for (const [position, node] of ordered.entries())
            if (node.position !== position)
              await tx.curriculumNode.update({ where: { id: node.id }, data: { position } });
        }
        const saved = await tx.curriculumNode.update({
          where: { id: current.id },
          data: { title: body.title, description: body.description },
        });
        await audit(tx, request.user.id, 'CURRICULUM_NODE_UPDATED', saved.id);
        return saved;
      }),
    };
  });
  app.post('/batch-b/assets', async (request, reply) => {
    const body = assetInput.parse(request.body);
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.educationalAsset.create({ data: body });
      await audit(tx, request.user.id, 'EDUCATIONAL_ASSET_CREATED', row.id);
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  app.patch<{ Params: { id: string } }>('/batch-b/assets/:id', async (request) => {
    const body = assetInput.partial().parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const current = await tx.educationalAsset.findUnique({ where: { id: request.params.id } });
        if (!current) throw httpError(404, 'المادة غير موجودة');
        if (
          body.approved === false &&
          (await tx.courseContent.count({ where: { contentUrl: current.url } }))
        )
          throw httpError(409, 'المادة مرتبطة بدورة؛ راجع أثر إلغاء الاعتماد أولًا');
        const saved = await tx.educationalAsset.update({ where: { id: current.id }, data: body });
        await audit(tx, request.user.id, 'EDUCATIONAL_ASSET_UPDATED', saved.id, {
          approved: saved.approved,
        });
        return saved;
      }),
    };
  });
  app.post<{ Params: { id: string } }>('/batch-b/courses/:id/content', async (request, reply) => {
    const body = z
      .object({
        assetId: key,
        order: z.number().int().min(0).max(10000),
        requiresApproval: z.boolean().default(false),
      })
      .parse(request.body);
    const saved = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Course" WHERE id = ${request.params.id} FOR UPDATE`;
      const [course, asset] = await Promise.all([
        tx.course.findUnique({ where: { id: request.params.id } }),
        tx.educationalAsset.findFirst({ where: { id: body.assetId, approved: true } }),
      ]);
      if (!course || !asset) throw httpError(404, 'الدورة أو المادة المعتمدة غير موجودة');
      const existing = await tx.courseContent.findFirst({
        where: { courseId: course.id, contentUrl: asset.url },
      });
      if (existing) return existing;
      const row = await tx.courseContent.create({
        data: {
          courseId: course.id,
          title: asset.title,
          description: asset.description,
          type: asset.type,
          contentUrl: asset.url,
          order: body.order,
          duration: 0,
          requiresApproval: body.requiresApproval,
        },
      });
      await audit(tx, request.user.id, 'COURSE_CONTENT_ADDED', row.id, {
        courseId: course.id,
        assetId: asset.id,
      });
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  app.post('/batch-b/rubrics', async (request, reply) => {
    const body = z
      .object({
        title,
        skills: z
          .array(
            z.object({
              key: z.string().regex(/^[a-z][a-z0-9_]{0,40}$/),
              label: title,
              options: z.array(z.string().trim().min(1).max(100)).min(2).max(12),
              weight: z.number().min(0).max(100),
            })
          )
          .min(1)
          .max(12),
        levels: z
          .array(z.object({ name: title, minimum: z.number().min(0).max(100) }))
          .min(1)
          .max(20),
        active: z.boolean().default(false),
      })
      .parse(request.body);
    const weight = body.skills.reduce((sum, skill) => sum + skill.weight, 0);
    if (Math.abs(weight - 100) > 0.001)
      throw httpError(400, 'مجموع أوزان المهارات يجب أن يساوي 100');
    if (
      new Set(body.skills.map((skill) => skill.key)).size !== body.skills.length ||
      new Set(body.levels.map((level) => level.name)).size !== body.levels.length
    )
      throw httpError(400, 'المهارات أو المستويات مكررة');
    if (new Set(body.levels.map((level) => level.minimum)).size !== body.levels.length)
      throw httpError(400, 'عتبات المستويات مكررة');
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.placementRubric.create({
        data: {
          title: body.title,
          active: body.active,
          skills: body.skills.map(({ key, label, options }) => ({ key, label, options })),
          levels: body.levels.map((level) => level.name),
          weights: Object.fromEntries(body.skills.map((skill) => [skill.key, skill.weight])),
          thresholds: Object.fromEntries(body.levels.map((level) => [level.name, level.minimum])),
        },
      });
      await audit(tx, request.user.id, 'PLACEMENT_RUBRIC_CREATED', row.id);
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  app.patch<{ Params: { id: string } }>('/batch-b/rubrics/:id', async (request) => {
    const body = z.object({ active: z.boolean() }).parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const current = await tx.placementRubric.findUnique({ where: { id: request.params.id } });
        if (!current) throw httpError(404, 'معيار التقييم غير موجود');
        const row = await tx.placementRubric.update({ where: { id: current.id }, data: body });
        await audit(tx, request.user.id, 'PLACEMENT_RUBRIC_STATUS', row.id, { active: row.active });
        return row;
      }),
    };
  });
  app.patch<{ Params: { id: string } }>('/batch-b/sessions/:id/teacher', async (request) => {
    const { teacherId, reason } = z
      .object({ teacherId: key, reason: z.string().trim().min(3).max(1000) })
      .parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "ClassSession" WHERE id = ${request.params.id} FOR UPDATE`;
        const session = await tx.classSession.findUnique({ where: { id: request.params.id } });
        if (!session) throw httpError(404, 'الحصة غير موجودة');
        if (session.status !== 'SCHEDULED')
          throw httpError(409, 'لا يمكن تغيير معلم حصة بدأت أو انتهت');
        if (!(await tx.teacherProfile.findUnique({ where: { id: teacherId } })))
          throw httpError(404, 'المعلم غير موجود');
        await tx.$queryRaw`SELECT id FROM "TeacherProfile" WHERE id = ${teacherId} FOR UPDATE`;
        const end = new Date(session.scheduledAt.getTime() + session.durationMinutes * 60000);
        const others = await tx.classSession.findMany({
          where: {
            teacherId,
            id: { not: session.id },
            status: { in: ['SCHEDULED', 'LIVE'] },
            scheduledAt: { lt: end },
          },
        });
        if (
          others.some(
            (other) =>
              other.scheduledAt.getTime() + other.durationMinutes * 60000 >
              session.scheduledAt.getTime()
          )
        )
          throw httpError(409, 'المعلم لديه حصة متعارضة');
        const saved = await tx.classSession.update({
          where: { id: session.id },
          data: { teacherId, changeReason: reason },
        });
        await audit(tx, request.user.id, 'CLASSROOM_TEACHER_REASSIGNED', saved.id, {
          previousTeacherId: session.teacherId,
          teacherId,
          reason,
        });
        return saved;
      }),
    };
  });
}
