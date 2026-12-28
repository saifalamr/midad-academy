import {emit} from '../lib/communication';
import { accessState, entitled, expired } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit, childFor, parentFor, requireAdmin, notice } from '../lib/academy-operations';
import { lockCourse } from '../lib/enrollment';

const key = z.string().uuid();
const when = z.string().datetime({ offset: true });
const overlap = (a: Date, minutesA: number, b: Date, minutesB: number) => a < new Date(b.getTime() + minutesB * 60_000) && b < new Date(a.getTime() + minutesA * 60_000);
async function scheduleLocks(tx: Prisma.TransactionClient, teacherId: string, studentId: string) {
  for (const value of [`student:${studentId}`, `teacher:${teacherId}`].sort())
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${value}, 0))::text`;
}
async function assertFree(tx: Prisma.TransactionClient, teacherId: string, studentId: string, start: Date, minutes: number, exceptId = '') {
  const end = new Date(start.getTime() + minutes * 60_000);
  const found = await tx.$queryRaw<{ id: string }[]>`
    SELECT s.id FROM "ClassSession" s WHERE s.id <> ${exceptId}
      AND s.status IN ('SCHEDULED','LIVE') AND s."scheduledAt" < ${end}
      AND s."scheduledAt" + s."durationMinutes" * INTERVAL '1 minute' > ${start}
      AND (s."teacherId" = ${teacherId} OR s."individualStudentId" = ${studentId}
        OR (s."individualStudentId" IS NULL AND s."courseId" IN
          (SELECT e."courseId" FROM "Enrollment" e JOIN "Course" c ON c.id=e."courseId"
           WHERE e."studentId" = ${studentId} AND e.status = 'ACTIVE'
           AND e."enrolledAt" <= s."scheduledAt"
           AND (c."subscriptionEndsAt" IS NULL OR c."subscriptionEndsAt" > s."scheduledAt"))))
    LIMIT 1`;
  if (found.length) throw httpError(409, 'يوجد تعارض مع حصة أخرى');
}
async function assertTeacherAvailable(tx: Prisma.TransactionClient, teacherId: string, start: Date, minutes: number) {
  const end = new Date(start.getTime() + minutes * 60_000);
  const conflict = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "ClassSession" WHERE "teacherId" = ${teacherId} AND status IN ('SCHEDULED','LIVE') AND "scheduledAt" < ${end} AND "scheduledAt" + "durationMinutes" * INTERVAL '1 minute' > ${start} LIMIT 1`;
  if (conflict.length) throw httpError(409, 'يتعارض الموعد مع حصة معتمدة للمعلم');
}
async function availableSlot(tx: Prisma.TransactionClient, slotId: string, courseId: string) {
  await tx.$queryRaw`SELECT id FROM "TeacherLessonSlot" WHERE id = ${slotId} FOR UPDATE`;
  const slot = await tx.teacherLessonSlot.findUnique({ where: { id: slotId }, include: { booking: { select: { id: true } } } });
  if (!slot || slot.courseId !== courseId || !slot.approvedAt || slot.canceledAt || slot.booking || slot.startsAt <= new Date())
    throw httpError(409, 'الموعد لم يعد متاحًا');
  return slot;
}
async function linkedEnrollment(parentId: string, studentId: string, courseId: string) {
  const row = await prisma.enrollment.findFirst({ where: { studentId, courseId, ...entitled(), student: { parentId } }, include: { course: true } });
  if (!row) throw httpError(404, 'الدورة غير متاحة لهذا الطفل');
  return row;
}
export async function parentSchedulingRoutes(app: FastifyInstance) {
  app.get('/family-calendar', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    const query = z.object({ childId: z.string().optional(), courseId: z.string().optional(), from: when.optional(), to: when.optional(), status: z.enum(['SCHEDULED','LIVE','COMPLETED','CANCELLED']).optional() }).parse(request.query);
    if (query.childId) await childFor(request.user, query.childId);
    const enrollments = await prisma.enrollment.findMany({ where: { student: { parentId: parent.id }, ...(query.childId ? { studentId: query.childId } : {}), ...(query.courseId ? { courseId: query.courseId } : {}) }, select: { status:true,studentId: true, enrolledAt: true, courseId: true, student: { select: { user: { select: { name: true, avatarUrl: true } } } }, course: { select: { subscriptionEndsAt:true,title: true, format: true, timeZone: true } } } });
    const courses = [...new Set(enrollments.map((item) => item.courseId))];
    const sessions = await prisma.classSession.findMany({ where: { courseId: { in: courses }, ...(query.status ? { status: query.status } : {}), ...(query.from || query.to ? { scheduledAt: { ...(query.from ? { gte: new Date(query.from) } : {}), ...(query.to ? { lte: new Date(query.to) } : {}) } } : {}) }, select: { id: true, courseId: true, title: true, scheduledAt: true, durationMinutes: true, status: true, individualStudentId: true, makeupForId: true, teacher: { select: { user: { select: { name: true } } } }, homework: { select: { title: true, dueAt: true, publishedAt: true } }, attendance: { select: { studentId: true } } }, orderBy: { scheduledAt: 'asc' }, take: 500 });
    const events = enrollments.flatMap((enrollment) => sessions
      .filter((session) => session.courseId === enrollment.courseId && (!session.individualStudentId || session.individualStudentId === enrollment.studentId) && (session.scheduledAt >= enrollment.enrolledAt || session.attendance.some((item) => item.studentId === enrollment.studentId)))
      .flatMap((session) => {
        const common = { accessStatus:accessState(enrollment,session.scheduledAt>new Date()?session.scheduledAt:new Date()), sessionId: session.id, studentId: enrollment.studentId, studentName: enrollment.student.user.name, studentAvatarUrl: enrollment.student.user.avatarUrl, courseId: enrollment.courseId, courseTitle: enrollment.course.title, format: enrollment.course.format, timeZone: enrollment.course.timeZone, teacherName: session.teacher.user.name, durationMinutes: session.durationMinutes, status: session.status, makeupForId: session.makeupForId };
        return [
          { ...common, id: `${enrollment.studentId}:${session.id}`, kind: 'LESSON', title: session.title, scheduledAt: session.scheduledAt },
          ...(session.homework?.publishedAt && session.homework.dueAt ? [{ ...common, id: `${enrollment.studentId}:homework:${session.id}`, kind: 'HOMEWORK', title: session.homework.title, scheduledAt: session.homework.dueAt }] : []),
        ];
      }));
    events.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
    return { data: { children: [...new Map(enrollments.map((item) => [item.studentId, { id: item.studentId, name: item.student.user.name }])).values()], courses: [...new Map(enrollments.map((item) => [item.courseId, { id: item.courseId, title: item.course.title }])).values()], events } };
  });
  app.get('/lesson-slots', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    const { childId, courseId } = z.object({ childId: z.string(), courseId: z.string() }).parse(request.query);
    const grant=await linkedEnrollment(parent.id, childId, courseId);
    const slots = await prisma.teacherLessonSlot.findMany({ where: { courseId, approvedAt: { not: null }, canceledAt: null, startsAt: { gt: new Date(), lt: grant.course.subscriptionEndsAt??undefined }, booking: null }, select: { id: true, startsAt: true, durationMinutes: true, teacher: { select: { user: { select: { name: true, avatarUrl: true } } } } }, orderBy: { startsAt: 'asc' }, take: 80 });
    return { data: slots.map(({ teacher, ...slot }) => ({ ...slot, teacherName: teacher.user.name, teacherAvatarUrl: teacher.user.avatarUrl })) };
  });
  app.post('/lesson-slots', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!['ADMIN','TEACHER'].includes(request.user.role)) throw httpError(403, 'للمعلم والإدارة فقط');
    const body = z.object({ courseId: z.string(), startsAt: when, durationMinutes: z.number().int().min(15).max(240) }).parse(request.body);
    const course = await prisma.course.findUnique({ where: { id: body.courseId }, select: { id: true, format: true, teacherId: true, teacher: { select: { userId: true } } } });
    if (!course || course.format !== 'INDIVIDUAL' && request.user.role !== 'ADMIN') throw httpError(404, 'الدورة غير متاحة');
    if (request.user.role === 'TEACHER' && course.teacher.userId !== request.user.id) throw httpError(403, 'الدورة لا تتبع المعلم');
    if (new Date(body.startsAt) <= new Date()) throw httpError(400, 'اختر موعدًا قادمًا');
    const slot = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`teacher:${course.teacherId}`}, 0))::text`;
      const existing = await tx.teacherLessonSlot.findMany({ where: { teacherId: course.teacherId, canceledAt: null, startsAt: { lt: new Date(new Date(body.startsAt).getTime() + body.durationMinutes * 60_000) } } });
      if (existing.some((item) => overlap(item.startsAt, item.durationMinutes, new Date(body.startsAt), body.durationMinutes))) throw httpError(409, 'الموعد يتعارض مع وقت متاح آخر');
      await assertTeacherAvailable(tx, course.teacherId, new Date(body.startsAt), body.durationMinutes);
      const created = await tx.teacherLessonSlot.create({ data: { courseId: course.id, teacherId: course.teacherId, startsAt: new Date(body.startsAt), durationMinutes: body.durationMinutes, proposedById: request.user.id, ...(request.user.role === 'ADMIN' ? { approvedAt: new Date(), approvedById: request.user.id } : {}) } });
      await audit(tx, request.user.id, 'LESSON_SLOT_CREATED', created.id);
      return created;
    });
    return reply.status(201).send({ data: slot });
  });
  app.patch<{ Params: { id: string } }>('/lesson-slots/:id/approve', { preHandler: [app.authenticate] }, async (request) => {
    requireAdmin(request.user);
    return { data: await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "TeacherLessonSlot" WHERE id = ${request.params.id} FOR UPDATE`;
      const slot = await tx.teacherLessonSlot.findUnique({ where: { id: request.params.id } });
      if (!slot || slot.canceledAt || slot.startsAt <= new Date()) throw httpError(404, 'الموعد غير متاح');
      if (slot.approvedAt) return slot;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`teacher:${slot.teacherId}`}, 0))::text`;
      const approved = await tx.teacherLessonSlot.findMany({ where: { teacherId: slot.teacherId, approvedAt: { not: null }, canceledAt: null, id: { not: slot.id } } });
      if (approved.some((item) => overlap(item.startsAt, item.durationMinutes, slot.startsAt, slot.durationMinutes))) throw httpError(409, 'الموعد يتعارض مع موعد معتمد');
      await assertTeacherAvailable(tx, slot.teacherId, slot.startsAt, slot.durationMinutes);
      const result = await tx.teacherLessonSlot.update({ where: { id: slot.id }, data: { approvedAt: new Date(), approvedById: request.user.id } });
      await audit(tx, request.user.id, 'LESSON_SLOT_APPROVED', slot.id);
      return result;
    }) };
  });
  app.post('/lesson-bookings', { preHandler: [app.authenticate] }, async (request, reply) => {
    const parent = await parentFor(request.user);
    const body = z.object({ childId: z.string(), courseId: z.string(), slotId: z.string(), requestKey: key }).parse(request.body);
    await childFor(request.user, body.childId);
    const enrollment = await linkedEnrollment(parent.id, body.childId, body.courseId);
    if (enrollment.course.format !== 'INDIVIDUAL') throw httpError(409, 'مواعيد المجموعات ثابتة من الأكاديمية');
    let result;
    try { result = await prisma.$transaction(async (tx) => {
      const prior = await tx.parentLessonBooking.findUnique({ where: { parentId_requestKey: { parentId: parent.id, requestKey: body.requestKey } } });
      if (prior) {
        if (prior.studentId !== body.childId || prior.slotId !== body.slotId) throw httpError(409, 'مفتاح الطلب مستخدم لحجز آخر');
        return prior;
      }
      const slot = await availableSlot(tx, body.slotId, body.courseId);
      const course = await lockCourse(tx, body.courseId);
      await scheduleLocks(tx, slot.teacherId, body.childId);
      const currentEnrollment = await tx.enrollment.findUniqueOrThrow({ where: { courseId_studentId: { courseId: body.courseId, studentId: body.childId } }, include: { student: { select: { parentId: true } } } });
      if (currentEnrollment.student.parentId !== parent.id) throw httpError(404, 'الطفل لا يتبع حسابك');
      if (accessState({...currentEnrollment,course}) !== 'ACTIVE') throw httpError(409, 'الاشتراك غير نشط');
      if (expired(course,slot.startsAt)) throw httpError(409, 'الموعد بعد نهاية الاشتراك');
      if (course.includedLessons === null) throw httpError(409, 'لم تحدد الأكاديمية رصيد حصص هذه الباقة بعد');
      const booked = await tx.parentLessonBooking.count({ where: { studentId: body.childId, courseId: body.courseId, status: 'CONFIRMED' } });
      if (booked >= course.includedLessons) throw httpError(409, 'استُخدم رصيد حصص هذه الباقة');
      await assertFree(tx, slot.teacherId, body.childId, slot.startsAt, slot.durationMinutes);
      const session = await tx.classSession.create({ data: { courseId: body.courseId, teacherId: slot.teacherId, individualStudentId: body.childId, title: enrollment.course.title, scheduledAt: slot.startsAt, durationMinutes: slot.durationMinutes, status: 'SCHEDULED' } });
      const booking = await tx.parentLessonBooking.create({ data: { parentId: parent.id, studentId: body.childId, courseId: body.courseId, slotId: slot.id, sessionId: session.id, requestKey: body.requestKey } });
      await audit(tx, request.user.id, 'INDIVIDUAL_LESSON_BOOKED', booking.id, { sessionId: session.id });
      await notice(tx, request.user.id, 'تأكيد حجز الحصة', `تم حجز ${enrollment.course.title}`, `/sessions/${session.id}`);
      const teacher = await tx.teacherProfile.findUniqueOrThrow({ where: { id: slot.teacherId }, select: { userId: true } });
      await notice(tx, teacher.userId, 'حصة فردية جديدة', enrollment.course.title, `/sessions/${session.id}`);
      return booking;
    }); } catch (error) {
      const prior = await prisma.parentLessonBooking.findUnique({ where: { parentId_requestKey: { parentId: parent.id, requestKey: body.requestKey } } });
      if (prior) {
        if (prior.studentId === body.childId && prior.courseId === body.courseId && prior.slotId === body.slotId) return reply.status(201).send({ data: prior });
        throw httpError(409, 'مفتاح الطلب مستخدم لحجز آخر');
      }
      throw error;
    }
    return reply.status(201).send({ data: result });
  });
  app.get('/lesson-bookings', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    return { data: await prisma.parentLessonBooking.findMany({ where: { parentId: parent.id, student: { parentId: parent.id } }, include: { session: { select: { title: true, scheduledAt: true, durationMinutes: true, status: true } }, slot: { select: { startsAt: true } }, student: { select: { user: { select: { name: true } } } }, course: { select: { title: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }) };
  });
  app.post('/schedule-requests', { preHandler: [app.authenticate] }, async (request, reply) => {
    const parent = await parentFor(request.user);
    const body = z.object({ childId: z.string(), originalSessionId: z.string(), requestedSlotId: z.string().optional(), kind: z.enum(['RESCHEDULE','MAKEUP']), reason: z.string().trim().min(3).max(3000), requestKey: key }).parse(request.body);
    const child = await childFor(request.user, body.childId);
    const session = await prisma.classSession.findUnique({ where: { id: body.originalSessionId }, include: { course: { select: { format: true } } } });
    if (!session || session.individualStudentId && session.individualStudentId !== child.id) throw httpError(404, 'الحصة غير موجودة في حساب الطفل');
    const enrollment = await linkedEnrollment(parent.id, child.id, session.courseId);
    if (session.scheduledAt < enrollment.enrolledAt && !(await prisma.sessionAttendance.findFirst({ where: { sessionId: session.id, studentId: child.id }, select: { id: true } }))) throw httpError(404, 'الحصة لا تتبع سجل الطفل');
    if (body.kind === 'RESCHEDULE' && (session.course.format !== 'INDIVIDUAL' || session.status !== 'SCHEDULED' || session.scheduledAt <= new Date())) throw httpError(409, 'إعادة الجدولة للحصص الفردية القادمة فقط');
    if (body.kind === 'MAKEUP' && !['COMPLETED','CANCELLED'].includes(session.status)) throw httpError(409, 'التعويض لحصة منتهية أو ملغاة فقط');
    if (body.requestedSlotId) {
      const slot = await prisma.teacherLessonSlot.findUnique({ where: { id: body.requestedSlotId } });
      if (!slot || expired(enrollment.course,slot.startsAt) || slot.courseId !== session.courseId || !slot.approvedAt || slot.canceledAt) throw httpError(409, 'الموعد البديل غير متاح');
    }
    const result = await prisma.$transaction(async (tx) => {
      const prior = await tx.parentScheduleRequest.findUnique({ where: { parentId_requestKey: { parentId: parent.id, requestKey: body.requestKey } } });
      if (prior) {
        if (prior.studentId !== child.id || prior.originalSessionId !== session.id || prior.kind !== body.kind || prior.reason !== body.reason || prior.requestedSlotId !== (body.requestedSlotId ?? null)) throw httpError(409, 'مفتاح الطلب مستخدم');
        return prior;
      }
      const created = await tx.parentScheduleRequest.create({ data: { parentId: parent.id, studentId: child.id, courseId: session.courseId, originalSessionId: session.id, requestedSlotId: body.requestedSlotId, kind: body.kind, reason: body.reason, requestKey: body.requestKey } });
      await audit(tx, request.user.id, 'SCHEDULE_CHANGE_REQUESTED', created.id, { kind: body.kind, sessionId: session.id });
      return created;
    });
    return reply.status(201).send({ data: result });
  });
  app.get('/schedule-requests', { preHandler: [app.authenticate] }, async (request) => {
    if (request.user.role === 'ADMIN') return { data: await prisma.parentScheduleRequest.findMany({ include: { student: { select: { user: { select: { name: true } } } }, originalSession: { select: { title: true, scheduledAt: true } } }, orderBy: { createdAt: 'desc' }, take: 200 }) };
    const parent = await parentFor(request.user);
    return { data: await prisma.parentScheduleRequest.findMany({ where: { parentId: parent.id, student: { parentId: parent.id } }, include: { student: { select: { user: { select: { name: true } } } }, originalSession: { select: { title: true, scheduledAt: true } }, replacementSession: { select: { scheduledAt: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }) };
  });
  app.patch<{ Params: { id: string } }>('/schedule-requests/:id/decision', { preHandler: [app.authenticate] }, async (request) => {
    requireAdmin(request.user);
    const body = z.object({ action: z.enum(['APPROVE','DECLINE']), replacementSlotId: z.string().optional(), response: z.string().trim().min(3).max(3000) }).parse(request.body);
    return { data: await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ParentScheduleRequest" WHERE id = ${request.params.id} FOR UPDATE`;
      const current = await tx.parentScheduleRequest.findUnique({ where: { id: request.params.id }, include: { originalSession: true, student: { select: { parentId: true } } } });
      if (!current) throw httpError(404, 'الطلب غير موجود');
      if (current.status !== 'PENDING') {
        if (current.status !== (body.action === 'APPROVE' ? 'APPROVED' : 'DECLINED')) throw httpError(409, 'الطلب اتخذ قرارًا آخر');
        return current;
      }
      if (current.student.parentId !== current.parentId) throw httpError(409, 'تغير ربط الطالب');
      if (body.action === 'DECLINE') {
        const declined = await tx.parentScheduleRequest.update({ where: { id: current.id }, data: { status: 'DECLINED', response: body.response, decidedById: request.user.id, decidedAt: new Date() } });
        await audit(tx, request.user.id, 'SCHEDULE_CHANGE_DECLINED', declined.id);
        return declined;
      }
      const slot = await availableSlot(tx, body.replacementSlotId ?? current.requestedSlotId ?? '', current.courseId);
      await scheduleLocks(tx, slot.teacherId, current.studentId);
      const enrollment = await tx.enrollment.findUniqueOrThrow({ where: { courseId_studentId: { courseId: current.courseId, studentId: current.studentId } } });
      const term = await lockCourse(tx,current.courseId);
      if (accessState({...enrollment,course:term}) !== 'ACTIVE' || expired(term,slot.startsAt)) throw httpError(409, 'الاشتراك غير نشط');
      if (current.kind === 'RESCHEDULE' && (current.originalSession.status !== 'SCHEDULED' || current.originalSession.scheduledAt <= new Date())) throw httpError(409, 'الحصة الأصلية لم تعد قابلة للتغيير');
      if (current.kind === 'MAKEUP' && !['COMPLETED','CANCELLED'].includes(current.originalSession.status)) throw httpError(409, 'الحصة الأصلية لم تنته بعد');
      await assertFree(tx, slot.teacherId, current.studentId, slot.startsAt, slot.durationMinutes, current.kind === 'RESCHEDULE' ? current.originalSessionId : '');
      const replacement = await tx.classSession.create({ data: { courseId: current.courseId, teacherId: slot.teacherId, individualStudentId: current.studentId, title: current.originalSession.title, scheduledAt: slot.startsAt, durationMinutes: slot.durationMinutes, status: 'SCHEDULED', makeupForId: current.kind === 'MAKEUP' ? current.originalSessionId : null, changeReason: body.response } });
      await tx.parentLessonBooking.create({ data: { parentId: current.parentId, studentId: current.studentId, courseId: current.courseId, slotId: slot.id, sessionId: replacement.id, requestKey: `schedule:${current.id}` } });
      if (current.kind === 'RESCHEDULE') {
        await tx.classSession.update({ where: { id: current.originalSessionId }, data: { status: 'CANCELLED', changeReason: body.response } });
        await tx.parentLessonBooking.updateMany({ where: { sessionId: current.originalSessionId, studentId: current.studentId }, data: { status: 'REPLACED' } });
      }
      const approved = await tx.parentScheduleRequest.update({ where: { id: current.id }, data: { status: 'APPROVED', response: body.response, replacementSessionId: replacement.id, requestedSlotId: slot.id, decidedById: request.user.id, decidedAt: new Date() } });
      await emit(tx,'CHANGE',replacement.id,{studentId:current.studentId,existingNotice:true,date:replacement.scheduledAt.toISOString()});
      await audit(tx, request.user.id, 'SCHEDULE_CHANGE_APPROVED', approved.id, { replacementSessionId: replacement.id });
      const parent = await tx.parentProfile.findUniqueOrThrow({ where: { id: current.parentId }, select: { userId: true } });
      await notice(tx, parent.userId, 'اعتماد تغيير الحصة', body.response, `/sessions/${replacement.id}`);
      const teacher = await tx.teacherProfile.findUniqueOrThrow({ where: { id: slot.teacherId }, select: { userId: true } });
      await notice(tx, teacher.userId, 'حصة بديلة معتمدة', body.response, `/sessions/${replacement.id}`);
      return approved;
    }) };
  });
}
