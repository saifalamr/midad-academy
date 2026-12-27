import { createSessionId } from '../lib/tracked-session';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit } from '../lib/academy-operations';
import { setSessionCookie } from '../lib/session-cookie';
import { uploadToCloudinary } from './upload';
import { config } from '../config';

const id = z.string().min(1).max(100);
export async function teacherBatchDRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  async function teacher(user: { id: string; role: string }) {
    if (user.role !== 'TEACHER') throw httpError(403, 'Teacher access required');
    const row = await prisma.teacherProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!row) throw httpError(404, 'Teacher profile not found');
    return row.id;
  }
  app.get('/progress-reports', async (request) => {
    const teacherId = await teacher(request.user);
    const enrollments = await prisma.enrollment.findMany({ where: { status: 'ACTIVE', course: { teacherId } }, select: { studentId: true, courseId: true, student: { select: { user: { select: { name: true, avatarUrl: true } }, level: true } }, course: { select: { title: true } } }, take: 200 });
    const reports = await Promise.all(enrollments.map(async (e) => {
      const [lessons, attendance, homework, games, skills] = await Promise.all([
        prisma.sessionReport.count({ where: { studentId: e.studentId, publishedAt: { not: null }, session: { courseId: e.courseId, teacherId } } }),
        prisma.sessionAttendance.count({ where: { studentId: e.studentId, session: { courseId: e.courseId, teacherId, status: 'COMPLETED' } } }),
        prisma.homeworkSubmission.count({ where: { accepted:true, studentId: e.studentId, publishedAt: { not: null }, homework: { session: { courseId: e.courseId, teacherId } } } }),
        prisma.educationalGameAttempt.count({ where: { studentId: e.studentId, courseId: e.courseId, status: 'COMPLETE' } }),
        prisma.skillProgress.findMany({ where: { studentId: e.studentId, skill: { courseId: e.courseId } }, select: { status: true } }),
      ]);
      return { studentId: e.studentId, studentName: e.student.user.name, avatarUrl: e.student.user.avatarUrl, level: e.student.level, courseId: e.courseId, courseTitle: e.course.title, lessons, attendance, gradedHomework: homework, completedGames: games, skills: { total: skills.length, achieved: skills.filter((s) => s.status === 'ACHIEVED').length } };
    }));
    return { data: reports };
  });
  app.get('/progress-reports/saved', async (request) => {
    const teacherId = await teacher(request.user);
    return { data: await prisma.teacherProgressReport.findMany({ where: { teacherId }, select: { id: true, studentId: true, courseId: true, title: true, note: true, snapshot: true, publishedAt: true, createdAt: true, student: { select: { user: { select: { name: true } } } }, course: { select: { title: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }) };
  });
  app.post('/progress-reports', { config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (request, reply) => {
    const teacherId = await teacher(request.user);
    const body = z.object({ studentId: id, courseId: id, title: z.string().trim().min(2).max(160), note: z.string().trim().max(3000).default('') }).strict().parse(request.body);
    const enrollment = await prisma.enrollment.findFirst({ where: { studentId: body.studentId, courseId: body.courseId, status: 'ACTIVE', course: { teacherId } }, select: { id: true } });
    if (!enrollment) throw httpError(404, 'Student not assigned to teacher');
    const [lessons, attendance, homework, games, skills] = await Promise.all([
      prisma.sessionReport.count({ where: { studentId: body.studentId, publishedAt: { not: null }, session: { courseId: body.courseId, teacherId } } }),
      prisma.sessionAttendance.count({ where: { studentId: body.studentId, session: { courseId: body.courseId, teacherId, status: 'COMPLETED' } } }),
      prisma.homeworkSubmission.count({ where: { accepted:true, studentId: body.studentId, publishedAt: { not: null }, homework: { session: { courseId: body.courseId, teacherId } } } }),
      prisma.educationalGameAttempt.count({ where: { studentId: body.studentId, courseId: body.courseId, status: 'COMPLETE' } }),
      prisma.skillProgress.findMany({ where: { studentId: body.studentId, skill: { courseId: body.courseId } }, select: { status: true } }),
    ]);
    const snapshot = { generatedAt: new Date().toISOString(), lessons, attendance, gradedHomework: homework, completedGames: games, skills: { total: skills.length, achieved: skills.filter((s) => s.status === 'ACHIEVED').length } };
    const saved = await prisma.$transaction(async (tx) => {
      const report = await tx.teacherProgressReport.create({ data: { studentId: body.studentId, courseId: body.courseId, teacherId, title: body.title, note: body.note, snapshot } });
      await audit(tx, request.user.id, 'TEACHER_PROGRESS_REPORT_DRAFTED', report.id, { studentId: body.studentId, courseId: body.courseId });
      return report;
    });
    return reply.code(201).send({ data: saved });
  });
  app.patch<{ Params: { reportId: string } }>('/progress-reports/:reportId', async (request) => {
    const teacherId = await teacher(request.user);
    const reportId = id.parse(request.params.reportId);
    const body = z.object({ note: z.string().trim().max(3000).optional(), publish: z.boolean().optional() }).strict().parse(request.body);
    const existing = await prisma.teacherProgressReport.findFirst({ where: { id: reportId, teacherId } });
    if (!existing) throw httpError(404, 'Report unavailable');
    if (existing.publishedAt) throw httpError(409, 'Published reports are immutable');
    if (!(await prisma.enrollment.findFirst({ where: { studentId: existing.studentId, courseId: existing.courseId, status: 'ACTIVE', course: { teacherId } }, select: { id: true } }))) throw httpError(409, 'Student no longer assigned');
    return { data: await prisma.$transaction(async (tx) => {
      const updated = await tx.teacherProgressReport.updateMany({ where: { id: reportId, teacherId, publishedAt: null }, data: { ...(body.note !== undefined ? { note: body.note } : {}), ...(body.publish ? { publishedAt: new Date() } : {}) } });
      if (!updated.count) throw httpError(409, 'Report already published');
      await audit(tx, request.user.id, body.publish ? 'TEACHER_PROGRESS_REPORT_PUBLISHED' : 'TEACHER_PROGRESS_REPORT_UPDATED', reportId);
      if (body.publish) {
        const child = await tx.studentProfile.findUniqueOrThrow({ where: { id: existing.studentId }, select: { parent: { select: { userId: true } } } });
        if (child.parent) await tx.academyNotice.create({ data: { userId: child.parent.userId, title: 'تقرير تقدم جديد', body: existing.title, href: '/parent/reports' } });
      }
      return tx.teacherProgressReport.findUniqueOrThrow({ where: { id: reportId } });
    }) };
  });
  app.get('/threads', async (request) => {
    const teacherId = await teacher(request.user);
    const enrollments = await prisma.enrollment.findMany({ where: { status: 'ACTIVE', course: { teacherId }, student: { parentId: { not: null } } }, select: { studentId: true, courseId: true, student: { select: { user: { select: { name: true, avatarUrl: true } }, parent: { select: { user: { select: { name: true } } } } } }, course: { select: { title: true } } }, take: 200 });
    const [latest, unread] = await Promise.all([
      prisma.parentTeacherMessage.findMany({ where: { teacherId, OR: enrollments.map((e) => ({ studentId: e.studentId, courseId: e.courseId })) }, orderBy: { createdAt: 'desc' }, select: { studentId: true, courseId: true, body: true, createdAt: true, senderId: true }, take: 500 }),
      prisma.parentTeacherMessage.groupBy({ by: ['studentId', 'courseId'], where: { teacherId, senderId: { not: request.user.id }, teacherReadAt: null }, _count: { id: true } }),
    ]);
    return { data: enrollments.map((e) => ({ studentId: e.studentId, courseId: e.courseId, studentName: e.student.user.name, parentName: e.student.parent?.user.name, avatarUrl: e.student.user.avatarUrl, courseTitle: e.course.title, latest: latest.find((m) => m.studentId === e.studentId && m.courseId === e.courseId) ?? null, unread: unread.find((m) => m.studentId === e.studentId && m.courseId === e.courseId)?._count.id ?? 0 })) };
  });
  app.get<{ Params: { studentId: string; courseId: string } }>('/threads/:studentId/:courseId', async (request) => {
    const teacherId = await teacher(request.user);
    const { studentId, courseId } = z.object({ studentId: id, courseId: id }).parse(request.params);
    const enrollment = await prisma.enrollment.findFirst({ where: { studentId, courseId, status: 'ACTIVE', course: { teacherId }, student: { parentId: { not: null } } }, select: { id: true } });
    if (!enrollment) throw httpError(404, 'Conversation unavailable');
    return { data: await prisma.parentTeacherMessage.findMany({ where: { studentId, courseId, teacherId }, select: { id: true, body: true, senderId: true, createdAt: true, attachmentUrl: true, attachmentName: true }, orderBy: { createdAt: 'asc' }, take: 200 }) };
  });
  app.patch<{ Params: { studentId: string; courseId: string } }>('/threads/:studentId/:courseId/read', async (request) => {
    const teacherId = await teacher(request.user);
    const { studentId, courseId } = z.object({ studentId: id, courseId: id }).parse(request.params);
    const enrollment = await prisma.enrollment.findFirst({ where: { studentId, courseId, status: 'ACTIVE', course: { teacherId }, student: { parentId: { not: null } } }, select: { id: true } });
    if (!enrollment) throw httpError(404, 'Conversation unavailable');
    const result = await prisma.parentTeacherMessage.updateMany({ where: { teacherId, studentId, courseId, senderId: { not: request.user.id }, teacherReadAt: null }, data: { teacherReadAt: new Date() } });
    return { data: { updated: result.count } };
  });
  app.post<{ Params: { studentId: string; courseId: string } }>('/threads/:studentId/:courseId/attachment', { config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (request, reply) => {
    const teacherId = await teacher(request.user);
    const { studentId, courseId } = z.object({ studentId: id, courseId: id }).parse(request.params);
    const enrollment = await prisma.enrollment.findFirst({ where: { studentId, courseId, status: 'ACTIVE', course: { teacherId }, student: { parentId: { not: null } } }, select: { student: { select: { parentId: true, parent: { select: { userId: true } } } } } });
    if (!enrollment?.student.parentId || !enrollment.student.parent) throw httpError(404, 'Conversation unavailable');
    if (!config.CLOUDINARY_CLOUD_NAME || !config.CLOUDINARY_API_KEY || !config.CLOUDINARY_API_SECRET) throw httpError(503, 'Attachment storage unavailable');
    const file = await request.file({ limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
    if (!file || !['application/pdf', 'image/png', 'image/jpeg'].includes(file.mimetype)) throw httpError(400, 'Choose a PDF, PNG, or JPEG');
    const bytes = await file.toBuffer();
    const valid = file.mimetype === 'application/pdf' ? bytes.subarray(0, 5).toString() === '%PDF-' : file.mimetype === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : bytes.subarray(0, 3).equals(Buffer.from([255,216,255]));
    if (!valid) throw httpError(400, 'Invalid file content');
    const uploaded = await uploadToCloudinary(bytes, 'midad-parent-messages');
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.parentTeacherMessage.create({ data: { parentId: enrollment.student.parentId!, studentId, courseId, teacherId, senderId: request.user.id, body: 'مرفق تعليمي', attachmentUrl: uploaded.secure_url, attachmentName: file.filename.slice(0, 160), teacherReadAt: new Date() } });
      await audit(tx, request.user.id, 'TEACHER_PARENT_ATTACHMENT', row.id, { studentId, courseId });
      await tx.academyNotice.create({ data: { userId: enrollment.student.parent!.userId, title: 'مرفق من المعلم', body: file.filename.slice(0, 160), href: '/parent/communication' } });
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  app.get('/notifications', async (request) => {
    await teacher(request.user);
    return { data: await prisma.academyNotice.findMany({ where: { userId: request.user.id }, orderBy: { createdAt: 'desc' }, take: 100 }) };
  });
  app.patch<{ Params: { noticeId: string } }>('/notifications/:noticeId/read', async (request) => {
    await teacher(request.user);
    const noticeId = id.parse(request.params.noticeId);
    const updated = await prisma.academyNotice.updateMany({ where: { id: noticeId, userId: request.user.id, readAt: null }, data: { readAt: new Date() } });
    if (!updated.count && !(await prisma.academyNotice.findFirst({ where: { id: noticeId, userId: request.user.id } }))) throw httpError(404, 'Notification unavailable');
    return { data: { ok: true } };
  });
  app.patch('/notifications/read-all', async (request) => {
    await teacher(request.user);
    const result = await prisma.academyNotice.updateMany({ where: { userId: request.user.id, readAt: null }, data: { readAt: new Date() } });
    return { data: { updated: result.count } };
  });
  app.get('/security', async (request) => {
    await teacher(request.user);
    const [user, mfa, codes] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: request.user.id }, select: { name: true, email: true, avatarUrl: true, tokenVersion: true } }),
      prisma.staffMfa.findUnique({ where: { userId: request.user.id }, select: { enabledAt: true } }),
      prisma.staffRecoveryCode.count({ where: { userId: request.user.id, usedAt: null } }),
    ]);
    return { data: { ...user, mfaEnabled: !!mfa?.enabledAt, remainingRecoveryCodes: codes } };
  });
  app.post('/security/end-other-sessions', { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request, reply) => {
    await teacher(request.user);
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({ where: { id: request.user.id }, data: { tokenVersion: { increment: 1 } }, select: { tokenVersion: true } });
      await audit(tx, request.user.id, 'TEACHER_SESSIONS_REVOKED', request.user.id);
      const sessionId = await createSessionId(request, request.user.id, updated.tokenVersion, tx);
      return { ...updated, sessionId };
    });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: request.user.id }, select: { email: true, name: true, role: true } });
    const token = app.jwt.sign({ id: request.user.id, email: user.email, role: user.role, name: user.name, version: result.tokenVersion, sessionId: result.sessionId, mfa: true });
    if (request.headers['x-midad-client'] === 'browser') setSessionCookie(reply, token, true);
    return { data: { revoked: true, version: result.tokenVersion, ...(request.headers['x-midad-client'] === 'browser' ? {} : { token }) } };
  });
}
