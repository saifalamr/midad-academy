import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { getLessonAccess } from '../lib/lessonAccess';

const levelSchema = z.object({ level: z.string().trim().min(1).max(80) }).strict();
const rewardSchema = z.object({ xp: z.number().int().min(0), coins: z.number().int().min(0), coursePoints: z.number().int().min(0), enabled: z.boolean() }).strict();
const courseSettingsSchema = z.object({ sequentialLessons: z.boolean() }).strict();
const notificationSchema = z.object({ studentId: z.string().cuid(), title: z.string().trim().min(1).max(160), body: z.string().trim().min(1).max(1000), href: z.string().regex(/^\/(?!\/)[^\r\n]*$/).max(500).optional() }).strict();

export async function studentExperienceRoutes(app: FastifyInstance) {
  async function studentFor(userId: string) {
    return prisma.studentProfile.findUnique({ where: { userId }, select: { id: true, level: true, totalPoints: true, user: { select: { name: true, avatarUrl: true } } } });
  }

  app.get('/schedule', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT')
      return reply.code(403).send({ error: 'Student access required' });
    const student = await studentFor(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const sessions = await prisma.classSession.findMany({
      where: {
        status: { in: ['SCHEDULED', 'LIVE', 'COMPLETED'] },
        course: { enrollments: { some: { studentId: student.id, status: 'ACTIVE' } } },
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
        status: 'ACTIVE',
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
    const [enrollments, rewardTotals, notifications, unreadCount, achievements, achievementCount, upcoming] = await Promise.all([
      prisma.enrollment.findMany({ where: { studentId: student.id, status: 'ACTIVE' }, include: { course: { include: { teacher: { include: { user: { select: { name: true, avatarUrl: true } } } }, content: { orderBy: [{ order: 'asc' }, { id: 'asc' }], include: { learningStates: { where: { studentId: student.id }, select: { completedAt: true } }, unlocks: { where: { studentId: student.id }, select: { approvedAt: true } } } } } } }, orderBy: { enrolledAt: 'desc' } }),
      prisma.studentRewardEvent.aggregate({ where: { studentId: student.id }, _sum: { coins: true, coursePoints: true } }),
      prisma.studentNotification.findMany({ where: { studentId: student.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      prisma.studentNotification.count({ where: { studentId: student.id, readAt: null } }),
      prisma.achievement.findMany({ where: { studentId: student.id }, include: { badge: true }, orderBy: { earnedAt: 'desc' }, take: 4 }),
      prisma.achievement.count({ where: { studentId: student.id } }),
      prisma.classSession.findMany({ where: { course: { enrollments: { some: { studentId: student.id, status: 'ACTIVE' } } }, status: { in: ['SCHEDULED', 'LIVE'] }, scheduledAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) } }, select: { id: true, courseId: true, title: true, scheduledAt: true, status: true, course: { select: { title: true } }, teacher: { select: { user: { select: { name: true } } } } }, orderBy: { scheduledAt: 'asc' }, take: 4 }),
    ]);
    const courses = enrollments.map(({ course, ...enrollment }) => {
      const contents = course.content.map((item, index, all) => ({
        id: item.id, title: item.title, description: item.description, order: item.order, type: item.type, duration: item.duration,
        completed: Boolean(item.learningStates[0]?.completedAt),
        unlocked: Boolean(item.learningStates[0]?.completedAt) || ((!item.requiresApproval || item.unlocks.length > 0) && (!course.sequentialLessons || index === 0 || Boolean(all[index - 1].learningStates[0]?.completedAt))),
        requiresApproval: item.requiresApproval,
      }));
      return { id: course.id, title: course.title, description: course.description, level: course.level, format: course.format, coverImageUrl: course.coverImageUrl, teacherName: course.teacher.user.name, teacherAvatarUrl: course.teacher.user.avatarUrl, enrollmentId: enrollment.id, contents, completed: contents.filter(item => item.completed).length, total: contents.length, next: contents.find(item => !item.completed && item.unlocked) ?? null };
    });
    return { data: { student, courses, rewards: { lifetimeXp: student.totalPoints, coins: rewardTotals._sum.coins ?? 0, coursePoints: rewardTotals._sum.coursePoints ?? 0 }, notifications, unreadCount, achievements, achievementCount, upcoming } };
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
    const enrollment = await prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId: request.params.courseId, studentId: student.id } }, include: { course: { include: { teacher: { include: { user: { select: { name: true } } } }, content: { orderBy: [{ order: 'asc' }, { id: 'asc' }], include: { quiz: { select: { id: true, title: true } }, learningStates: { where: { studentId: student.id }, select: { completedAt: true } } } } } } } });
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
      const enrollment = await prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId: content.courseId, studentId: student.id } }, select: { status: true } });
      if (enrollment?.status !== 'ACTIVE') return reply.code(403).send({ error: 'Active enrollment required' });
      if (!(await getLessonAccess(student.id, request.params.contentId))) return reply.code(403).send({ error: 'This lesson is locked' });
      return { data: content };
    }
  );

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
