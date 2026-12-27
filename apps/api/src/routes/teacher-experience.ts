import { entitled, accessState } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit } from '../lib/academy-operations';

const id = z.string().cuid();
const range = z.object({ from: z.coerce.date(), to: z.coerce.date() });

export async function teacherExperienceRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  async function teacher(user: { id: string; role: string }) {
    if (user.role !== 'TEACHER') throw httpError(403, 'Teacher access required');
    const profile = await prisma.teacherProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!profile) throw httpError(404, 'Teacher profile not found');
    return profile.id;
  }
  async function courseFor(teacherId: string, courseId: string) {
    const course = await prisma.course.findFirst({
      where: { id: id.parse(courseId), teacherId },
      select: {
        id: true,
        title: true,
        description: true,
        level: true,
        format: true,
        coverImageUrl: true,
        timeZone: true,
        sequentialLessons: true,
        content: {
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            title: true,
            description: true,
            order: true,
            type: true,
            duration: true,
            requiresApproval: true,
          },
        },
        enrollments: {
          where: { status: 'ACTIVE' },
          select: {
            studentId: true,
            student: { select: { level: true, user: { select: { name: true, avatarUrl: true } } } },
          },
        },
      },
    });
    if (!course) throw httpError(404, 'Course not found');
    return course;
  }

  app.get('/experience', async (request) => {
    const teacherId = await teacher(request.user);
    const now = new Date();
    const [
      courses,
      sessions,
      pendingHomework,
      pendingWriting,
      pendingReports,
      placements,
      messages,
      taughtMaterials,
      upcomingPlacements,
    ] = await Promise.all([
      prisma.course.findMany({
        where: { teacherId },
        select: {
          id: true,
          title: true,
          description: true,
          level: true,
          format: true,
          coverImageUrl: true,
          timeZone: true,
          _count: { select: { enrollments: { where: { ...entitled() } }, content: true } },
          classSessions: {
            where: {
              status: { in: ['SCHEDULED', 'LIVE'] },
              scheduledAt: { gte: new Date(now.getTime() - 86400000) },
            },
            orderBy: { scheduledAt: 'asc' },
            take: 1,
            select: { id: true, scheduledAt: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.classSession.findMany({
        where: {
          teacherId,
          scheduledAt: {
            gte: new Date(now.getTime() - 30 * 86400000),
            lte: new Date(now.getTime() + 90 * 86400000),
          },
        },
        select: {
          id: true,
          courseId: true,
          title: true,
          scheduledAt: true,
          durationMinutes: true,
          status: true,
          individualStudentId: true,
          course: { select: { title: true, timeZone: true, level: true } },
          individualStudent: { select: { user: { select: { name: true } } } },
          _count: { select: { attendance: true, materials: true } },
        },
        orderBy: { scheduledAt: 'asc' },
        take: 250,
      }),
      prisma.homeworkSubmission.count({
        where: { homework: { session: { teacherId } }, publishedAt: null },
      }),
      prisma.writingAttempt.count({
        where: { task: { session: { teacherId } }, verdict: 'PENDING' },
      }),
      prisma.sessionReport.count({
        where: { session: { teacherId, status: 'COMPLETED' }, publishedAt: null },
      }),
      prisma.placementAttempt.count({
        where: {
          status: { not: 'REVIEWED' },
          OR: [
            { assignedTeacherId: teacherId },
            { course: { teacherId } },
            { slots: { some: { teacherId } } },
          ],
        },
      }),
      prisma.parentTeacherMessage.findMany({
        where: { teacherId },
        select: {
          id: true,
          body: true,
          createdAt: true,
          parent: { select: { user: { select: { name: true } } } },
          student: { select: { user: { select: { name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 3,
      }),
      prisma.sessionMaterial.findMany({
        where: { session: { teacherId, status: 'COMPLETED' } },
        select: { contentId: true, session: { select: { courseId: true } } },
        distinct: ['contentId'],
      }),
      prisma.teacherAssessmentSlot.findMany({
        where: { teacherId, startsAt: { gte: now }, studentId: { not: null } },
        select: {
          id: true,
          startsAt: true,
          student: { select: { user: { select: { name: true } } } },
        },
        orderBy: { startsAt: 'asc' },
        take: 3,
      }),
    ]);
    const students = await prisma.enrollment.findMany({
      where: { ...entitled(), course: { teacherId } },
      select: { studentId: true },
      distinct: ['studentId'],
    });
    return {
      data: {
        courses: courses.map((course) => ({
          ...course,
          taughtCount: taughtMaterials.filter((item) => item.session.courseId === course.id).length,
        })),
        sessions,
        upcomingPlacements,
        counts: {
          courses: courses.length,
          students: students.length,
          pendingHomework,
          pendingWriting,
          pendingReports,
          placements,
        },
        messages,
      },
    };
  });

  app.get<{ Querystring: { from?: string; to?: string } }>(
    '/experience/calendar',
    async (request) => {
      const teacherId = await teacher(request.user);
      const now = new Date();
      const { from, to } = range.parse({
        from: request.query.from ?? new Date(now.getTime() - 30 * 86400000),
        to: request.query.to ?? new Date(now.getTime() + 90 * 86400000),
      });
      if (to <= from || to.getTime() - from.getTime() > 370 * 86400000)
        throw httpError(400, 'Invalid date range');
      const [sessions, placements, proposals] = await Promise.all([
        prisma.classSession.findMany({
          where: { teacherId, scheduledAt: { gte: from, lt: to } },
          select: {
            id: true,
            courseId: true,
            title: true,
            scheduledAt: true,
            durationMinutes: true,
            status: true,
            individualStudentId: true,
            course: { select: { title: true, timeZone: true } },
            individualStudent: { select: { user: { select: { name: true } } } },
          },
          orderBy: { scheduledAt: 'asc' },
          take: 500,
        }),
        prisma.teacherAssessmentSlot.findMany({
          where: { teacherId, startsAt: { gte: from, lt: to }, studentId: { not: null } },
          select: {
            id: true,
            startsAt: true,
            durationMinutes: true,
            student: { select: { user: { select: { name: true } } } },
          },
          orderBy: { startsAt: 'asc' },
          take: 100,
        }),
        prisma.teacherLessonSlot.findMany({
          where: { teacherId, startsAt: { gte: from, lt: to }, canceledAt: null },
          select: {
            id: true,
            courseId: true,
            startsAt: true,
            durationMinutes: true,
            approvedAt: true,
            course: { select: { title: true } },
          },
          orderBy: { startsAt: 'asc' },
          take: 250,
        }),
      ]);
      return { data: { sessions, placements, proposals } };
    }
  );

  app.post<{ Params: { courseId: string } }>(
    '/experience/courses/:courseId/availability',
    async (request, reply) => {
      const teacherId = await teacher(request.user);
      const course = await courseFor(teacherId, request.params.courseId);
      if (course.format !== 'INDIVIDUAL')
        throw httpError(400, 'Only individual courses use teacher availability');
      const body = z
        .object({ startsAt: z.coerce.date(), durationMinutes: z.number().int().min(15).max(180) })
        .strict()
        .parse(request.body);
      if (body.startsAt <= new Date()) throw httpError(400, 'Choose a future time');
      const saved = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${teacherId}))::text`;
        const start = body.startsAt.getTime();
        const end = start + body.durationMinutes * 60000;
        const windowStart = new Date(start - 180 * 60000);
        const windowEnd = new Date(end);
        const [sessions, slots, assessments] = await Promise.all([
          tx.classSession.findMany({
            where: {
              teacherId,
              status: { in: ['SCHEDULED', 'LIVE'] },
              scheduledAt: { gte: windowStart, lt: windowEnd },
            },
            select: { scheduledAt: true, durationMinutes: true },
          }),
          tx.teacherLessonSlot.findMany({
            where: { teacherId, canceledAt: null, startsAt: { gte: windowStart, lt: windowEnd } },
            select: { startsAt: true, durationMinutes: true },
          }),
          tx.teacherAssessmentSlot.findMany({
            where: { teacherId, startsAt: { gte: windowStart, lt: windowEnd } },
            select: { startsAt: true, durationMinutes: true },
          }),
        ]);
        if (
          [
            ...sessions.map((item) => ({ at: item.scheduledAt, duration: item.durationMinutes })),
            ...slots.map((item) => ({ at: item.startsAt, duration: item.durationMinutes })),
            ...assessments.map((item) => ({ at: item.startsAt, duration: item.durationMinutes })),
          ].some(
            (item) => item.at.getTime() < end && item.at.getTime() + item.duration * 60000 > start
          )
        )
          throw httpError(409, 'Teacher time conflicts with an existing lesson or proposal');
        const slot = await tx.teacherLessonSlot.create({
          data: {
            courseId: course.id,
            teacherId,
            proposedById: request.user.id,
            startsAt: body.startsAt,
            durationMinutes: body.durationMinutes,
          },
        });
        await audit(tx, request.user.id, 'TEACHER_AVAILABILITY_PROPOSED', slot.id, {
          courseId: course.id,
        });
        return slot;
      });
      return reply.code(201).send({ data: saved });
    }
  );

  app.get<{ Params: { courseId: string } }>('/experience/courses/:courseId', async (request) => {
    const teacherId = await teacher(request.user);
    const course = await courseFor(teacherId, request.params.courseId);
    const [sessions, completedStates, attendance, taughtMaterials] = await Promise.all([
      prisma.classSession.findMany({
        where: { courseId: course.id, teacherId },
        select: {
          id: true,
          title: true,
          scheduledAt: true,
          status: true,
          materials: { select: { id: true, title: true, type: true } },
          homework: { select: { title: true, dueAt: true } },
        },
        orderBy: { scheduledAt: 'desc' },
        take: 30,
      }),
      prisma.learningState.findMany({
        where: {
          content: { courseId: course.id },
          studentId: { in: course.enrollments.map((e) => e.studentId) },
          completedAt: { not: null },
        },
        select: { studentId: true, contentId: true },
      }),
      prisma.sessionAttendance.findMany({
        where: { session: { courseId: course.id, teacherId } },
        select: { studentId: true, sessionId: true },
      }),
      prisma.sessionMaterial.findMany({
        where: { session: { courseId: course.id, teacherId, status: 'COMPLETED' } },
        select: { contentId: true },
        distinct: ['contentId'],
      }),
    ]);
    return {
      data: {
        course: {
          ...course,
          content: course.content.map((item) => ({
            ...item,
            taught: taughtMaterials.some((row) => row.contentId === item.id),
          })),
        },
        sessions,
        progress: course.enrollments.map((e) => ({
          studentId: e.studentId,
          completed: completedStates.filter((s) => s.studentId === e.studentId).length,
          total: course.content.length,
          attended: attendance.filter((a) => a.studentId === e.studentId).length,
        })),
      },
    };
  });

  app.get('/experience/students', async (request) => {
    const teacherId = await teacher(request.user);
    const enrollments = await prisma.enrollment.findMany({
      where: { status: 'ACTIVE', course: { teacherId } },
      select: {
        studentId: true,
        courseId: true,
        enrolledAt: true,status:true,
        course: { select: { title: true,subscriptionEndsAt:true } },
        student: {
          select: { level: true, age: true, user: { select: { name: true, avatarUrl: true } } },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });
    const ids = [...new Set(enrollments.map((entry) => entry.studentId))];
    const [attendance, sessions, pendingReports] = await Promise.all([
      prisma.sessionAttendance.findMany({
        where: { studentId: { in: ids }, session: { teacherId, status: 'COMPLETED' } },
        select: { studentId: true, sessionId: true },
      }),
      prisma.classSession.findMany({
        where: { teacherId, status: 'COMPLETED' },
        select: { id: true, courseId: true, individualStudentId: true, scheduledAt: true },
      }),
      prisma.sessionReport.findMany({
        where: {
          studentId: { in: ids },
          session: { teacherId, status: 'COMPLETED' },
          publishedAt: null,
        },
        select: { studentId: true },
      }),
    ]);
    return {
      data: ids.map((studentId) => {
        const related = enrollments.filter((entry) => entry.studentId === studentId);
        const student = related[0].student;
        const eligibleSessions = sessions.filter(
          (session) =>
            related.some(
              (entry) =>
                entry.courseId === session.courseId && entry.enrolledAt <= session.scheduledAt
            ) &&
            (!session.individualStudentId || session.individualStudentId === studentId)
        );
        return {
          id: studentId,
          name: student.user.name,
          avatarUrl: student.user.avatarUrl,
          age: student.age,
          level: student.level,
          courses: related.map((entry) => ({ id: entry.courseId, title: entry.course.title,accessStatus:accessState(entry) })),
          attendance: {
            attended: attendance.filter(
              (entry) =>
                entry.studentId === studentId &&
                eligibleSessions.some((session) => session.id === entry.sessionId)
            ).length,
            total: eligibleSessions.length,
          },
          pendingReports: pendingReports.filter((entry) => entry.studentId === studentId).length,
        };
      }),
    };
  });

  app.get<{ Params: { studentId: string }; Querystring: { courseId?: string } }>(
    '/experience/students/:studentId',
    async (request) => {
      const teacherId = await teacher(request.user);
      const studentId = id.parse(request.params.studentId);
      const courseId = request.query.courseId ? id.parse(request.query.courseId) : undefined;
      const enrollment = await prisma.enrollment.findFirst({
        where: {
          studentId,
          status: 'ACTIVE',
          course: { teacherId, ...(courseId ? { id: courseId } : {}) },
        },
        select: {
          courseId: true,
          enrolledAt: true,
          course: { select: { title: true } },
          student: {
            select: {
              id: true,
              age: true,
              level: true,
              totalPoints: true,
              user: { select: { name: true, avatarUrl: true } },
              parent: { select: { user: { select: { name: true } } } },
            },
          },
        },
      });
      if (!enrollment) throw httpError(404, 'Student not found');
      const activeCourseId = enrollment.courseId;
      const [skills, reports, attendance, sessions, homework, games, notes] = await Promise.all([
        prisma.skillProgress.findMany({
          where: { studentId, skill: { courseId: activeCourseId } },
          select: { status: true, note: true, skill: { select: { title: true } } },
        }),
        prisma.sessionReport.findMany({
          where: {
            studentId,
            publishedAt: { not: null },
            session: { courseId: activeCourseId, teacherId },
          },
          select: {
            id: true,
            performance: true,
            note: true,
            publishedAt: true,
            session: { select: { title: true, scheduledAt: true } },
          },
          orderBy: { publishedAt: 'desc' },
          take: 10,
        }),
        prisma.sessionAttendance.count({
          where: {
            studentId,
            session: {
              courseId: activeCourseId,
              teacherId,
              status: 'COMPLETED',
              scheduledAt: { gte: enrollment.enrolledAt },
            },
          },
        }),
        prisma.classSession.count({
          where: {
            courseId: activeCourseId,
            teacherId,
            status: 'COMPLETED',
            scheduledAt: { gte: enrollment.enrolledAt },
            OR: [{ individualStudentId: null }, { individualStudentId: studentId }],
          },
        }),
        prisma.homeworkSubmission.findMany({
          where: { accepted:true, studentId, homework: { session: { courseId: activeCourseId, teacherId } } },
          select: { id: true, publishedAt: true, grades: true },
          take: 100,
        }),
        prisma.educationalGameAttempt.count({
          where: { studentId, courseId: activeCourseId, status: 'COMPLETE' },
        }),
        prisma.teacherStudentNote.findMany({
          where: { studentId, courseId: activeCourseId, teacherId },
          select: { id: true, body: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
      ]);
      return {
        data: {
          student: enrollment.student,
          course: { id: activeCourseId, title: enrollment.course.title },
          skills,
          reports,
          attendance: { attended: attendance, total: sessions },
          homework: {
            submitted: homework.length,
            graded: homework.filter((h) => h.publishedAt).length,
          },
          games: { completed: games },
          notes,
        },
      };
    }
  );

  app.post<{ Params: { studentId: string } }>(
    '/experience/students/:studentId/notes',
    async (request, reply) => {
      const teacherId = await teacher(request.user);
      const studentId = id.parse(request.params.studentId);
      const { courseId, body } = z
        .object({ courseId: id, body: z.string().trim().min(1).max(3000) })
        .strict()
        .parse(request.body);
      const enrolled = await prisma.enrollment.findFirst({
        where: { studentId, courseId, status: 'ACTIVE', course: { teacherId } },
        select: { id: true },
      });
      if (!enrolled) throw httpError(404, 'Student not found');
      const saved = await prisma.$transaction(async (tx) => {
        const note = await tx.teacherStudentNote.create({
          data: { teacherId, studentId, courseId, authorId: request.user.id, body },
        });
        await audit(tx, request.user.id, 'TEACHER_STUDENT_NOTE', note.id, { studentId, courseId });
        return note;
      });
      return reply.code(201).send({ data: saved });
    }
  );
}
