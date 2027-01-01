import { registerPrivateRoom } from './privateRoom';
import { registerAdventurer } from './adventurer';
import { entitled, accessState } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { getLessonAccess } from '../lib/lessonAccess';

const levelSchema = z.object({ level: z.string().trim().min(1).max(80) }).strict();
const rewardSchema = z.object({ xp: z.number().int().min(0), coins: z.number().int().min(0), coursePoints: z.number().int().min(0), enabled: z.boolean() }).strict();
const courseSettingsSchema = z.object({ sequentialLessons: z.boolean() }).strict();
const notificationSchema = z.object({ studentId: z.string().cuid(), title: z.string().trim().min(1).max(160), body: z.string().trim().min(1).max(1000), href: z.string().regex(/^\/(?!\/)[^\r\n]*$/).max(500).optional() }).strict();
const cosmeticKind = z.enum(['FRAME', 'TITLE', 'AVATAR', 'BACKGROUND', 'NAME_EFFECT']);
const cosmeticSchema = z.object({ kind: cosmeticKind, name: z.string().trim().min(1).max(80), imageUrl: z.string().regex(/^(https:\/\/|\/[^/])/).max(2048).nullable().optional(), colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional() }).strict();

export async function studentExperienceRoutes(app: FastifyInstance) {
  registerAdventurer(app);
  registerPrivateRoom(app);
  async function studentFor(userId: string) {
    return prisma.studentProfile.findUnique({ where: { userId }, select: { id: true, level: true, totalPoints: true, uiLanguage: true, uiTheme: true, autoSpeak: true, user: { select: { name: true, avatarUrl: true } } } });
  }

  app.get('/schedule', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT')
      return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const sessions = await prisma.classSession.findMany({
      where: {
        status: { in: ['SCHEDULED', 'LIVE', 'COMPLETED'] },
        OR: [{ individualStudentId: null }, { individualStudentId: student.id }],
        course: { enrollments: { some: { studentId: student.id, ...entitled() } } },
        scheduledAt: {
          gte: new Date(Date.now() - 30 * 86400000),
          lte: new Date(Date.now() + 90 * 86400000),
        },
      },
      select: {
        id: true,
        courseId: true,
        title: true,
        scheduledAt: true,
        durationMinutes: true,
        status: true,
        course: { select: { title: true, timeZone: true } },
        teacher: { select: { user: { select: { name: true, avatarUrl: true } } } },
        materials: { select: { id: true, title: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 150,
    });
    const enrollments = await prisma.enrollment.findMany({
      where: {
        studentId: student.id,
        ...entitled(),
        courseId: { in: [...new Set(sessions.map((s) => s.courseId))] },
      },
      select: { courseId: true, enrolledAt: true },
    });
    const enrolledAt = new Map(enrollments.map((e) => [e.courseId, e.enrolledAt]));
    return {
      data: sessions.filter(
        (s) => (enrolledAt.get(s.courseId)?.getTime() ?? Infinity) <= s.scheduledAt.getTime()
      ),
    };
  });

  app.get('/overview', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const [enrollments, rewardTotals, notifications, unreadCount, achievements, achievementCount, upcoming, selectedAvatar] = await Promise.all([
      prisma.enrollment.findMany({ where: { studentId: student.id, ...entitled() }, include: { course: { include: { teacher: { include: { user: { select: { name: true, avatarUrl: true } } } }, content: { orderBy: [{ order: 'asc' }, { id: 'asc' }], include: { learningStates: { where: { studentId: student.id }, select: { completedAt: true } }, unlocks: { where: { studentId: student.id }, select: { approvedAt: true } } } } } } }, orderBy: { enrolledAt: 'desc' } }),
      prisma.studentRewardEvent.aggregate({ where: { studentId: student.id }, _sum: { coins: true, coursePoints: true } }),
      prisma.studentNotification.findMany({ where: { studentId: student.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      prisma.studentNotification.count({ where: { studentId: student.id, readAt: null } }),
      prisma.achievement.findMany({ where: { studentId: student.id }, include: { badge: true }, orderBy: { earnedAt: 'desc' }, take: 4 }),
      prisma.achievement.count({ where: { studentId: student.id } }),
      prisma.classSession.findMany({ where: { course: { enrollments: { some: { studentId: student.id, ...entitled() } } }, OR: [{ individualStudentId: null }, { individualStudentId: student.id }], status: { in: ['SCHEDULED', 'LIVE'] }, scheduledAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) } }, select: { id: true, courseId: true, title: true, scheduledAt: true, status: true, course: { select: { title: true } }, teacher: { select: { user: { select: { name: true } } } } }, orderBy: { scheduledAt: 'asc' }, take: 4 }),
      prisma.studentCosmeticSelection.findUnique({ where: { studentId_kind: { studentId: student.id, kind: 'AVATAR' } }, select: { item: { select: { imageUrl: true, approved: true, ownerships: { where: { studentId: student.id }, select: { studentId: true } } } } } }),
    ]);
    const subscriptions = (await prisma.enrollment.findMany({
      where:{studentId:student.id},select:{status:true,enrolledAt:true,course:{select:{id:true,title:true,subscriptionEndsAt:true}}}
    })).map(row=>({courseId:row.course.id,title:row.course.title,status:accessState(row),expiresAt:row.course.subscriptionEndsAt}));
    const courses = enrollments.map(({ course, ...enrollment }) => {
      const contents = course.content.map((item, index, all) => ({
        id: item.id, title: item.title, description: item.description, order: item.order, type: item.type, duration: item.duration,
        completed: Boolean(item.learningStates[0]?.completedAt),
        unlocked: Boolean(item.learningStates[0]?.completedAt) || ((!item.requiresApproval || item.unlocks.length > 0) && (!course.sequentialLessons || index === 0 || Boolean(all[index - 1].learningStates[0]?.completedAt))),
        requiresApproval: item.requiresApproval,
      }));
      return { id: course.id, title: course.title, description: course.description, level: course.level, format: course.format, coverImageUrl: course.coverImageUrl, teacherName: course.teacher.user.name, teacherAvatarUrl: course.teacher.user.avatarUrl, enrollmentId: enrollment.id, contents, completed: contents.filter(item => item.completed).length, total: contents.length, next: contents.find(item => !item.completed && item.unlocked) ?? null };
    });
    const avatarUrl = selectedAvatar?.item.approved && selectedAvatar.item.ownerships.length ? selectedAvatar.item.imageUrl : null;
    return { data: { student: { ...student, user: { ...student.user, avatarUrl: avatarUrl || student.user.avatarUrl } }, subscriptions,courses, rewards: { lifetimeXp: student.totalPoints, coins: rewardTotals._sum.coins ?? 0, coursePoints: rewardTotals._sum.coursePoints ?? 0 }, notifications, unreadCount, achievements, achievementCount, upcoming } };
  });

  app.get('/profile', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await prisma.studentProfile.findUnique({ where: { userId: request.user.id }, select: {
      id: true, level: true, totalPoints: true, uiLanguage: true, uiTheme: true, autoSpeak: true,
      user: { select: { name: true, avatarUrl: true } },
      cosmeticOwnerships: { where: { item: { approved: true } }, select: { item: { select: { id: true, kind: true, name: true, imageUrl: true, colorHex: true } } } },
      cosmeticSelections: { select: { kind: true, itemId: true, item: { select: { approved: true } } } },
    } });
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const [achievementCount, rewards] = await Promise.all([
      prisma.achievement.count({ where: { studentId: student.id } }),
      prisma.studentRewardEvent.aggregate({ where: { studentId: student.id }, _sum: { coins: true, coursePoints: true } }),
    ]);
    const owned = student.cosmeticOwnerships.map((entry) => entry.item);
    const selections = Object.fromEntries(student.cosmeticSelections.filter((entry) => entry.item.approved && owned.some((item) => item.id === entry.itemId)).map((entry) => [entry.kind, entry.itemId]));
    const avatar = owned.find((item) => item.id === selections.AVATAR);
    return { data: {
      student: { id: student.id, level: student.level, name: student.user.name, avatarUrl: avatar?.imageUrl || student.user.avatarUrl },
      preferences: { language: student.uiLanguage, theme: student.uiTheme, autoSpeak: student.autoSpeak },
      rewards: { lifetimeXp: student.totalPoints, coins: rewards._sum.coins ?? 0, coursePoints: rewards._sum.coursePoints ?? 0 },
      achievementCount, cosmetics: owned, selections,
    } };
  });

  app.patch('/profile/preferences', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const body = z.object({ language: z.enum(['ar', 'en']).optional(), theme: z.enum(['light', 'dark']).optional(), autoSpeak: z.boolean().optional() }).strict().refine((value) => Object.keys(value).length > 0).parse(request.body);
    const student = await prisma.studentProfile.update({ where: { userId: request.user.id }, data: { ...(body.language ? { uiLanguage: body.language } : {}), ...(body.theme ? { uiTheme: body.theme } : {}), ...(body.autoSpeak !== undefined ? { autoSpeak: body.autoSpeak } : {}) }, select: { uiLanguage: true, uiTheme: true, autoSpeak: true } });
    return { data: { language: student.uiLanguage, theme: student.uiTheme, autoSpeak: student.autoSpeak } };
  });

  app.patch<{ Params: { kind: string } }>('/profile/cosmetics/:kind', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const kind = cosmeticKind.parse(request.params.kind);
    const { itemId } = z.object({ itemId: z.string().cuid().nullable() }).strict().parse(request.body);
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const changed=await prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${student.id} FOR UPDATE`;
    if (!itemId) {
      await tx.studentCosmeticSelection.deleteMany({ where: { studentId: student.id, kind } });
      return { data: { kind, itemId: null } };
    }
    const owned = await tx.studentCosmeticOwnership.findUnique({ where: { studentId_itemId: { studentId: student.id, itemId } }, select: { item: { select: { kind: true, approved: true } } } });
    if (!owned?.item.approved || owned.item.kind !== kind) return null;
    await tx.studentCosmeticSelection.upsert({ where: { studentId_kind: { studentId: student.id, kind } }, create: { studentId: student.id, kind, itemId }, update: { itemId, selectedAt: new Date() } });
    return { data: { kind, itemId } };
    });
    return changed??reply.code(403).send({error:'Approved owned cosmetic required'});
  });

  app.patch('/profile/cosmetics', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const body = z.object({ selections: z.object({ AVATAR: z.string().cuid().nullable().optional(), FRAME: z.string().cuid().nullable().optional(), TITLE: z.string().cuid().nullable().optional(), BACKGROUND: z.string().cuid().nullable().optional(), NAME_EFFECT: z.string().cuid().nullable().optional() }).strict() }).strict().parse(request.body);
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const entries = Object.entries(body.selections) as [z.infer<typeof cosmeticKind>, string | null][];
    const ids = entries.map(([, itemId]) => itemId).filter((itemId): itemId is string => Boolean(itemId));
    const saved = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${student.id} FOR UPDATE`;
      const owned = await tx.studentCosmeticOwnership.findMany({ where: { studentId: student.id, itemId: { in: ids }, item: { approved: true } }, select: { itemId: true, item: { select: { kind: true } } } });
      if (ids.length !== owned.length || entries.some(([kind, itemId]) => itemId && !owned.some((row) => row.itemId === itemId && row.item.kind === kind))) return false;
      for (const [kind, itemId] of entries) {
        if (itemId) await tx.studentCosmeticSelection.upsert({ where: { studentId_kind: { studentId: student.id, kind } }, create: { studentId: student.id, kind, itemId }, update: { itemId, selectedAt: new Date() } });
        else await tx.studentCosmeticSelection.deleteMany({ where: { studentId: student.id, kind } });
      }
      return true;
    });
    if (!saved) return reply.code(403).send({ error: 'Approved owned cosmetics required' });
    return { data: { selections: body.selections } };
  });

  app.get('/progress', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const enrollments = await prisma.enrollment.findMany({ where: { studentId: student.id, status: 'ACTIVE' }, select: { courseId: true } });
    const courseIds = enrollments.map((item) => item.courseId);
    const [lessonTotal, completedLessons, quizResults, writingAttempts, skills, recentLessons, recentBadges, rewards] = await Promise.all([
      prisma.courseContent.count({ where: { courseId: { in: courseIds } } }),
      prisma.learningState.count({ where: { studentId: student.id, completedAt: { not: null }, content: { courseId: { in: courseIds } } } }),
      prisma.studentQuizResult.findMany({ where: { studentId: student.id, quiz: { content: { courseId: { in: courseIds } } } }, select: { quizId: true, passed: true, status: true } }),
      prisma.writingAttempt.findMany({ where: { studentId: student.id, task: { session: { courseId: { in: courseIds } } } }, select: { id: true, verdict: true } }),
      prisma.skillProgress.findMany({ where: { studentId: student.id, skill: { courseId: { in: courseIds } } }, select: { status: true, updatedAt: true, skill: { select: { title: true } } } }),
      prisma.learningState.findMany({ where: { studentId: student.id, completedAt: { not: null }, content: { courseId: { in: courseIds } } }, select: { completedAt: true, content: { select: { title: true } } }, orderBy: { completedAt: 'desc' }, take: 3 }),
      prisma.achievement.findMany({ where: { studentId: student.id }, select: { earnedAt: true, badge: { select: { name: true } } }, orderBy: { earnedAt: 'desc' }, take: 3 }),
      prisma.studentRewardEvent.aggregate({ where: { studentId: student.id }, _sum: { coins: true, coursePoints: true } }),
    ]);
    const attemptedQuizzes = new Set(quizResults.filter((item) => item.status === 'COMPLETE').map((item) => item.quizId));
    const passedQuizzes = new Set(quizResults.filter((item) => item.status === 'COMPLETE' && item.passed).map((item) => item.quizId));
    const reviewedWriting = writingAttempts.filter((item) => item.verdict !== 'PENDING');
    const milestones = [
      ...recentLessons.map((item) => ({ title: item.content.title, date: item.completedAt, kind: 'lesson' })),
      ...recentBadges.map((item) => ({ title: item.badge.name, date: item.earnedAt, kind: 'badge' })),
      ...skills.filter((item) => item.status === 'MASTERED').map((item) => ({ title: item.skill.title, date: item.updatedAt, kind: 'skill' })),
    ].sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime()).slice(0, 3);
    return { data: {
      level: student.level,
      rewards: { lifetimeXp: student.totalPoints, coins: rewards._sum.coins ?? 0, coursePoints: rewards._sum.coursePoints ?? 0 },
      lessons: { completed: completedLessons, total: lessonTotal },
      quizzes: { passed: passedQuizzes.size, attempted: attemptedQuizzes.size },
      writing: { mastered: reviewedWriting.filter((item) => item.verdict === 'ACHIEVED').length, reviewed: reviewedWriting.length, submitted: writingAttempts.length },
      skills: { mastered: skills.filter((item) => item.status === 'MASTERED').length, reviewed: skills.length },
      milestones,
    } };
  });

  app.get('/achievements', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const badges = await prisma.badge.findMany({
      select: { id: true, name: true, description: true, iconUrl: true, achievements: { where: { studentId: student.id }, select: { earnedAt: true }, take: 1 } },
      orderBy: { name: 'asc' },
    });
    return { data: badges.map(({ achievements, ...badge }) => ({ ...badge, earnedAt: achievements[0]?.earnedAt ?? null })) };
  });

  app.get<{ Params: { courseId: string } }>('/courses/:courseId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const enrollment = await prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId: request.params.courseId, studentId: student.id }, ...entitled() }, include: { course: { include: { teacher: { include: { user: { select: { name: true } } } }, content: { orderBy: [{ order: 'asc' }, { id: 'asc' }], include: { quiz: { select: { id: true, title: true } }, learningStates: { where: { studentId: student.id }, select: { completedAt: true } } } } } } } });
    if (!enrollment || enrollment.status !== 'ACTIVE') return reply.code(403).send({ error: 'Active enrollment required' });
    const contents = await Promise.all(enrollment.course.content.map(async item => ({ id: item.id, title: item.title, description: item.description, order: item.order, type: item.type, duration: item.duration, quiz: item.quiz, completed: Boolean(item.learningStates[0]?.completedAt), unlocked: await getLessonAccess(student.id, item.id), contentUrl: await getLessonAccess(student.id, item.id) ? item.contentUrl : null })));
    return { data: { id: enrollment.course.id, title: enrollment.course.title, description: enrollment.course.description, teacherName: enrollment.course.teacher.user.name, contents } };
  });

  app.get<{ Params: { contentId: string } }>(
    '/lessons/:contentId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      if (request.user.role !== 'STUDENT')
        return reply.code(403).send({ error: 'Student access required' });
      const student = await studentFor(request.user.id);
      if (!student) return reply.code(404).send({ error: 'Student profile not found' });
      const content = await prisma.courseContent.findUnique({
        where: { id: request.params.contentId },
        select: {
          id: true,
          courseId: true,
          title: true,
          description: true,
          type: true,
          contentUrl: true,
          quiz: { select: { id: true, title: true } },
        },
      });
      if (!content) return reply.code(404).send({ error: 'Lesson not found' });
      const enrollment = await prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId: content.courseId, studentId: student.id }, ...entitled() }, select: { status: true } });
      if (enrollment?.status !== 'ACTIVE') return reply.code(403).send({ error: 'Active enrollment required' });
      if (!(await getLessonAccess(student.id, request.params.contentId))) return reply.code(403).send({ error: 'This lesson is locked' });
      return { data: content };
    }
  );

  app.get<{ Params: { contentId: string } }>('/lessons/:contentId/completion', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const content = await prisma.courseContent.findUnique({ where: { id: request.params.contentId }, select: { id: true, title: true, courseId: true, order: true } });
    if (!content) return reply.code(404).send({ error: 'Lesson not found' });
    const state = await prisma.learningState.findUnique({ where: { studentId_contentId: { studentId: student.id, contentId: content.id } }, select: { completedAt: true } });
    if (!state?.completedAt) return reply.code(403).send({ error: 'Verified lesson completion required' });
    const [reward, enrollment, next, totalLessons, completedLessons] = await Promise.all([
      prisma.studentRewardEvent.findUnique({ where: { sourceKey: `lesson_completed:${student.id}:${content.id}` }, select: { xp: true, coins: true, coursePoints: true, createdAt: true } }),
      prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId: content.courseId, studentId: student.id }, ...entitled() }, select: { status: true } }),
      prisma.courseContent.findFirst({ where: { courseId: content.courseId, order: { gt: content.order } }, orderBy: [{ order: 'asc' }, { id: 'asc' }], select: { id: true } }),
      prisma.courseContent.count({ where: { courseId: content.courseId } }),
      prisma.learningState.count({ where: { studentId: student.id, completedAt: { not: null }, content: { courseId: content.courseId } } }),
    ]);
    return { data: { id: content.id, title: content.title, courseId: content.courseId, completedAt: state.completedAt, reward: reward ?? { xp: 0, coins: 0, coursePoints: 0, createdAt: null }, totalXp: student.totalPoints, courseProgress: { completed: completedLessons, total: totalLessons }, nextLessonId: enrollment?.status === 'ACTIVE' && next && await getLessonAccess(student.id, next.id) ? next.id : null } };
  });

  app.get('/notifications', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    return { data: await prisma.studentNotification.findMany({ where: { studentId: student.id }, orderBy: { createdAt: 'desc' }, take: 100 }) };
  });
  app.patch<{ Params: { id: string } }>('/notifications/:id/read', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const changed = await prisma.studentNotification.updateMany({ where: { id: request.params.id, studentId: student.id }, data: { readAt: new Date() } });
    if (!changed.count) return reply.code(404).send({ error: 'Notification not found' });
    return { ok: true };
  });
  app.patch('/notifications/read-all', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const result = await prisma.studentNotification.updateMany({ where: { studentId: student.id, readAt: null }, data: { readAt: new Date() } });
    return { data: { updated: result.count } };
  });

  app.get('/cosmetics',{preHandler:[app.authenticate]},async(request,reply)=>{
    if(request.user.role!=='ADMIN') return reply.code(403).send({error:'Administrator access required'});
    return {data:await prisma.studentCosmeticItem.findMany({orderBy:{createdAt:'desc'}})};
  });
  app.post('/cosmetics', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const body = cosmeticSchema.parse(request.body);
    return reply.code(201).send({ data: await prisma.studentCosmeticItem.create({ data: { kind: body.kind, name: body.name, imageUrl: body.imageUrl ?? null,colorHex:body.colorHex??null } }) });
  });
  app.patch<{ Params: { id: string } }>('/cosmetics/:id/approval', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const { approved } = z.object({ approved: z.boolean() }).strict().parse(request.body);
    const changed = await prisma.studentCosmeticItem.updateMany({ where: { id: request.params.id }, data: { approved } });
    if (!changed.count) return reply.code(404).send({ error: 'Cosmetic not found' });
    return { data: { id: request.params.id, approved } };
  });
  app.post<{ Params: { id: string } }>('/cosmetics/:id/grants', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const { studentId,reason } = z.object({ studentId: z.string().cuid(),reason:z.string().trim().min(1).max(500) }).strict().parse(request.body);
    const [item, student] = await Promise.all([
      prisma.studentCosmeticItem.findUnique({ where: { id: request.params.id }, select: { approved: true } }),
      prisma.studentProfile.findUnique({ where: { id: studentId }, select: { id: true } }),
    ]);
    if (!item?.approved) return reply.code(403).send({ error: 'Approved cosmetic required' });
    if (!student) return reply.code(404).send({ error: 'Student not found' });
    await prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id=${studentId} FOR UPDATE`;
      const grant=await tx.studentCosmeticOwnership.createMany({data:[{studentId,itemId:request.params.id}],skipDuplicates:true});
      if(grant.count)await tx.auditEvent.create({data:{actorId:request.user.id,action:'COSMETIC_GRANTED',targetId:request.params.id,details:{studentId,reason}}});
    });
    return { data: { studentId, itemId: request.params.id } };
  });

  async function canManageCourse(userId: string, role: string, courseId: string) {
    if (role === 'ADMIN') return true;
    if (role !== 'TEACHER') return false;
    return Boolean(await prisma.course.findFirst({ where: { id: courseId, teacher: { userId } }, select: { id: true } }));
  }
  app.patch<{ Params: { courseId: string } }>('/courses/:courseId/settings', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const body = courseSettingsSchema.parse(request.body);
    return { data: await prisma.course.update({ where: { id: request.params.courseId }, data: body, select: { id: true, sequentialLessons: true } }) };
  });
  app.patch<{ Params: { contentId: string } }>('/lessons/:contentId/settings', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const body = z.object({ requiresApproval: z.boolean() }).strict().parse(request.body);
    return { data: await prisma.courseContent.update({ where: { id: request.params.contentId }, data: body, select: { id: true, requiresApproval: true } }) };
  });
  app.post<{ Params: { contentId: string } }>('/lessons/:contentId/unlock', { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = z.object({ studentId: z.string().cuid() }).strict().parse(request.body);
    const content = await prisma.courseContent.findUnique({ where: { id: request.params.contentId }, select: { courseId: true, title: true } });
    if (!content) return reply.code(404).send({ error: 'Lesson not found' });
    if (!await canManageCourse(request.user.id, request.user.role, content.courseId)) return reply.code(403).send({ error: 'Course access required' });
    const enrollment = await prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId: content.courseId, studentId: body.studentId } } });
    if (!enrollment || enrollment.status !== 'ACTIVE') return reply.code(403).send({ error: 'Active enrollment required' });
    const unlock = await prisma.lessonUnlock.upsert({ where: { studentId_contentId: { studentId: body.studentId, contentId: request.params.contentId } }, create: { studentId: body.studentId, contentId: request.params.contentId, approvedById: request.user.id }, update: {} });
    await prisma.studentNotification.create({ data: { studentId: body.studentId, title: 'درس جديد متاح', body: content.title, href: `/student/courses/${content.courseId}` } });
    return { data: unlock };
  });
  app.post<{ Params: { studentId: string } }>('/students/:studentId/level-approval', { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = levelSchema.parse(request.body);
    const student = await prisma.studentProfile.findUnique({ where: { id: request.params.studentId }, include: { enrollments: { where: { status: 'ACTIVE' }, select: { courseId: true } } } });
    if (!student) return reply.code(404).send({ error: 'Student not found' });
    if (request.user.role !== 'ADMIN' && !(await Promise.all(student.enrollments.map(e => canManageCourse(request.user.id, request.user.role, e.courseId)))).some(Boolean)) return reply.code(403).send({ error: 'Student access required' });
    const data = await prisma.$transaction(async tx => {
      const approval = await tx.studentLevelApproval.create({ data: { studentId: student.id, level: body.level, approvedById: request.user.id } });
      await tx.studentProfile.update({ where: { id: student.id }, data: { level: body.level } });
      await tx.studentNotification.create({ data: { studentId: student.id, title: 'تحديث المستوى', body: body.level, href: '/student/journey' } });
      return approval;
    });
    return { data };
  });
  app.put<{ Params: { event: string } }>('/reward-rules/:event', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Administrator access required' });
    const body = rewardSchema.parse(request.body);
    const event = z.string().regex(/^[a-z][a-z0-9_]{1,63}$/).parse(request.params.event);
    return { data: await prisma.rewardRule.upsert({ where: { event }, create: { event, ...body }, update: body }) };
  });
  app.post('/notifications', { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = notificationSchema.parse(request.body);
    if (request.user.role !== 'ADMIN' && request.user.role !== 'TEACHER') return reply.code(403).send({ error: 'Staff access required' });
    if (request.user.role === 'TEACHER') {
      const owned = await prisma.enrollment.findFirst({ where: { studentId: body.studentId, status: 'ACTIVE', course: { teacher: { userId: request.user.id } } }, select: { id: true } });
      if (!owned) return reply.code(403).send({ error: 'Student access required' });
    }
    return reply.code(201).send({ data: await prisma.studentNotification.create({ data: body }) });
  });
}
