import {availability} from '../lib/academic';
import {accessState,expired} from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma';
import { studentProgress } from '../lib/progress';
import { childFor } from '../lib/academy-operations';
import { z } from 'zod';
import { httpError } from '../lib/access';
import { parentSchedulingRoutes } from './parent-scheduling';
import { parentFinanceRoutes } from './parent-finance';
import { parentCommunityRoutes } from './parent-community';

// Counts consecutive days ending today/yesterday that have at least one point event.
function computeStreak(events: { createdAt: Date }[]): number {
  if (events.length === 0) return 0;

  const uniqueDays = [...new Set(events.map((e) => e.createdAt.toISOString().split('T')[0]))]
    .sort()
    .reverse();

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().split('T')[0];

  if (uniqueDays[0] !== today && uniqueDays[0] !== yesterday) return 0;

  let streak = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    const diff = Math.round(
      (new Date(uniqueDays[i - 1]).getTime() - new Date(uniqueDays[i]).getTime()) / 86_400_000
    );
    if (diff === 1) streak++;
    else break;
  }
  return streak;
}

export async function parentRoutes(app: FastifyInstance) {
  await app.register(parentSchedulingRoutes);
  await app.register(parentFinanceRoutes);
  await app.register(parentCommunityRoutes);
  app.get<{ Params: { id: string } }>('/children/:id/progress-reports', { preHandler: [app.authenticate] }, async (request) => {
    const child = await childFor(request.user, request.params.id);
    return { data: await prisma.teacherProgressReport.findMany({ where: { studentId: child.id, publishedAt: { not: null } }, select: { id: true, courseId: true, title: true, note: true, snapshot: true, publishedAt: true, teacher: { select: { user: { select: { name: true } } } }, course: { select: { title: true } } }, orderBy: { publishedAt: 'desc' }, take: 100 }) };
  });
  app.get<{ Params: { id: string }; Querystring: { courseId?: string } }>('/children/:id/monitoring', { preHandler: [app.authenticate] }, async (request) => {
    const child = await childFor(request.user, request.params.id);
    const { courseId } = z.object({ courseId: z.string().min(1).optional() }).parse(request.query);
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: child.id },
      select: { status:true,courseId: true, enrolledAt: true, course: { select: { subscriptionEndsAt:true,title: true, timeZone: true } } },
    });
    if (courseId && !enrollments.some((item) => item.courseId === courseId)) throw httpError(404, 'Course not linked to child');
    const selected = courseId ? enrollments.filter((item) => item.courseId === courseId) : enrollments;
    const ids = selected.map((item) => item.courseId);
    const [progress, materials, skills, reports, progressReports, sessions, assignments, attempts, achievements, requests] = await Promise.all([
      studentProgress(child.id),
      prisma.courseContent.findMany({ where: { courseId: { in: ids } }, select: { courseId: true, learningStates: { where: { studentId: child.id }, select: { completedAt: true } } } }),
      prisma.skillProgress.findMany({ where: { studentId: child.id, skill: { courseId: { in: ids } } }, select: { status: true, note: true, updatedAt: true, skill: { select: { id: true, title: true, courseId: true } } }, orderBy: { updatedAt: 'desc' } }),
      prisma.sessionReport.findMany({ where: { studentId: child.id, publishedAt: { not: null }, session: { courseId: { in: ids } } }, select: { id: true, performance: true, participationCount: true, homework: true, note: true, publishedAt: true, session: { select: { id: true, courseId: true, title: true, scheduledAt: true, teacher: { select: { user: { select: { name: true, avatarUrl: true } } } } } } }, orderBy: { publishedAt: 'desc' } }),
      prisma.teacherProgressReport.findMany({ where: { studentId: child.id, courseId: { in: ids }, publishedAt: { not: null } }, select: { id: true, courseId: true, title: true, note: true, snapshot: true, publishedAt: true, teacher: { select: { user: { select: { name: true } } } }, course: { select: { title: true } } }, orderBy: { publishedAt: 'desc' }, take: 100 }),
      prisma.classSession.findMany({ where: { courseId: { in: ids }, OR: [{ individualStudentId: null }, { individualStudentId: child.id }], status: { in: ['COMPLETED', 'SCHEDULED', 'LIVE'] } }, select: { id: true, courseId: true, title: true, scheduledAt: true, durationMinutes: true, status: true, attendance: { where: { studentId: child.id }, select: { joinedAt: true } }, attendanceReviews: { where: { studentId: child.id }, select: { status: true, note: true, reviewedAt: true } } }, orderBy: { scheduledAt: 'desc' } }),
      prisma.sessionHomework.findMany({ where: { publishedAt: { not: null }, session: { courseId: { in: ids }, OR: [{ individualStudentId: null }, { individualStudentId: child.id }], status: 'COMPLETED' } }, select: { sessionId: true, title: true, dueAt: true,deadlineMode:true,deadlineZone:true,maxAttempts:true,latePolicy:true,permissions:{where:{studentId:child.id}}, questions: true, session: { select: { courseId: true, scheduledAt: true } }, submissions: { where: { studentId: child.id },orderBy:{attemptNo:"asc"}, select: { accepted:true,attemptNo:true,late:true,submittedAt: true, publishedAt: true, feedback: true, grades: true } } }, orderBy: { updatedAt: 'desc' } }),
      prisma.educationalGameAttempt.findMany({ where: { studentId: child.id, courseId: { in: ids }, status: 'COMPLETE' }, select: { id: true, courseId: true, score: true, maxScore: true, completedAt: true, version: { select: { game: { select: { title: true, type: true } } } } }, orderBy: { completedAt: 'desc' } }),
      prisma.achievement.findMany({ where: { studentId: child.id }, select: { id: true, earnedAt: true, badge: { select: { name: true, iconUrl: true } } }, orderBy: { earnedAt: 'desc' } }),
      prisma.academyServiceRequest.findMany({ where: { studentId: child.id, courseId: { in: ids }, kind: { in: ['ABSENCE', 'MAKEUP'] } }, select: { id: true, courseId: true, sessionId: true, kind: true, status: true, response: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
    ]);
    const visibleSession = (course: string, date: Date, attended: boolean) => {
      const enrolled = selected.find((item) => item.courseId === course);
      return !!enrolled && (date >= enrolled.enrolledAt || attended);
    };
    const attendance = sessions.filter((item) => visibleSession(item.courseId, item.scheduledAt, item.attendance.length > 0 || item.attendanceReviews.length > 0)).map(({ attendance: presence, attendanceReviews, ...item }) => ({ ...item, attended: attendanceReviews[0] ? ['PRESENT', 'LATE'].includes(attendanceReviews[0].status) : presence.length > 0, attendanceStatus: attendanceReviews[0]?.status ?? (presence.length ? 'PRESENT' : 'ABSENT'), teacherNote: attendanceReviews[0]?.note ?? '', joinedAt: presence[0]?.joinedAt ?? null }));
    const homework = assignments.filter(item=>item.submissions.length || selected.some(row=>row.courseId===item.session.courseId && accessState(row)==="ACTIVE")).filter((item) => visibleSession(item.session.courseId, item.session.scheduledAt, item.submissions.length > 0)).map((item) => {
      const submitted = item.submissions.find(s=>s.accepted);
      const points = Array.isArray(item.questions) ? (item.questions as unknown[]).reduce<number>((sum, question) => sum + (typeof question === 'object' && question && 'points' in question && typeof question.points === 'number' ? question.points : 0), 0) : 0;
      const grades = submitted?.publishedAt && submitted.grades && typeof submitted.grades === 'object' && !Array.isArray(submitted.grades) ? submitted.grades : null;
      const earned = grades ? Object.values(grades).reduce<number>((sum, value) => sum + (typeof value === 'number' ? value : 0), 0) : null;
      return { sessionId: item.sessionId, courseId: item.session.courseId, title: item.title, ...availability(item,item.permissions[0]??null),history:item.submissions.map(s=>({attemptNo:s.attemptNo,late:s.late,submittedAt:s.submittedAt,...(s.publishedAt?{accepted:s.accepted,feedback:s.feedback,grades:s.grades}:{})})), submittedAt: submitted?.submittedAt ?? null, publishedAt: submitted?.publishedAt ?? null, feedback: submitted?.publishedAt ? submitted.feedback : null, gradePercent: earned !== null && points > 0 ? Math.round(100 * earned / points) : null };
    });
    return { data: {
      child: { id: child.id, name: child.user.name, avatarUrl: (await prisma.user.findUnique({ where: { id: child.userId }, select: { avatarUrl: true } }))?.avatarUrl ?? null, level: child.level, lifetimeXp: child.totalPoints },
      courses: enrollments.map((item) => ({ id: item.courseId, title: item.course.title, timeZone: item.course.timeZone })),
      progress: { material: selected.map((course) => progress.materialProgress.find((item) => item.courseId === course.courseId) ?? { courseId: course.courseId, title: course.course.title, total: materials.filter((item) => item.courseId === course.courseId).length, completed: materials.filter((item) => item.courseId === course.courseId && !!item.learningStates[0]?.completedAt).length }), classes: selected.map((course) => ({ courseId: course.courseId, title: course.course.title, total: attendance.filter((item) => item.courseId === course.courseId && item.status === 'COMPLETED').length, completed: attendance.filter((item) => item.courseId === course.courseId && item.status === 'COMPLETED' && item.attended).length })) },
      skills: skills.map((item) => ({ ...item.skill, status: item.status, note: item.note, updatedAt: item.updatedAt })),
      reports: reports.map((item) => ({ id: item.id, courseId: item.session.courseId, sessionId: item.session.id, sessionTitle: item.session.title, scheduledAt: item.session.scheduledAt, performance: item.performance, participationCount: item.participationCount, homework: item.homework, note: item.note, publishedAt: item.publishedAt, teacherName: item.session.teacher.user.name, teacherAvatarUrl: item.session.teacher.user.avatarUrl })),
      progressReports,
      attendance, homework,
      games: attempts.map((item) => ({ id: item.id, courseId: item.courseId, title: item.version.game.title, type: item.version.game.type, score: item.score, maxScore: item.maxScore, completedAt: item.completedAt })),
      achievements, requests,
    } };
  });
  // ── GET /api/parent/overview ──────────────────────────────────────────────
  // Returns each child's profile, XP, streak, per-course progress, and recent
  // session attendance for the authenticated parent.
  app.get('/overview', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { id: userId, role } = request.user;

    if (role !== 'PARENT') {
      return reply.status(403).send({ error: 'Only parents can access this endpoint' });
    }

    const parentProfile = await prisma.parentProfile.findUnique({
      where: { userId },
      include: {
        children: {
          include: {
            user: { select: { name: true, email: true, avatarUrl: true } },
            quizResults: {
              include: { quiz: { select: { id: true, title: true } } },
              orderBy: { completedAt: 'desc' },
              take: 20,
            },
            // Last 90 point events for streak calculation
            pointEvents: {
              select: { createdAt: true },
              orderBy: { createdAt: 'desc' },
              take: 90,
            },
            enrollments: {
              where: { status: 'ACTIVE' },
              include: {
                course: {
                  select: {
                    id: true,
                    title: true,
                    month: true,
                    subscriptionEndsAt:true,
                    timeZone: true,
                    teacher: { select: { user: { select: { name: true, avatarUrl: true } } } },
                    classSessions: {
                      where: {
                        OR: [
                          { status: 'LIVE' },
                          { status: 'SCHEDULED', scheduledAt: { gte: new Date() } },
                        ],
                      },
                      select: {
                        id: true,
                        individualStudentId: true,
                        title: true,
                        scheduledAt: true,
                        durationMinutes: true,
                        status: true,
                      },
                      orderBy: { scheduledAt: 'asc' },
                      take: 3,
                    },
                    content: {
                      where: { quiz: { isNot: null } },
                      orderBy: [{ order: 'asc' }, { id: 'asc' }],
                      select: {
                        id: true,
                        title: true,
                        quiz: { select: { id: true, title: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!parentProfile) {
      return reply.status(404).send({ error: 'Parent profile not found' });
    }

    const children = await Promise.all(
      parentProfile.children.map(async (child) => {
        const streak = computeStreak(child.pointEvents);

        const { totalLessons, lessonsCompleted, courseProgress, recentSessions, materialProgress } =
          await studentProgress(child.id);

        const attempts = await prisma.studentQuizResult.findMany({
          where: {
            studentId: child.id,
            quiz: { content: { courseId: { in: child.enrollments.map((e) => e.courseId) } } },
          },
          select: { quizId: true, score: true, status: true, completedAt: true },
          orderBy: { completedAt: 'desc' },
        });
        const latest = new Map<string, (typeof attempts)[number]>();
        for (const attempt of attempts)
          if (!latest.has(attempt.quizId)) latest.set(attempt.quizId, attempt);
        const reports = await prisma.sessionReport.findMany({
          where: { studentId: child.id, publishedAt: { not: null } },
          select: { id: true, performance: true, participationCount: true, homework: true, note: true, publishedAt: true,
            session: { select: { title: true, scheduledAt: true, course: { select: { title: true, timeZone: true } }, teacher: { select: { user: { select: { name: true } } } }, attendance: { where: { studentId: child.id }, select: { id: true } } } } },
          orderBy: { publishedAt: 'desc' }, take: 20,
        });
        const [homework, rewards, pet, achievements] = await Promise.all([
          prisma.sessionHomework.findMany({ where: { publishedAt: { not: null }, session: { courseId: { in: child.enrollments.map((e) => e.courseId) }, OR: [{ individualStudentId: null }, { individualStudentId: child.id }], status: 'COMPLETED' } }, select: { sessionId: true, title: true, dueAt: true,deadlineMode:true,deadlineZone:true,maxAttempts:true,latePolicy:true,permissions:{where:{studentId:child.id}}, session: { select: { courseId: true, scheduledAt: true } }, submissions: { where: { accepted:true,studentId: child.id }, select: { submittedAt: true, publishedAt: true, feedback: true } } }, orderBy: { updatedAt: 'desc' } }),
          prisma.studentRewardEvent.aggregate({ where: { studentId: child.id }, _sum: { coins: true, coursePoints: true } }),
          prisma.studentPet.findFirst({ where: { studentId: child.id, selected: true, revokedAt: null }, select: { name: true, stage: true, definition: { select: { imageUrl: true } } } }),
          prisma.achievement.findMany({ where: { studentId: child.id }, select: { id: true, earnedAt: true, badge: { select: { name: true, iconUrl: true } } }, orderBy: { earnedAt: 'desc' }, take: 3 }),
        ]);
        return {
          reports: reports.map(({ session, ...report }) => ({ ...report, sessionTitle: session.title, scheduledAt: session.scheduledAt, courseTitle: session.course.title, timeZone: session.course.timeZone, teacherName: session.teacher.user.name, attended: !!session.attendance.length })),
          courses: child.enrollments.map((enrollment) => {
            const {course}=enrollment;
            const state=accessState(enrollment);
            return {accessStatus:state,
            id: course.id,
            title: course.title,
            month: course.month,
            timeZone: course.timeZone,
            teacherName: course.teacher.user.name,
            teacherAvatarUrl: course.teacher.user.avatarUrl,
            upcomingSessions: state!=="ACTIVE"?[]:course.classSessions.filter(session=>!expired(course,session.scheduledAt)).filter((session) => !session.individualStudentId || session.individualStudentId === child.id).slice(0, 3),
            exercises: course.content.filter(item=>state==="ACTIVE" || (item.quiz && latest.has(item.quiz.id))).map((item) => {
              const attempt = item.quiz ? latest.get(item.quiz.id) : undefined;
              return {
                id: item.id,
                title: item.quiz?.title ?? item.title,
                status: attempt?.status ?? 'NOT_SUBMITTED',
                score: attempt?.status === 'COMPLETE' ? attempt.score : null,
                submittedAt: attempt?.completedAt ?? null,
              };
            }),
          };}),
          id: child.id,
          name: child.user.name,
          email: child.user.email,
          avatarUrl: child.user.avatarUrl,
          age: child.age,
          level: child.level,
          totalPoints: child.totalPoints,
          coins: rewards._sum.coins ?? 0,
          coursePoints: rewards._sum.coursePoints ?? 0,
          pet,
          achievements,
          homework: homework.filter((item) => { const enrollment = child.enrollments.find((row) => row.courseId === item.session.courseId); return !!enrollment && ((accessState(enrollment)==="ACTIVE" && item.session.scheduledAt >= enrollment.enrolledAt) || item.submissions.length > 0); }).map((item) => ({ sessionId: item.sessionId, title: item.title, ...availability(item,item.permissions[0]??null), submittedAt: item.submissions[0]?.submittedAt ?? null, gradedAt: item.submissions[0]?.publishedAt ?? null, feedback: item.submissions[0]?.publishedAt ? item.submissions[0].feedback : null })),
          streak,
          lessonsCompleted,
          totalLessons,
          courseProgress,
          recentSessions,
          materialProgress,
          quizResults: child.quizResults.map((r) => ({
            id: r.id,
            quizTitle: r.quizTitleSnapshot ?? r.quiz.title,
            score: r.score,
            passed: r.passed,
            status: r.status,
            completedAt: r.completedAt,
          })),
        };
      })
    );

    return reply.send({ data: { children } });
  });

  app.post('/link-child', { preHandler: [app.authenticate] }, async (_request, reply) =>
    reply.status(403).send({ error: 'ربط الأبناء يتم بواسطة إدارة الأكاديمية' })
  );
  app.delete('/unlink-child', { preHandler: [app.authenticate] }, async (_request, reply) =>
    reply.status(403).send({ error: 'تعديل ربط الأبناء يتم بواسطة إدارة الأكاديمية' })
  );
}
