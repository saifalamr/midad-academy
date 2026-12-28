import {emit} from '../lib/communication';
import { entitled } from '../lib/entitlement';
import { dashboardFinance } from '../lib/finance';
import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { clearSessionCookie } from '../lib/session-cookie';
import { audit } from '../lib/academy-operations';

const id = z.string().min(1);
const role = z.enum(['PARENT', 'TEACHER']);

// Registered inside /api/admin, whose hook verifies ADMIN and the staff MFA session.
export async function adminBatchARoutes(app: FastifyInstance) {
  app.get('/batch-a/students/export', async (_request, reply) => {
    const students = await prisma.studentProfile.findMany({
      orderBy: { user: { name: 'asc' } },
      select: {
        id: true,
        age: true,
        level: true,
        user: { select: { name: true, username: true, createdAt: true } },
        parent: { select: { user: { select: { name: true } } } },
      },
    });
    const cell = (value: string | number | null | undefined) => {
      const raw = String(value ?? '');
      const safe = /^[=+@-]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = [
      ['student_id', 'name', 'username', 'age', 'level', 'parent', 'created_at'].join(','),
    ];
    for (const student of students)
      rows.push(
        [
          student.id,
          student.user.name,
          student.user.username,
          student.age,
          student.level,
          student.parent?.user.name,
          student.user.createdAt.toISOString(),
        ]
          .map(cell)
          .join(',')
      );
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="midad-students.csv"')
      .header('Cache-Control', 'no-store')
      .send(`\uFEFF${rows.join('\r\n')}\r\n`);
  });
  app.get('/batch-a/dashboard', async () => {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    const [
      students,
      parents,
      teachers,
      courses,
      activeEnrollments,
      todayLessons,
      liveRooms,
      payments,
      applications,
      placements,
      requests,
      activity,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT' } }),
      prisma.user.count({ where: { role: 'PARENT' } }),
      prisma.user.count({ where: { role: 'TEACHER' } }),
      prisma.course.count(),
      prisma.enrollment.count({ where: { ...entitled() } }),
      prisma.classSession.count({
        where: { scheduledAt: { gte: dayStart, lt: dayEnd }, status: { not: 'CANCELLED' } },
      }),
      prisma.classSession.count({ where: { status: 'LIVE' } }),
      dashboardFinance(),
      prisma.courseApplication.count({ where: { status: 'PENDING' } }),
      prisma.placementAttempt.count({ where: { status: 'PENDING_REVIEW' } }),
      prisma.academyServiceRequest.count({ where: { status: 'OPEN' } }),
      prisma.auditEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, action: true, targetId: true, createdAt: true },
      }),
    ]);
    return {
      data: {
        students,
        parents,
        teachers,
        courses,
        activeEnrollments,
        todayLessons,
        liveRooms,
        monthlyCompletedPayments: Object.entries(payments.monthly).map(([currency,amount])=>({currency,amount})),
        financeTimeZone: payments.timeZone,
        applications,
        placements,
        requests,
        activity,
      },
    };
  });

  app.get('/batch-a/people', async (request) => {
    const query = z
      .object({
        search: z.string().max(100).optional(),
        role: z.enum(['ALL', 'PARENT', 'STUDENT', 'TEACHER', 'ADMIN']).default('ALL'),
        page: z.coerce.number().int().min(1).default(1),
      })
      .parse(request.query);
    const where = {
      ...(query.role !== 'ALL' ? { role: query.role } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' as const } },
              { email: { contains: query.search, mode: 'insensitive' as const } },
              { username: { contains: query.search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [total, users, finance] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * 30,
        take: 30,
        select: {
          id: true,
          name: true,
          email: true,
          username: true,
          whatsappPhone: true,
          role: true,
          suspendedAt: true,
          avatarUrl: true,
          createdAt: true,
          studentProfile: {
            select: {
              id: true,
              age: true,
              level: true,
              parent: { select: { id: true, user: { select: { name: true } } } },
            },
          },
          parentProfile: {
            select: {
              id: true,
              _count: { select: { children: true } },
              children: {
                select: {
                  enrollments: { where: entitled(), select: { id: true } },
                  serviceRequests: { where: { status: 'OPEN' }, select: { id: true } },
                },
              },
            },
          },
          teacherProfile: { select: { id: true, _count: { select: { courses: true } } } },
        },
      }),
      dashboardFinance(),
    ]);
    return {data:{users:users.map(user=>({...user,payments:Object.entries(finance.byPayer[user.id]??{}).map(([currency,amount])=>({currency,amount}))})),total,page:query.page}};
  });

  app.get<{ Params: { id: string } }>('/batch-a/students/:id', async (request) => {
    const studentId = id.parse(request.params.id);
    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            avatarUrl: true,
            createdAt: true,
          },
        },
        parent: { select: { id: true, user: { select: { name: true, email: true } } } },
        enrollments: {
          include: { course: { select: { id: true, title: true } } },
          orderBy: { enrolledAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!student) throw httpError(404, 'Student not found');
    const [attendance, rewards, homework, games] = await Promise.all([
      prisma.sessionAttendance.count({ where: { studentId } }),
      prisma.studentRewardEvent.aggregate({
        where: { studentId },
        _sum: { xp: true, coins: true, coursePoints: true },
      }),
      prisma.homeworkSubmission.count({ where: { accepted:true, studentId, publishedAt: { not: null } } }),
      prisma.educationalGameAttempt.count({ where: { studentId, completedAt: { not: null } } }),
    ]);
    return { data: { ...student, attendance, homework, games, rewards: rewards._sum } };
  });

  app.get<{ Params: { id: string } }>('/batch-a/students/:id/notes', async (request) => {
    const studentId = id.parse(request.params.id);
    if (
      !(await prisma.studentProfile.findUnique({ where: { id: studentId }, select: { id: true } }))
    )
      throw httpError(404, 'Student not found');
    const notes = await prisma.auditEvent.findMany({
      where: { targetId: studentId, action: 'ADMIN_STUDENT_NOTE' },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { id: true, details: true, createdAt: true, actor: { select: { name: true } } },
    });
    return { data: notes };
  });
  app.post<{ Params: { id: string } }>('/batch-a/students/:id/notes', async (request, reply) => {
    const studentId = id.parse(request.params.id);
    const { text } = z
      .object({ text: z.string().trim().min(1).max(1000) })
      .strict()
      .parse(request.body);
    const note = await prisma.$transaction(async (tx) => {
      if (!(await tx.studentProfile.findUnique({ where: { id: studentId }, select: { id: true } })))
        throw httpError(404, 'Student not found');
      return audit(tx, request.user.id, 'ADMIN_STUDENT_NOTE', studentId, { text });
    });
    return reply.code(201).send({ data: { id: note.id, createdAt: note.createdAt } });
  });

  app.get<{ Params: { id: string } }>('/batch-a/teachers/:id', async (request) => {
    const teacherId = id.parse(request.params.id);
    const teacher = await prisma.teacherProfile.findUnique({
      where: { id: teacherId },
      select: {
        id: true,
        bio: true,
        qualifications: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        courses: {
          select: {
            id: true,
            title: true,
            format: true,
            _count: { select: { enrollments: true } },
          },
        },
        lessonSlots: {
          where: { approvedAt: { not: null }, canceledAt: null, startsAt: { gte: new Date() } },
          orderBy: { startsAt: 'asc' },
          take: 10,
          select: {
            id: true,
            startsAt: true,
            durationMinutes: true,
            course: { select: { title: true } },
          },
        },
        _count: { select: { classSessions: true } },
      },
    });
    if (!teacher) throw httpError(404, 'Teacher not found');
    return { data: teacher };
  });

  app.post('/batch-a/parents', async (request, reply) => {
    const body = z
      .object({
        name: z.string().trim().min(2).max(100),
        email: z.string().trim().toLowerCase().email(),
        password: z.string().min(10).max(128),
      })
      .strict()
      .parse(request.body);
    if (await prisma.user.findUnique({ where: { email: body.email }, select: { id: true } }))
      throw httpError(409, 'Email already in use');
    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          role: 'PARENT',
          parentProfile: { create: {} },
        },
        select: { id: true, name: true, email: true, role: true },
      });
      await emit(tx,'WELCOME',created.id,{userId:created.id});
      await audit(tx, request.user.id, 'ADMIN_PARENT_CREATED', created.id);
      return created;
    });
    return reply.code(201).send({ data: user });
  });

  app.patch<{ Params: { id: string } }>('/batch-a/users/:id', async (request) => {
    const userId = id.parse(request.params.id);
    const body = z
      .object({
        name: z.string().trim().min(2).max(100).optional(),
        email: z.string().trim().toLowerCase().email().optional(),
        whatsappPhone: z.string().trim().max(30).nullable().optional(),
        role: role.optional(),
      })
      .strict()
      .parse(request.body);
    if (!Object.keys(body).length) throw httpError(400, 'No changes provided');
    return {
      data: await prisma.$transaction(async (tx) => {
        const current = await tx.user.findUnique({
          where: { id: userId },
          include: {
            teacherProfile: { select: { id: true, _count: { select: { courses: true } } } },
            parentProfile: { select: { id: true, _count: { select: { children: true } } } },
            studentProfile: { select: { id: true } },
          },
        });
        if (!current) throw httpError(404, 'User not found');
        if (current.role === 'ADMIN' && body.email && body.email !== current.email)
          throw httpError(409, 'Administrator email changes require verified account recovery');
        if (
          body.email &&
          body.email !== current.email &&
          (await tx.user.findUnique({ where: { email: body.email }, select: { id: true } }))
        )
          throw httpError(409, 'Email already in use');
        if (
          current.role === 'ADMIN' ||
          current.role === 'STUDENT' ||
          current.id === request.user.id
        ) {
          if (body.role && body.role !== current.role)
            throw httpError(409, 'Protected account role cannot be changed');
        }
        if (body.role && body.role !== current.role) {
          if (
            current.studentProfile ||
            (current.teacherProfile?._count.courses ?? 0) > 0 ||
            (current.parentProfile?._count.children ?? 0) > 0
          )
            throw httpError(409, 'Account has linked educational records');
          if (body.role === 'TEACHER' && !current.teacherProfile)
            await tx.teacherProfile.create({
              data: { userId, bio: '', qualifications: [], hourlyRate: 0 },
            });
          if (body.role === 'PARENT' && !current.parentProfile)
            await tx.parentProfile.create({ data: { userId } });
        }
        const updated = await tx.user.update({
          where: { id: userId },
          data: {
            ...body,
            ...(body.role && body.role !== current.role ? { tokenVersion: { increment: 1 } } : {}),
          },
          select: { id: true, name: true, email: true, role: true, whatsappPhone: true },
        });
        await audit(
          tx,
          request.user.id,
          body.role && body.role !== current.role
            ? 'ADMIN_USER_ROLE_CHANGED'
            : 'ADMIN_USER_UPDATED',
          userId
        );
        return updated;
      }),
    };
  });

  app.patch<{ Params: { id: string } }>('/batch-a/users/:id/status', async (request) => {
    const userId = id.parse(request.params.id);
    const body = z.object({ suspended: z.boolean(), reason: z.string().trim().min(10).max(500) }).strict().parse(request.body);
    return { data: await prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(20261223)`;
      const current = await tx.user.findUnique({ where: { id: userId }, select: { id: true, role: true, suspendedAt: true } });
      if (!current) throw httpError(404, 'User not found');
      if (current.id === request.user.id && body.suspended) throw httpError(409, 'Cannot suspend your own administrator account');
      if (current.role === 'ADMIN' && body.suspended && !current.suspendedAt && await tx.user.count({ where: { role: 'ADMIN', suspendedAt: null } }) <= 1)
        throw httpError(409, 'Cannot suspend the last active administrator');
      if (Boolean(current.suspendedAt) === body.suspended) return current;
      const saved = await tx.user.update({ where: { id: current.id }, data: { suspendedAt: body.suspended ? new Date() : null, tokenVersion: { increment: 1 } }, select: { id: true, role: true, suspendedAt: true } });
      await audit(tx, request.user.id, body.suspended ? 'ADMIN_USER_SUSPENDED' : 'ADMIN_USER_RESTORED', current.id, { reason: body.reason });
      return saved;
    }) };
  });

  app.get('/batch-a/security', async (request) => {
    const [mfa, recoveryCodes, user] = await Promise.all([
      prisma.staffMfa.findUnique({
        where: { userId: request.user.id },
        select: { enabledAt: true, createdAt: true },
      }),
      prisma.staffRecoveryCode.count({ where: { userId: request.user.id, usedAt: null } }),
      prisma.user.findUniqueOrThrow({
        where: { id: request.user.id },
        select: { name: true, email: true, updatedAt: true, tokenVersion: true },
      }),
    ]);
    const sessions = await prisma.userSession.findMany({ where: { userId: request.user.id, tokenVersion: user.tokenVersion, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, userAgent: true, createdAt: true, expiresAt: true }, orderBy: { createdAt: 'desc' }, take: 30 });
    return {
      data: {
        ...user,
        mfaEnabledAt: mfa?.enabledAt ?? null,
        remainingRecoveryCodes: recoveryCodes,
        sessions: sessions.map(session => ({ ...session, current: session.id === request.user.sessionId })),
      },
    };
  });
  app.post<{ Params: { id: string } }>('/batch-a/security/sessions/:id/revoke', async request => {
    const sessionId = id.parse(request.params.id);
    if (sessionId === request.user.sessionId) throw httpError(409, 'Use logout to end the current session');
    const changed = await prisma.$transaction(async tx => {
      const result = await tx.userSession.updateMany({ where: { id: sessionId, userId: request.user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      if (result.count) await audit(tx, request.user.id, 'ADMIN_SESSION_REVOKED', sessionId);
      return result.count;
    });
    if (!changed) throw httpError(404, 'Session not found');
    return { data: { revoked: true } };
  });
  app.post('/batch-a/security/logout-all', async (request, reply) => {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: request.user.id },
        data: { tokenVersion: { increment: 1 } },
      });
      await audit(tx, request.user.id, 'ADMIN_SESSIONS_REVOKED', request.user.id);
    });
    clearSessionCookie(reply);
    return { data: { revoked: true } };
  });
}
