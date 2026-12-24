import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit, requireAdmin } from '../lib/academy-operations';
import { lockCourse } from '../lib/enrollment';

const id = z.string().min(1).max(100);
const rubricBody = z
  .object({
    title: z.string().trim().min(2).max(120),
    skills: z
      .array(
        z.object({
          key: z.string().regex(/^[a-z][a-z0-9_]{0,40}$/),
          label: z.string().trim().min(2).max(100),
          options: z.array(z.string().trim().min(1).max(100)).min(2).max(12),
        })
      )
      .min(1)
      .max(12),
    levels: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
    active: z.boolean().default(true),
  })
  .refine(
    (v) =>
      new Set(v.skills.map((s) => s.key)).size === v.skills.length &&
      new Set(v.levels).size === v.levels.length
  );
const ruleBody = z
  .object({
    courseId: id,
    fromLevel: z.string().trim().min(1).max(100),
    toLevel: z.string().trim().min(1).max(100),
    minCompletedLessons: z.number().int().min(0),
    minAchievedSkills: z.number().int().min(0),
    minPublishedReports: z.number().int().min(0),
    active: z.boolean().default(true),
  })
  .refine((v) => v.fromLevel !== v.toLevel);

export async function teacherBatchCRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  async function teacher(user: { id: string; role: string }) {
    if (user.role !== 'TEACHER') throw httpError(403, 'Teacher access required');
    const row = await prisma.teacherProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!row) throw httpError(404, 'Teacher profile not found');
    return row.id;
  }
  async function ownedSession(user: { id: string; role: string }, sessionId: string) {
    const teacherId = await teacher(user);
    const session = await prisma.classSession.findFirst({
      where: { id: id.parse(sessionId), teacherId },
      include: {
        course: { select: { title: true, timeZone: true } },
        attendance: true,
        attendanceReviews: true,
        visits: {
          where: { role: 'STUDENT' },
          select: { userId: true, joinedAt: true, lastSeenAt: true, leftAt: true },
        },
        materials: true,
        teacherGames: { include: { game: { select: { title: true } } } },
      },
    });
    if (!session) throw httpError(404, 'Session not found');
    return session;
  }
  async function sessionRoster(session: Awaited<ReturnType<typeof ownedSession>>) {
    const students = await prisma.studentProfile.findMany({
      where: {
        ...(session.individualStudentId ? { id: session.individualStudentId } : {}),
        OR: [
          {
            enrollments: {
              some: { courseId: session.courseId, enrolledAt: { lte: session.scheduledAt } },
            },
          },
          { attendance: { some: { sessionId: session.id } } },
          { attendanceReviews: { some: { sessionId: session.id } } },
          { sessionReports: { some: { sessionId: session.id } } },
        ],
      },
      select: { id: true, userId: true, user: { select: { name: true } } },
      orderBy: { user: { name: 'asc' } },
    });
    return students.map((student) => {
      const visits = session.visits.filter((v) => v.userId === student.userId);
      const minutes = visits.reduce(
        (sum, visit) =>
          sum +
          (visit.joinedAt
            ? Math.max(
                0,
                Math.round(
                  ((visit.leftAt ?? visit.lastSeenAt ?? new Date()).getTime() -
                    visit.joinedAt.getTime()) /
                    60000
                )
              )
            : 0),
        0
      );
      const joined =
        session.attendance.some((a) => a.studentId === student.id) || visits.length > 0;
      const review = session.attendanceReviews.find((a) => a.studentId === student.id);
      return {
        id: student.id,
        name: student.user.name,
        verifiedJoined: joined,
        verifiedMinutes: minutes,
        status: review?.status ?? (joined ? 'PRESENT' : 'ABSENT'),
        note: review?.note ?? '',
        reviewedAt: review?.reviewedAt ?? null,
      };
    });
  }

  app.get('/writing', async (request) => {
    const teacherId = await teacher(request.user);
    return {
      data: await prisma.writingAttempt.findMany({
        where: { task: { session: { teacherId } } },
        include: {
          student: { select: { user: { select: { name: true } } } },
          task: {
            select: {
              id: true,
              title: true,
              word: true,
              guides: true,
              mode: true,
              session: { select: { id: true, title: true, courseId: true } },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
        take: 100,
      }),
    };
  });
  app.get('/writing/:attemptId', async (request) => {
    const teacherId = await teacher(request.user);
    const attempt = await prisma.writingAttempt.findFirst({
      where: {
        id: id.parse((request.params as { attemptId: string }).attemptId),
        task: { session: { teacherId } },
      },
      include: {
        student: { select: { user: { select: { name: true } } } },
        task: { select: { title: true, word: true, guides: true, mode: true, sessionId: true } },
      },
    });
    if (!attempt) throw httpError(404, 'Handwriting attempt not found');
    return { data: attempt };
  });

  app.get('/placements', async (request) => {
    const teacherId = await teacher(request.user);
    const slots = await prisma.teacherAssessmentSlot.findMany({
      where: { teacherId, studentId: { not: null } },
      include: {
        student: { select: { age: true, user: { select: { name: true } } } },
        attempt: { select: { id: true, status: true, recommendedLevel: true, publishedAt: true } },
      },
      orderBy: { startsAt: 'desc' },
      take: 100,
    });
    const attempts = await prisma.placementAttempt.findMany({
      where: {
        OR: [{ assignedTeacherId: teacherId }, { course: { teacherId } }],
        slots: { none: { teacherId } },
      },
      include: { student: { select: { age: true, user: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { data: { slots, attempts } };
  });
  app.post('/placements/slots/:slotId/start', async (request) => {
    const teacherId = await teacher(request.user);
    const slotId = id.parse((request.params as { slotId: string }).slotId);
    return {
      data: await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "TeacherAssessmentSlot" WHERE id = ${slotId} FOR UPDATE`;
        const slot = await tx.teacherAssessmentSlot.findFirst({
          where: { id: slotId, teacherId, studentId: { not: null }, parentId: { not: null } },
        });
        if (!slot) throw httpError(404, 'Placement appointment not assigned');
        if (slot.attemptId)
          return tx.placementAttempt.findUniqueOrThrow({ where: { id: slot.attemptId } });
        const attempt = await tx.placementAttempt.create({
          data: {
            parentId: slot.parentId!,
            studentId: slot.studentId!,
            assignedTeacherId: teacherId,
            answers: [],
          },
        });
        await tx.teacherAssessmentSlot.update({
          where: { id: slotId },
          data: { attemptId: attempt.id },
        });
        await audit(tx, request.user.id, 'PLACEMENT_APPOINTMENT_STARTED', slotId, {
          attemptId: attempt.id,
          studentId: slot.studentId,
        });
        return attempt;
      }),
    };
  });
  async function ownedPlacement(user: { id: string; role: string }, attemptId: string) {
    const teacherId = await teacher(user);
    const attempt = await prisma.placementAttempt.findFirst({
      where: {
        id: id.parse(attemptId),
        OR: [
          { assignedTeacherId: teacherId },
          { course: { teacherId } },
          { slots: { some: { teacherId } } },
        ],
      },
      include: {
        student: { select: { age: true, user: { select: { name: true } } } },
        slots: { where: { teacherId }, select: { id: true, startsAt: true } },
      },
    });
    if (!attempt) throw httpError(404, 'Placement not assigned to teacher');
    return attempt;
  }
  app.get('/placements/:attemptId', async (request) => {
    const attempt = await ownedPlacement(
      request.user,
      (request.params as { attemptId: string }).attemptId
    );
    const rubric = attempt.publishedAt && attempt.rubricSnapshot
      ? attempt.rubricSnapshot
      : await prisma.placementRubric.findFirst({
          where: { active: true },
          orderBy: { createdAt: 'desc' },
        });
    return { data: { attempt, rubric } };
  });
  app.post('/placements/:attemptId/publish', async (request) => {
    const initial = await ownedPlacement(
      request.user,
      (request.params as { attemptId: string }).attemptId
    );
    const teacherId = await teacher(request.user);
    const rubric = await prisma.placementRubric.findFirst({
      where: { active: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!rubric) throw httpError(409, 'Admin must configure a placement rubric');
    const skills = rubric.skills as { key: string; label: string; options: string[] }[];
    const levels = rubric.levels as string[];
    const body = z
      .object({
        skillRatings: z.record(z.string().min(1).max(100)),
        recommendedLevel: z.string().min(1).max(100),
        teacherNote: z.string().trim().min(3).max(3000),
      })
      .parse(request.body);
    if (
      !levels.includes(body.recommendedLevel) ||
      Object.keys(body.skillRatings).length !== skills.length ||
      skills.some((s) => !s.options.includes(body.skillRatings[s.key]))
    )
      throw httpError(400, 'Assessment does not match approved rubric');
    return {
      data: await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "PlacementAttempt" WHERE id = ${initial.id} FOR UPDATE`;
        const current = await tx.placementAttempt.findUniqueOrThrow({ where: { id: initial.id } });
        const stillAssigned = await tx.placementAttempt.count({
          where: {
            id: initial.id,
            OR: [
              { assignedTeacherId: teacherId },
              { course: { teacherId } },
              { slots: { some: { teacherId } } },
            ],
          },
        });
        if (!stillAssigned) throw httpError(404, 'Placement not assigned to teacher');
        if (current.publishedAt) throw httpError(409, 'Assessment already published');
        const result = await tx.placementAttempt.update({
          where: { id: initial.id },
          data: {
            skillRatings: body.skillRatings,
            rubricSnapshot: { id: rubric.id, title: rubric.title, skills, levels },
            recommendedLevel: body.recommendedLevel,
            teacherNote: body.teacherNote,
            status: 'REVIEWED',
            reviewerId: request.user.id,
            reviewedAt: new Date(),
            publishedAt: new Date(),
          },
        });
        await audit(tx, request.user.id, 'PLACEMENT_PUBLISHED', result.id, {
          studentId: result.studentId,
          rubricId: rubric.id,
          recommendedLevel: result.recommendedLevel,
        });
        await tx.studentNotification.create({
          data: {
            studentId: result.studentId,
            title: 'نتيجة تقييم تحديد المستوى',
            body: 'نُشرت نتيجة تقييم تحديد المستوى.',
            href: '/student/progress',
          },
        });
        const parent = await tx.parentProfile.findUniqueOrThrow({
          where: { id: result.parentId },
          select: { userId: true },
        });
        await tx.academyNotice.create({
          data: {
            userId: parent.userId,
            title: 'نتيجة تقييم تحديد المستوى',
            body: 'نُشرت نتيجة تقييم طفلك.',
            href: '/parent/reports',
          },
        });
        return result;
      }),
    };
  });
  app.post('/rubrics', async (request) => {
    requireAdmin(request.user);
    const body = rubricBody.parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const result = await tx.placementRubric.create({ data: body });
        await audit(tx, request.user.id, 'PLACEMENT_RUBRIC_CREATED', result.id);
        return result;
      }),
    };
  });
  app.put('/progression/rules', async (request) => {
    requireAdmin(request.user);
    const body = ruleBody.parse(request.body);
    if (!(await prisma.course.findUnique({ where: { id: body.courseId } })))
      throw httpError(404, 'Course not found');
    return {
      data: await prisma.$transaction(async (tx) => {
        const result = await tx.levelProgressionRule.upsert({
          where: {
            courseId_fromLevel_toLevel: {
              courseId: body.courseId,
              fromLevel: body.fromLevel,
              toLevel: body.toLevel,
            },
          },
          create: body,
          update: body,
        });
        await audit(tx, request.user.id, 'LEVEL_RULE_SET', result.id, body);
        return result;
      }),
    };
  });
  app.get('/progression/:studentId', async (request) => {
    const teacherId = await teacher(request.user);
    const studentId = id.parse((request.params as { studentId: string }).studentId);
    const student = await prisma.studentProfile.findFirst({
      where: { id: studentId, enrollments: { some: { status: 'ACTIVE', course: { teacherId } } } },
      select: { id: true, level: true, user: { select: { name: true } } },
    });
    if (!student) throw httpError(404, 'Student not assigned to teacher');
    const rules = await prisma.levelProgressionRule.findMany({
      where: {
        fromLevel: student.level,
        active: true,
        course: { teacherId, enrollments: { some: { studentId, status: 'ACTIVE' } } },
      },
      include: { course: { select: { title: true } } },
    });
    const progress = await Promise.all(
      rules.map(async (rule) => ({
        rule,
        completedLessons: await prisma.learningState.count({
          where: { studentId, completedAt: { not: null }, content: { courseId: rule.courseId } },
        }),
        achievedSkills: await prisma.skillProgress.count({
          where: { studentId, status: 'MASTERED', skill: { courseId: rule.courseId } },
        }),
        publishedReports: await prisma.sessionReport.count({
          where: { studentId, publishedAt: { not: null }, session: { courseId: rule.courseId } },
        }),
      }))
    );
    const note = await prisma.teacherStudentNote.findFirst({
      where: {
        studentId,
        teacherId,
        kind: 'LEVEL_RECOMMENDATION',
        courseId: { in: rules.map((rule) => rule.courseId) },
      },
      orderBy: { createdAt: 'desc' },
      select: { body: true },
    });
    return { data: { student, progress, recommendation: note?.body ?? '' } };
  });
  app.post('/progression/:studentId/recommend', async (request) => {
    const teacherId = await teacher(request.user);
    const studentId = id.parse((request.params as { studentId: string }).studentId);
    const body = z
      .object({ ruleId: id, recommendation: z.string().trim().min(3).max(3000) })
      .parse(request.body);
    const rule = await prisma.levelProgressionRule.findFirst({
      where: {
        id: body.ruleId,
        active: true,
        course: { teacherId, enrollments: { some: { studentId, status: 'ACTIVE' } } },
      },
    });
    if (!rule) throw httpError(404, 'Progression not assigned to teacher');
    return {
      data: await prisma.$transaction(async (tx) => {
        await lockCourse(tx, rule.courseId);
        const current = await tx.studentProfile.findUniqueOrThrow({
          where: { id: studentId },
          select: { level: true },
        });
        if (current.level !== rule.fromLevel) throw httpError(409, 'Student level changed');
        const note = await tx.teacherStudentNote.create({
          data: {
            teacherId,
            studentId,
            courseId: rule.courseId,
            authorId: request.user.id,
            body: body.recommendation,
            kind: 'LEVEL_RECOMMENDATION',
          },
        });
        await audit(tx, request.user.id, 'LEVEL_PRACTICE_RECOMMENDED', note.id, {
          ruleId: rule.id,
          studentId,
        });
        return note;
      }),
    };
  });
  app.post('/progression/:studentId/approve', async (request) => {
    const teacherId = await teacher(request.user);
    const studentId = id.parse((request.params as { studentId: string }).studentId);
    const body = z
      .object({ ruleId: id, recommendation: z.string().trim().min(3).max(3000) })
      .parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
        const student = await tx.studentProfile.findUnique({ where: { id: studentId } });
        const ruleCourse = await tx.levelProgressionRule.findUnique({
          where: { id: body.ruleId },
          select: { courseId: true },
        });
        if (!ruleCourse) throw httpError(404, 'Progression rule not found');
        await lockCourse(tx, ruleCourse.courseId);
        const rule = await tx.levelProgressionRule.findFirst({
          where: {
            id: body.ruleId,
            active: true,
            course: { teacherId, enrollments: { some: { studentId, status: 'ACTIVE' } } },
          },
        });
        if (!student || !rule) throw httpError(404, 'Progression not assigned to teacher');
        if (student.level !== rule.fromLevel) throw httpError(409, 'Student level changed');
        const completedLessons = await tx.learningState.count({
          where: { studentId, completedAt: { not: null }, content: { courseId: rule.courseId } },
        });
        const achievedSkills = await tx.skillProgress.count({
          where: { studentId, status: 'MASTERED', skill: { courseId: rule.courseId } },
        });
        const publishedReports = await tx.sessionReport.count({
          where: { studentId, publishedAt: { not: null }, session: { courseId: rule.courseId } },
        });
        if (
          completedLessons < rule.minCompletedLessons ||
          achievedSkills < rule.minAchievedSkills ||
          publishedReports < rule.minPublishedReports
        )
          throw httpError(409, 'Approved progression requirements not met');
        await tx.studentProfile.update({ where: { id: studentId }, data: { level: rule.toLevel } });
        const approval = await tx.studentLevelApproval.create({
          data: { studentId, level: rule.toLevel, approvedById: request.user.id },
        });
        await tx.teacherStudentNote.create({
          data: {
            teacherId,
            studentId,
            courseId: rule.courseId,
            authorId: request.user.id,
            body: body.recommendation,
            kind: 'LEVEL_RECOMMENDATION',
          },
        });
        await audit(tx, request.user.id, 'STUDENT_LEVEL_APPROVED', approval.id, {
          ruleId: rule.id,
          courseId: rule.courseId,
          fromLevel: rule.fromLevel,
          toLevel: rule.toLevel,
          recommendation: body.recommendation,
          completedLessons,
          achievedSkills,
          publishedReports,
        });
        await tx.studentNotification.create({
          data: {
            studentId,
            title: 'تم اعتماد مستواك الجديد',
            body: `المستوى: ${rule.toLevel}`,
            href: '/student/progress',
          },
        });
        return approval;
      }),
    };
  });
  app.get('/sessions', async (request) => {
    const teacherId = await teacher(request.user);
    return {
      data: await prisma.classSession.findMany({
        where: { teacherId, status: { in: ['LIVE', 'COMPLETED'] } },
        select: {
          id: true,
          title: true,
          scheduledAt: true,
          durationMinutes: true,
          status: true,
          course: { select: { title: true, timeZone: true } },
        },
        orderBy: { scheduledAt: 'desc' },
        take: 100,
      }),
    };
  });
  app.get('/sessions/:sessionId/attendance', async (request) => {
    const session = await ownedSession(
      request.user,
      (request.params as { sessionId: string }).sessionId
    );
    return { data: { session, students: await sessionRoster(session) } };
  });
  app.put('/sessions/:sessionId/attendance/:studentId', async (request) => {
    const session = await ownedSession(
      request.user,
      (request.params as { sessionId: string }).sessionId
    );
    if (!['LIVE', 'COMPLETED'].includes(session.status))
      throw httpError(409, 'Attendance review requires a started session');
    const studentId = id.parse((request.params as { studentId: string }).studentId);
    const body = z
      .object({
        status: z.enum(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED']),
        note: z.string().trim().max(1000),
      })
      .parse(request.body);
    const rosterStudent = (await sessionRoster(session)).find((s) => s.id === studentId);
    if (!rosterStudent)
      throw httpError(404, 'Student not in session roster');
    if (rosterStudent.verifiedJoined !== ['PRESENT', 'LATE'].includes(body.status) && body.note.length < 3)
      throw httpError(400, 'Explain a correction that differs from classroom join evidence');
    return {
      data: await prisma.$transaction(async (tx) => {
        await lockCourse(tx, session.courseId);
        const publishedReport = await tx.sessionReport.findUnique({ where: { sessionId_studentId: { sessionId: session.id, studentId } }, select: { publishedAt: true, performance: true } });
        if (publishedReport?.publishedAt && !['PRESENT', 'LATE'].includes(body.status) && publishedReport.performance !== 'NOT_ASSESSED')
          throw httpError(409, 'Published lesson report conflicts with this attendance correction');
        const result = await tx.teacherAttendanceReview.upsert({
          where: { sessionId_studentId: { sessionId: session.id, studentId } },
          create: { sessionId: session.id, studentId, reviewedById: request.user.id, ...body },
          update: { ...body, reviewedById: request.user.id, reviewedAt: new Date() },
        });
        await audit(tx, request.user.id, 'ATTENDANCE_REVIEWED', session.id, {
          studentId,
          status: body.status,
          note: body.note,
        });
        return result;
      }),
    };
  });
  app.get('/sessions/:sessionId/report/:studentId', async (request) => {
    const session = await ownedSession(
      request.user,
      (request.params as { sessionId: string }).sessionId
    );
    const studentId = id.parse((request.params as { studentId: string }).studentId);
    const roster = await sessionRoster(session);
    const student = roster.find((s) => s.id === studentId);
    if (!student) throw httpError(404, 'Student not in session roster');
    const report = await prisma.sessionReport.findUnique({
      where: { sessionId_studentId: { sessionId: session.id, studentId } },
    });
    const assignedGames = session.teacherGames.filter(
      (g) => !g.studentId || g.studentId === studentId
    );
    const window = {
      gte: session.startedAt ?? session.scheduledAt,
      lte: session.endedAt ?? new Date(),
    };
    const [completedMaterials, gameAttempts] = await Promise.all([
      prisma.learningState.findMany({
        where: {
          studentId,
          contentId: { in: session.materials.map((m) => m.contentId) },
          completedAt: window,
        },
        select: { contentId: true },
      }),
      prisma.educationalGameAttempt.findMany({
        where: {
          studentId,
          courseId: session.courseId,
          status: 'COMPLETE',
          completedAt: window,
          OR: [{ classroomAssignmentId: null }, { classroomAssignment: { mode: { not: 'HOMEWORK' } } }],
          version: { gameId: { in: assignedGames.filter((g) => g.mode !== 'HOMEWORK').map((g) => g.gameId) } },
        },
        select: { score: true, maxScore: true },
        take: 100,
      }),
    ]);
    const completed = new Set(completedMaterials.map((m) => m.contentId));
    return {
      data: {
        session,
        student,
        report,
        activities: session.materials.filter((m) => completed.has(m.contentId)).map((m) => m.title),
        assignedGames: assignedGames.map((g) => g.game.title),
        gameAttempts,
      },
    };
  });
}
