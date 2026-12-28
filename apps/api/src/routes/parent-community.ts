import {savePreferences} from '../lib/communication';
import { entitled } from '../lib/entitlement';
import { createSessionId } from '../lib/tracked-session';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { audit, childFor, parentFor, notice, requireAdmin } from '../lib/academy-operations';
import { httpError } from '../lib/access';
import { setSessionCookie, validBrowserOrigin } from '../lib/session-cookie';
import { uploadToCloudinary } from './upload';
import { config } from '../config';
import { independentGameUsage } from '../lib/parent-game-time';

const id = z.string().cuid();
const pin = z.string().regex(/^\d{6}$/);
const message = z.string().trim().min(1).max(2000);
const delegationName = 'midad_parent_delegation';
const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
function readDelegation(request: FastifyRequest) {
  return request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${delegationName}=`))?.slice(delegationName.length + 1);
}
function clearDelegation(reply: { header: (name: string, value: string | string[]) => unknown }) {
  reply.header('Set-Cookie', `${delegationName}=; Path=/api/parent; HttpOnly; SameSite=Lax${secure}; Max-Age=0`);
}

export async function parentCommunityRoutes(app: FastifyInstance) {
  app.get('/teacher-threads', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    const enrollments = await prisma.enrollment.findMany({ where: { student: { parentId: parent.id }, ...entitled() }, select: { studentId: true, courseId: true, student: { select: { user: { select: { name: true, avatarUrl: true } } } }, course: { select: { title: true, teacherId: true, teacher: { select: { user: { select: { name: true, avatarUrl: true } } } } } } } });
    return { data: enrollments.map((item) => ({ studentId: item.studentId, studentName: item.student.user.name, courseId: item.courseId, courseTitle: item.course.title, teacherId: item.course.teacherId, teacherName: item.course.teacher.user.name, teacherAvatarUrl: item.course.teacher.user.avatarUrl })) };
  });
  app.get<{ Params: { childId: string; courseId: string } }>('/teacher-threads/:childId/:courseId', { preHandler: [app.authenticate] }, async (request) => {
    const child = await childFor(request.user, id.parse(request.params.childId));
    const courseId = id.parse(request.params.courseId);
    const enrolled = await prisma.enrollment.findFirst({ where: { studentId: child.id, courseId, ...entitled() } });
    if (!enrolled) throw httpError(404, 'المحادثة غير متاحة');
    return { data: await prisma.parentTeacherMessage.findMany({ where: { studentId: child.id, courseId }, select: { id: true, body: true, senderId: true, createdAt: true, attachmentUrl: true, attachmentName: true }, orderBy: { createdAt: 'asc' }, take: 200 }) };
  });
  app.post<{ Params: { childId: string; courseId: string } }>('/teacher-threads/:childId/:courseId/attachment', { preHandler: [app.authenticate], config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (request, reply) => {
    const child = await childFor(request.user, id.parse(request.params.childId));
    const courseId = id.parse(request.params.courseId);
    const enrollment = await prisma.enrollment.findFirst({ where: { studentId: child.id, courseId, ...entitled() }, select: { course: { select: { teacherId: true, teacher: { select: { userId: true } } } } } });
    if (!enrollment) throw httpError(404, 'المحادثة غير متاحة');
    if (!config.CLOUDINARY_CLOUD_NAME || !config.CLOUDINARY_API_KEY || !config.CLOUDINARY_API_SECRET) throw httpError(503, 'خدمة المرفقات غير متاحة');
    const file = await request.file({ limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
    if (!file || !['application/pdf', 'image/png', 'image/jpeg'].includes(file.mimetype)) throw httpError(400, 'اختر ملف PDF أو صورة PNG/JPEG');
    const bytes = await file.toBuffer();
    const valid = file.mimetype === 'application/pdf' ? bytes.subarray(0, 5).toString() === '%PDF-' : file.mimetype === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : bytes.subarray(0, 3).equals(Buffer.from([255,216,255]));
    if (!valid) throw httpError(400, 'محتوى الملف غير صالح');
    const uploaded = await uploadToCloudinary(bytes, 'midad-parent-messages');
    const parent = await parentFor(request.user);
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.parentTeacherMessage.create({ data: { parentId: parent.id, studentId: child.id, courseId, teacherId: enrollment.course.teacherId, senderId: request.user.id, body: 'مرفق تعليمي', attachmentUrl: uploaded.secure_url, attachmentName: file.filename.slice(0, 160) } });
      await audit(tx, request.user.id, 'PARENT_TEACHER_ATTACHMENT', row.id, { childId: child.id, courseId });
      await notice(tx, enrollment.course.teacher.userId, 'مرفق من ولي الأمر', file.filename.slice(0, 160), '/teacher');
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  app.post<{ Params: { childId: string; courseId: string } }>('/teacher-threads/:childId/:courseId', { preHandler: [app.authenticate], config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    const child = await childFor(request.user, id.parse(request.params.childId));
    const courseId = id.parse(request.params.courseId);
    const { body } = z.object({ body: message }).strict().parse(request.body);
    const enrollment = await prisma.enrollment.findFirst({ where: { studentId: child.id, courseId, ...entitled() }, select: { course: { select: { teacherId: true, teacher: { select: { userId: true } } } } } });
    if (!enrollment) throw httpError(404, 'المحادثة غير متاحة');
    const parent = await parentFor(request.user);
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.parentTeacherMessage.create({ data: { parentId: parent.id, studentId: child.id, courseId, teacherId: enrollment.course.teacherId, senderId: request.user.id, body } });
      await audit(tx, request.user.id, 'PARENT_TEACHER_MESSAGE', row.id, { childId: child.id, courseId });
      await notice(tx, enrollment.course.teacher.userId, 'رسالة من ولي الأمر', body.slice(0, 160), '/teacher');
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  // Staff read access makes every exchange visible to academy administration.
  app.get('/teacher-threads/supervision', { preHandler: [app.authenticate] }, async (request) => {
    requireAdmin(request.user);
    return { data: await prisma.parentTeacherMessage.findMany({ select: { id: true, parentId: true, studentId: true, courseId: true, teacherId: true, senderId: true, body: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 200 }) };
  });
  app.post<{ Params: { childId: string; courseId: string } }>('/teacher-threads/:childId/:courseId/reply', { preHandler: [app.authenticate], config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    if (request.user.role !== 'TEACHER') throw httpError(403, 'للمعلم فقط');
    const { childId, courseId } = z.object({ childId: id, courseId: id }).parse(request.params);
    const { body } = z.object({ body: message }).strict().parse(request.body);
    const teacher = await prisma.teacherProfile.findUnique({ where: { userId: request.user.id } });
    const enrollment = await prisma.enrollment.findFirst({ where: { studentId: childId, courseId, status: 'ACTIVE', course: { teacherId: teacher?.id ?? '' }, student: { parentId: { not: null } } }, select: { student: { select: { parentId: true, parent: { select: { userId: true } } } } } });
    if (!teacher || !enrollment?.student.parentId || !enrollment.student.parent) throw httpError(404, 'المحادثة غير متاحة');
    const parentId = enrollment.student.parentId;
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.parentTeacherMessage.create({ data: { parentId, studentId: childId, courseId, teacherId: teacher.id, senderId: request.user.id, body, teacherReadAt: new Date() } });
      await audit(tx, request.user.id, 'TEACHER_PARENT_MESSAGE', row.id, { childId, courseId });
      await notice(tx, enrollment.student.parent!.userId, 'رسالة من المعلم', body.slice(0, 160), '/parent/communication');
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  app.get('/live-observation', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    const sessions = await prisma.classSession.findMany({ where: { status: 'LIVE', course: { enrollments: { some: { ...entitled(), student: { parentId: parent.id } } } }, individualStudent: { parentId: parent.id } }, select: { id: true, courseId: true, title: true, scheduledAt: true, startedAt: true, durationMinutes: true, teacher: { select: { user: { select: { name: true, avatarUrl: true } } } }, course: { select: { title: true } } }, orderBy: { scheduledAt: 'desc' } });
    return { data: sessions.map((session) => ({ ...session, elapsedMinutes: session.startedAt ? Math.max(0, Math.floor((Date.now() - session.startedAt.getTime()) / 60_000)) : null })) };
  });
  app.get<{ Params: { childId: string } }>('/children/:childId/controls', { preHandler: [app.authenticate] }, async (request) => {
    const child = await childFor(request.user, id.parse(request.params.childId));
    const [control, consent] = await Promise.all([prisma.parentChildControl.findUnique({ where: { studentId: child.id } }), prisma.studentLeaderboardConsent.findUnique({ where: { studentId: child.id } })]);
    const usage = await independentGameUsage(child.id);
    return { data: { dailyGameMinutes: control?.dailyGameMinutes ?? null, usedMinutes: usage.usedMinutes, leaderboardConsent: !!consent?.consentedAt && consent.parentUserId === request.user.id } };
  });
  app.put<{ Params: { childId: string } }>('/children/:childId/controls', { preHandler: [app.authenticate], config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request) => {
    const child = await childFor(request.user, id.parse(request.params.childId));
    const body = z.object({ dailyGameMinutes: z.number().int().min(1).max(1440).nullable(), leaderboardConsent: z.boolean(), pin }).strict().parse(request.body);
    const parent = await parentFor(request.user);
    const security = await prisma.parentSecurity.findUnique({ where: { parentId: parent.id } });
    if (!security || !(await bcrypt.compare(body.pin, security.pinHash))) throw httpError(403, 'رمز الحماية غير صحيح');
    return { data: await prisma.$transaction(async (tx) => {
      const control = await tx.parentChildControl.upsert({ where: { studentId: child.id }, create: { studentId: child.id, dailyGameMinutes: body.dailyGameMinutes }, update: { dailyGameMinutes: body.dailyGameMinutes } });
      await tx.studentLeaderboardConsent.upsert({ where: { studentId: child.id }, create: { studentId: child.id, parentUserId: request.user.id, consentedAt: body.leaderboardConsent ? new Date() : null }, update: { parentUserId: request.user.id, consentedAt: body.leaderboardConsent ? new Date() : null } });
      await audit(tx, request.user.id, 'PARENTAL_CONTROLS_UPDATED', child.id, { dailyGameMinutes: body.dailyGameMinutes, leaderboardConsent: body.leaderboardConsent });
      return control;
    }) };
  });
  app.get('/pin-status', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    return { data: { configured: !!(await prisma.parentSecurity.findUnique({ where: { parentId: parent.id }, select: { parentId: true } })) } };
  });
  app.put('/pin', { preHandler: [app.authenticate], config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request) => {
    const parent = await parentFor(request.user);
    const body = z.object({ pin, password: z.string().min(1) }).strict().parse(request.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: request.user.id }, select: { passwordHash: true } });
    if (!(await bcrypt.compare(body.password, user.passwordHash))) throw httpError(403, 'كلمة المرور غير صحيحة');
    const pinHash = await bcrypt.hash(body.pin, 12);
    await prisma.$transaction(async (tx) => {
      await tx.parentSecurity.upsert({ where: { parentId: parent.id }, create: { parentId: parent.id, pinHash }, update: { pinHash } });
      await audit(tx, request.user.id, 'PARENT_PIN_CHANGED', parent.id);
    });
    return { data: { configured: true } };
  });
  app.post<{ Params: { childId: string } }>('/switch/:childId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!validBrowserOrigin(request)) throw httpError(403, 'Invalid origin');
    const child = await childFor(request.user, id.parse(request.params.childId));
    const parent = await parentFor(request.user);
    if (!(await prisma.parentSecurity.findUnique({ where: { parentId: parent.id } }))) throw httpError(409, 'اضبط رمز الحماية الأبوي أولًا');
    const parentUser = await prisma.user.findUniqueOrThrow({ where: { id: request.user.id }, select: { tokenVersion: true } });
    const childUser = await prisma.user.findUniqueOrThrow({ where: { id: child.userId }, select: { email: true, name: true, role: true, tokenVersion: true } });
    const ticket = app.jwt.sign({ id: request.user.id, role: 'PARENT', purpose: 'parent-return', parentId: parent.id, parentUserId: request.user.id, parentVersion: parentUser.tokenVersion, childId: child.id }, { expiresIn: '12h' });
    reply.header('Set-Cookie', `${delegationName}=${ticket}; Path=/api/parent; HttpOnly; SameSite=Lax${secure}; Max-Age=43200`);
    // Set-Cookie must contain both the child session and delegation ticket.
    const childToken = app.jwt.sign({ id: child.userId, email: childUser.email, name: childUser.name, role: childUser.role, version: childUser.tokenVersion, sessionId: await createSessionId(request, child.userId, childUser.tokenVersion) });
    setSessionCookie(reply, childToken, false);
    reply.header('Set-Cookie', [`${delegationName}=${ticket}; Path=/api/parent; HttpOnly; SameSite=Lax${secure}; Max-Age=43200`, String(reply.getHeader('Set-Cookie'))].slice(0, 2));
    await prisma.auditEvent.create({ data: { actorId: request.user.id, action: 'PARENT_SWITCH_TO_CHILD', targetId: child.id, details: {} } });
    return { data: { childId: child.id } };
  });
  app.get('/delegation-status', async (request) => {
    const ticket = readDelegation(request);
    if (!ticket) return { data: { active: false } };
    try {
      const payload = app.jwt.verify<{ purpose?: string; parentId?: string; childId?: string }>(ticket);
      return { data: { active: payload.purpose === 'parent-return' && !!payload.parentId && !!payload.childId } };
    } catch { return { data: { active: false } }; }
  });
  app.post('/return', { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request, reply) => {
    if (!validBrowserOrigin(request)) throw httpError(403, 'Invalid origin');
    const body = z.object({ pin: pin.optional(), password: z.string().min(1).optional() }).refine((row) => !!row.pin || !!row.password).parse(request.body);
    const ticket = readDelegation(request);
    if (!ticket) throw httpError(401, 'لا توجد جلسة تبديل نشطة');
    let payload: { purpose?: string; parentId?: string; parentUserId?: string; parentVersion?: number; childId?: string };
    try { payload = app.jwt.verify(ticket); } catch { throw httpError(401, 'انتهت صلاحية جلسة التبديل'); }
    if (payload.purpose !== 'parent-return' || !payload.parentId || !payload.parentUserId || !payload.childId) throw httpError(401, 'جلسة غير صالحة');
    const parent = await prisma.parentProfile.findFirst({ where: { id: payload.parentId, userId: payload.parentUserId, children: { some: { id: payload.childId } } }, include: { user: true, security: true } });
    if (!parent || parent.user.tokenVersion !== payload.parentVersion || !parent.security) throw httpError(401, 'جلسة غير صالحة');
    const allowed = body.pin ? await bcrypt.compare(body.pin, parent.security.pinHash) : !!body.password && await bcrypt.compare(body.password, parent.user.passwordHash);
    if (!allowed) throw httpError(403, 'رمز الحماية أو كلمة المرور غير صحيحة');
    const parentToken = app.jwt.sign({ id: parent.userId, email: parent.user.email, name: parent.user.name, role: parent.user.role, version: parent.user.tokenVersion, sessionId: await createSessionId(request, parent.userId, parent.user.tokenVersion) });
    setSessionCookie(reply, parentToken, false);
    reply.header('Set-Cookie', [String(reply.getHeader('Set-Cookie')), `${delegationName}=; Path=/api/parent; HttpOnly; SameSite=Lax${secure}; Max-Age=0`]);
    await prisma.auditEvent.create({ data: { actorId: parent.userId, action: 'CHILD_RETURN_TO_PARENT', targetId: payload.childId, details: {} } });
    return { data: { ok: true } };
  });
  app.get('/notifications', { preHandler: [app.authenticate] }, async (request) => {
    await parentFor(request.user);
    return { data: await prisma.academyNotice.findMany({ where: { userId: request.user.id }, orderBy: { createdAt: 'desc' }, take: 200 }) };
  });
  app.patch('/notifications/read-all', { preHandler: [app.authenticate] }, async (request) => {
    await parentFor(request.user);
    const result = await prisma.academyNotice.updateMany({ where: { userId: request.user.id, readAt: null }, data: { readAt: new Date() } });
    return { data: { updated: result.count } };
  });
  app.get('/support', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    return { data: await prisma.parentSupportTicket.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: 'desc' }, take: 100 }) };
  });
  app.post('/support', { preHandler: [app.authenticate], config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (request, reply) => {
    const parent = await parentFor(request.user);
    const body = z.object({ subject: z.string().trim().min(3).max(160), body: z.string().trim().min(10).max(4000) }).strict().parse(request.body);
    const result = await prisma.$transaction(async (tx) => {
      const row = await tx.parentSupportTicket.create({ data: { parentId: parent.id, senderId: request.user.id, ...body } });
      await audit(tx, request.user.id, 'PARENT_SUPPORT_CREATED', row.id);
      return row;
    });
    return reply.code(201).send({ data: result });
  });
  app.get('/support/supervision', { preHandler: [app.authenticate] }, async (request) => {
    requireAdmin(request.user);
    return { data: await prisma.parentSupportTicket.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }) };
  });
  app.patch<{ Params: { id: string } }>('/support/:id', { preHandler: [app.authenticate] }, async (request) => {
    requireAdmin(request.user);
    const { id: ticketId } = z.object({ id }).parse(request.params);
    const { response } = z.object({ response: z.string().trim().min(3).max(4000) }).strict().parse(request.body);
    return { data: await prisma.$transaction(async (tx) => {
      const row = await tx.parentSupportTicket.update({ where: { id: ticketId }, data: { status: 'RESOLVED', response } });
      await audit(tx, request.user.id, 'PARENT_SUPPORT_RESOLVED', row.id);
      await notice(tx, (await tx.parentProfile.findUniqueOrThrow({ where: { id: row.parentId } })).userId, 'رد دعم الأكاديمية', response.slice(0, 160), '/parent/support');
      return row;
    }) };
  });
  app.get('/settings', { preHandler: [app.authenticate] }, async (request) => {
    await parentFor(request.user);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: request.user.id }, select: { name: true, email: true, whatsappPhone: true, whatsappOptIn: true } });
    return { data: user };
  });
  app.patch('/settings', { preHandler: [app.authenticate] }, async (request) => {
    await parentFor(request.user);
    const body = z.object({ name: z.string().trim().min(2).max(100), whatsappPhone: z.string().regex(/^\+[1-9]\d{7,14}$/).nullable(), whatsappOptIn: z.boolean() }).strict().parse(request.body);
    if (body.whatsappOptIn && !body.whatsappPhone) throw httpError(400, 'أضف رقم واتساب صالحًا');
    return {data:await prisma.$transaction(tx=>savePreferences(tx,request.user.id,body))};
  });
  app.post('/settings/password', { preHandler: [app.authenticate], config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request, reply) => {
    await parentFor(request.user);
    const body = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10).max(128) }).strict().parse(request.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: request.user.id } });
    if (!(await bcrypt.compare(body.currentPassword, user.passwordHash))) throw httpError(403, 'كلمة المرور الحالية غير صحيحة');
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(body.newPassword, 12), tokenVersion: { increment: 1 } } });
    clearDelegation(reply);
    reply.header('Set-Cookie', [...[reply.getHeader('Set-Cookie')].flat().map(String), `${process.env.NODE_ENV === 'production' ? '__Host-midad_session' : 'midad_session'}=; Path=/; HttpOnly; SameSite=Lax${secure}; Max-Age=0`]);
    return { data: { changed: true } };
  });
  app.post('/settings/logout-all', { preHandler: [app.authenticate] }, async (request, reply) => {
    await parentFor(request.user);
    await prisma.user.update({ where: { id: request.user.id }, data: { tokenVersion: { increment: 1 } } });
    clearDelegation(reply);
    reply.header('Set-Cookie', [...[reply.getHeader('Set-Cookie')].flat().map(String), `${process.env.NODE_ENV === 'production' ? '__Host-midad_session' : 'midad_session'}=; Path=/; HttpOnly; SameSite=Lax${secure}; Max-Age=0`]);
    return { data: { signedOut: true } };
  });
}
