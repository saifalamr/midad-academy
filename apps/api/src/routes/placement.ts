import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { parentFor, requireAdmin, audit } from '../lib/academy-operations';

const id = z.string().min(1).max(100);
const questionBody = z.object({ prompt: z.string().trim().min(3).max(1000), stimulus: z.string().trim().max(300).optional(), choices: z.array(z.string().trim().min(1).max(300)).min(2).max(6), images: z.array(z.string().regex(/^\/stitch\/[a-zA-Z0-9_.-]+\.png$/)).min(2).max(6).optional(), position: z.number().int().min(0).max(1000), active: z.boolean().default(true) });
const attemptSelect = { id: true, studentId: true, courseId: true, status: true, answers: true, recommendedLevel: true, teacherNote: true, skillRatings: true, publishedAt: true, createdAt: true, reviewedAt: true, student: { select: { user: { select: { name: true } } } }, slots: { select: { id: true, startsAt: true, durationMinutes: true, teacher: { select: { user: { select: { name: true } } } } } } } as const;

export async function placementRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.get('/questions', async () => ({ data: await prisma.placementQuestion.findMany({ where: { active: true }, select: { id: true, prompt: true, stimulus: true, choices: true, images: true, position: true }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] }) }));
  app.get('/questions/manage', async (request) => { requireAdmin(request.user); return { data: await prisma.placementQuestion.findMany({ orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] }) }; });
  app.post('/questions', async (request, reply) => {
    requireAdmin(request.user);
    const body = questionBody.parse(request.body);
    if (body.images && body.images.length !== body.choices.length) throw httpError(400, 'صور الخيارات لا تطابق عدد الخيارات');
    const item = await prisma.placementQuestion.create({ data: body });
    return reply.status(201).send({ data: item });
  });
  app.patch<{ Params: { id: string } }>('/questions/:id', async (request) => {
    requireAdmin(request.user);
    const body = questionBody.partial().parse(request.body);
    const current = await prisma.placementQuestion.findUnique({ where: { id: request.params.id }, select: { choices: true, images: true } });
    if (!current) throw httpError(404, 'السؤال غير موجود');
    const images = body.images ?? current.images;
    const choices = body.choices ?? current.choices;
    if (Array.isArray(images) && Array.isArray(choices) && images.length !== choices.length) throw httpError(400, 'صور الخيارات لا تطابق عدد الخيارات');
    return { data: await prisma.placementQuestion.update({ where: { id: request.params.id }, data: body }) };
  });
  app.post('/attempts', async (request, reply) => {
    const parent = await parentFor(request.user);
    const body = z.object({ studentId: id, courseId: id.optional(), answers: z.array(z.object({ questionId: id, choice: z.number().int().min(0).max(5) })).min(1).max(50) }).parse(request.body);
    const child = await prisma.studentProfile.findFirst({ where: { id: body.studentId, parentId: parent.id } });
    if (!child) throw httpError(404, 'اختر طفلًا من حسابك');
    const questions = await prisma.placementQuestion.findMany({ where: { active: true }, select: { id: true, prompt: true, stimulus: true, choices: true } });
    if (!questions.length) throw httpError(409, 'لم تنشر الإدارة أسئلة التقييم بعد');
    const expected = new Map(questions.map(q => [q.id, q]));
    const answered = new Set<string>();
    const answers: { questionId: string; prompt: string; stimulus: string | null; choice: number; choiceText: string }[] = [];
    for (const answer of body.answers) {
      const question = expected.get(answer.questionId);
      if (!question || !Array.isArray(question.choices) || answer.choice >= question.choices.length || answered.has(answer.questionId)) throw httpError(400, 'إجابة التقييم غير صالحة');
      answered.add(answer.questionId);
      answers.push({ questionId: question.id, prompt: question.prompt, stimulus: question.stimulus, choice: answer.choice, choiceText: String(question.choices[answer.choice]) });
    }
    if (answered.size !== questions.length) throw httpError(400, 'أجب عن جميع الأسئلة');
    if (body.courseId && !(await prisma.course.findUnique({ where: { id: body.courseId }, select: { id: true } }))) throw httpError(404, 'الدورة غير موجودة');
    const attempt = await prisma.placementAttempt.create({ data: { parentId: parent.id, studentId: child.id, courseId: body.courseId, answers } });
    return reply.status(201).send({ data: attempt });
  });
  app.get('/attempts', async (request) => {
    const where = request.user.role === 'ADMIN' ? {} : request.user.role === 'TEACHER' ? { OR: [{ assignedTeacher: { userId: request.user.id } }, { course: { teacher: { userId: request.user.id } } }, { slots: { some: { teacher: { userId: request.user.id } } } }] } : { parent: { userId: request.user.id }, student: { parent: { userId: request.user.id } } };
    if (!['ADMIN','TEACHER','PARENT'].includes(request.user.role)) throw httpError(403, 'غير مصرح');
    return { data: await prisma.placementAttempt.findMany({ where, select: attemptSelect, orderBy: { createdAt: 'desc' }, take: 100 }) };
  });
  app.patch<{ Params: { id: string } }>('/attempts/:id/assign', async (request) => {
    requireAdmin(request.user);
    const { teacherId } = z.object({ teacherId: id }).parse(request.body);
    if (!(await prisma.teacherProfile.findUnique({ where: { id: teacherId }, select: { id: true } }))) throw httpError(404, 'المعلم غير موجود');
    return { data: await prisma.placementAttempt.update({ where: { id: request.params.id }, data: { assignedTeacherId: teacherId } }) };
  });
  app.patch<{ Params: { id: string } }>('/attempts/:id/review', async (request) => {
    if (request.user.role !== 'TEACHER') throw httpError(403, 'مراجعة المستوى من المعلم فقط');
    const body = z.object({ recommendedLevel: z.string().trim().min(2).max(100), teacherNote: z.string().trim().max(3000).default('') }).parse(request.body);
    const attempt = await prisma.placementAttempt.findUnique({ where: { id: request.params.id }, include: { assignedTeacher: { select: { userId: true } }, course: { select: { teacher: { select: { userId: true } } } }, slots: { select: { teacher: { select: { userId: true } } } } } });
    if (!attempt) throw httpError(404, 'التقييم غير موجود');
    if (attempt.assignedTeacher?.userId !== request.user.id && attempt.course?.teacher.userId !== request.user.id && !attempt.slots.some(s => s.teacher.userId === request.user.id)) throw httpError(403, 'التقييم غير مسند إليك');
    return { data: await prisma.$transaction(async tx => { const result = await tx.placementAttempt.update({ where: { id: attempt.id }, data: { ...body, status: 'REVIEWED', reviewerId: request.user.id, reviewedAt: new Date() } }); await audit(tx, request.user.id, 'PLACEMENT_REVIEWED', result.id, { studentId: result.studentId }); return result; }) };
  });
  app.get('/slots', async (request) => {
    if (!['ADMIN','PARENT'].includes(request.user.role)) throw httpError(403, 'غير مصرح');
    return { data: await prisma.teacherAssessmentSlot.findMany({ where: request.user.role === 'ADMIN' ? { startsAt: { gt: new Date() } } : { startsAt: { gt: new Date() }, studentId: null }, select: { id: true, startsAt: true, durationMinutes: true, studentId: true, teacher: { select: { user: { select: { name: true, avatarUrl: true } } } } }, orderBy: { startsAt: 'asc' }, take: 100 }) };
  });
  app.post('/slots', async (request, reply) => {
    requireAdmin(request.user);
    const body = z.object({ teacherId: id, startsAt: z.coerce.date(), durationMinutes: z.number().int().min(15).max(180) }).parse(request.body);
    if (body.startsAt <= new Date()) throw httpError(400, 'اختر موعدًا قادمًا');
    if (!(await prisma.teacherProfile.findUnique({ where: { id: body.teacherId } }))) throw httpError(404, 'المعلم غير موجود');
    return reply.status(201).send({ data: await prisma.teacherAssessmentSlot.create({ data: body }) });
  });
  app.post<{ Params: { id: string } }>('/slots/:id/book', async (request) => {
    const body = z.object({ studentId: id, attemptId: id.optional() }).parse(request.body);
    const parent = request.user.role === 'ADMIN' ? null : await parentFor(request.user);
    return { data: await prisma.$transaction(async tx => {
      const child = await tx.studentProfile.findUnique({ where: { id: body.studentId }, select: { parentId: true } });
      if (!child?.parentId || (parent && child.parentId !== parent.id)) throw httpError(404, 'الطفل غير موجود');
      const attempt = body.attemptId ? await tx.placementAttempt.findFirst({ where: { id: body.attemptId, studentId: body.studentId, parentId: child.parentId } }) : null;
      if (body.attemptId && !attempt) throw httpError(404, 'التقييم لا يتبع الطفل');
      const booked = await tx.teacherAssessmentSlot.updateMany({ where: { id: request.params.id, studentId: null, startsAt: { gt: new Date() } }, data: { studentId: body.studentId, parentId: child.parentId, attemptId: attempt?.id } });
      if (booked.count !== 1) throw httpError(409, 'الموعد غير متاح');
      const slot = await tx.teacherAssessmentSlot.findUniqueOrThrow({ where: { id: request.params.id } });
      await audit(tx, request.user.id, 'PLACEMENT_SLOT_BOOKED', slot.id, { studentId: body.studentId });
      return slot;
    }) };
  });
  app.get('/bookings', async (request) => {
    const parent = request.user.role === 'ADMIN' ? null : await parentFor(request.user);
    return { data: await prisma.teacherAssessmentSlot.findMany({ where: parent ? { parentId: parent.id, student: { parentId: parent.id } } : { studentId: { not: null } }, select: { id: true, startsAt: true, durationMinutes: true, studentId: true, attemptId: true, teacher: { select: { user: { select: { name: true } } } } }, orderBy: { startsAt: 'asc' }, take: 100 }) };
  });
}
