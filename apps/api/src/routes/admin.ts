import {emit,forSession} from '../lib/communication';
import { expired } from '../lib/entitlement';
import { refundRoutes } from './financial-refunds';
import { minor } from '../lib/finance';
import { queueFamilyNotification } from '../lib/notifications';
import type { FastifyInstance } from 'fastify';
import { adminSessionRoutes } from './admin-sessions';
import { adminBatchARoutes } from './admin-batch-a';
import { adminBatchBRoutes } from './admin-batch-b';
import { adminBatchCRoutes } from './admin-batch-c';
import { adminBatchDRoutes } from './admin-batch-d';
import { adminBatchERoutes } from './admin-batch-e';
import { adminMaterialRoutes } from './session-materials';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { availableSeat, lockCourse } from '../lib/enrollment';
import { audit } from '../lib/academy-operations';

const person = { name: z.string().trim().min(2).max(100), password: z.string().min(10).max(128) };
const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'اختر شهر الدورة');
const courseSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().min(10).max(5000),
  teacherId: z.string().min(1),
  ageGroup: z
    .string()
    .trim()
    .regex(/^(\d{1,2})[–-](\d{1,2})$/, 'حدّد عمر البداية والنهاية بالأرقام')
    .refine((value) => {
      const [first, last] = value.split(/[–-]/).map(Number);
      return first >= 5 && last <= 15 && first <= last;
    }, 'اختر عمرين بين 5 و15 سنة، مع وضع الأصغر أولًا')
    .transform((value) => value.replace('-', '–')),
  month,
  timeZone: z
    .string()
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'اختر منطقة زمنية صحيحة')
    .default('Europe/Istanbul'),
  currency: z.string().trim().toUpperCase().length(3).optional(),
  price: z.number().min(0).max(100000),
  billingPeriod: z.string().trim().min(1).max(50).default('MONTHLY'),
  includedLessons: z.number().int().min(0).max(1000).nullable().optional(),
  subscriptionEndsAt: z.coerce.date().nullable().optional(),
  renewalOpenAt: z.coerce.date().nullable().optional(),
  renewalCourseId: z.string().nullable().optional(),
  maxStudents: z.number().int().min(1).max(100),
  format: z.enum(['UNSPECIFIED', 'GROUP', 'INDIVIDUAL']).default('UNSPECIFIED'),
  onlinePaymentEnabled: z.boolean().default(false),
  bankTransferEnabled: z.boolean().default(false),
  bankTransferInstructions: z.string().trim().max(3000).default(''),
  curriculumId: z.string().min(1).nullable().optional(),
  publicationStatus: z.enum(['DRAFT', 'PUBLISHED']).optional(),
  level: z.string().trim().min(2).max(100).optional(),
});
const sessionSchema = z.object({
  title: z.string().trim().min(2).max(200),
  scheduledAt: z.coerce.date(),
  durationMinutes: z.number().int().min(5).max(240),
});
const userSelect = {
  id: true,
  name: true,
  email: true,
  username: true,
  whatsappPhone: true,
  role: true,
} as const;
function inMonth(date: Date, value: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  return (
    `${parts.find((p) => p.type === 'year')?.value}-${parts.find((p) => p.type === 'month')?.value}` ===
    value
  );
}

export async function adminRoutes(app: FastifyInstance) {
  app.addHook('preHandler', async (request, reply) => {
    await app.authenticate(request, reply);
    if (reply.sent) return;
    if (request.user.role !== 'ADMIN')
      return reply.status(403).send({ error: 'هذه الصفحة لإدارة الأكاديمية فقط' });
  });
  await adminMaterialRoutes(app);
  await adminSessionRoutes(app);
  await adminBatchARoutes(app);
  await adminBatchBRoutes(app);
  await adminBatchCRoutes(app);
  await adminBatchDRoutes(app);
  await refundRoutes(app);
  await adminBatchERoutes(app);
  app.get('/overview', async () => {
    const [teachers, parents, students, courses] = await Promise.all([
      prisma.teacherProfile.findMany({
        select: { id: true, user: { select: userSelect } },
        orderBy: { user: { name: 'asc' } },
      }),
      prisma.parentProfile.findMany({
        select: { id: true, user: { select: userSelect }, _count: { select: { children: true } } },
        orderBy: { user: { name: 'asc' } },
      }),
      prisma.studentProfile.findMany({
        select: {
          id: true,
          age: true,
          user: { select: userSelect },
          parent: { select: { id: true, user: { select: userSelect } } },
        },
        orderBy: { user: { name: 'asc' } },
      }),
      prisma.course.findMany({
        include: {
          teacher: { select: { id: true, user: { select: userSelect } } },
          classSessions: { orderBy: { scheduledAt: 'asc' } },
          enrollments: {
            select: {
              id: true,
              status: true,
              studentId: true,
              student: { select: { user: { select: userSelect } } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { data: { teachers, parents, students, courses } };
  });
  app.post('/teachers', async (request, reply) => {
    const body = z
      .object({ ...person, email: z.string().trim().toLowerCase().email() })
      .parse(request.body);
    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          role: 'TEACHER',
          teacherProfile: { create: { bio: '', qualifications: [], hourlyRate: 0 } },
        },
        select: userSelect,
      });
      await emit(tx,'WELCOME',created.id,{userId:created.id});
      await audit(tx, request.user.id, 'ADMIN_TEACHER_CREATED', created.id);
      return created;
    });
    return reply.status(201).send({ data: user });
  });
  app.post('/students', async (request, reply) => {
    const body = z
      .object({
        ...person,
        parentId: z.string().min(1),
        age: z.number().int().min(5).max(15),
        username: z
          .string()
          .trim()
          .toLowerCase()
          .regex(
            /^[a-z0-9][a-z0-9._-]{2,31}$/,
            'اسم المستخدم: 3–32 حرفًا إنجليزيًا أو رقمًا، ويُسمح بالنقطة والشرطة'
          ),
      })
      .parse(request.body);
    if (
      await prisma.user.findFirst({
        where: {
          OR: [{ username: body.username }, { email: `${body.username}@students.midad.test` }],
        },
        select: { id: true },
      })
    )
      throw httpError(409, 'اسم المستخدم مستخدم بالفعل');
    const passwordHash = await bcrypt.hash(body.password, 12);
    const student = await prisma.$transaction(async (tx) => {
      if (!(await tx.parentProfile.findUnique({ where: { id: body.parentId } })))
        throw httpError(404, 'ولي الأمر غير موجود');
      const created = await tx.user.create({
        data: {
          name: body.name,
          username: body.username,
          email: `${body.username}@students.midad.test`,
          passwordHash,
          role: 'STUDENT',
          studentProfile: { create: { age: body.age, parentId: body.parentId } },
        },
        select: userSelect,
      });
      const child=await tx.studentProfile.findUniqueOrThrow({where:{userId:created.id}});
      await emit(tx,'WELCOME',created.id,{studentId:child.id});
      await audit(tx, request.user.id, 'ADMIN_STUDENT_CREATED', created.id);
      return created;
    });
    return reply.status(201).send({ data: student });
  });
  app.patch<{ Params: { id: string } }>('/students/:id/parent', async (request) => {
    const { parentId } = z.object({ parentId: z.string().min(1) }).parse(request.body);
    const result = await prisma.$transaction(async (tx) => {
      if (!(await tx.parentProfile.findUnique({ where: { id: parentId } })))
        throw httpError(404, 'ولي الأمر غير موجود');
      if (!(await tx.studentProfile.findUnique({ where: { id: request.params.id } })))
        throw httpError(404, 'الطالب غير موجود');
      const updated = await tx.studentProfile.update({
        where: { id: request.params.id },
        data: { parentId, parentLinkHash: null, parentLinkExpiresAt: null },
        select: { id: true, parentId: true },
      });
      await audit(tx, request.user.id, 'ADMIN_PARENT_CHILD_LINKED', updated.id);
      return updated;
    });
    return { data: result };
  });
  app.post('/courses', async (request, reply) => {
    const body = courseSchema.parse(request.body);
    minor(body.price,body.currency??'USD',body.onlinePaymentEnabled);
    if (body.bankTransferEnabled && !body.bankTransferInstructions) throw httpError(400, 'أضف تعليمات التحويل البنكي قبل تفعيله');
    if (!(await prisma.teacherProfile.findFirst({ where: { id: body.teacherId, user: { suspendedAt: null } } })))
      throw httpError(404, 'اختر معلمًا نشطًا');
    if (body.curriculumId && !(await prisma.curriculumProgram.findFirst({ where: { id: body.curriculumId, status: 'PUBLISHED' } }))) throw httpError(400, 'اختر منهجًا منشورًا');
    const course = await prisma.$transaction(async tx => {
      const saved = await tx.course.create({ data: { ...body, level: body.level ?? 'beginner' } });
      await audit(tx, request.user.id, 'ADMIN_COURSE_CREATED', saved.id);
      return saved;
    });
    return reply.status(201).send({ data: course });
  });
  app.patch<{ Params: { id: string } }>('/courses/:id', async (request) => {
    const body = courseSchema.partial().parse(request.body);
    const course = await prisma.$transaction(async (tx) => {
      const current = await lockCourse(tx, request.params.id);
      if(body.price!==undefined||body.currency||body.onlinePaymentEnabled) minor(body.price??current.price,body.currency??current.currency,body.onlinePaymentEnabled??current.onlinePaymentEnabled);
      if (body.renewalCourseId === current.id) throw httpError(400, 'دورة التجديد يجب أن تكون مختلفة');
      if (body.curriculumId && !(await tx.curriculumProgram.findFirst({ where: { id: body.curriculumId, status: 'PUBLISHED' } }))) throw httpError(400, 'اختر منهجًا منشورًا');
      if (body.renewalCourseId && !(await tx.course.findUnique({ where: { id: body.renewalCourseId } }))) throw httpError(404, 'دورة التجديد غير موجودة');
      if ((body.renewalOpenAt === undefined ? current.renewalOpenAt : body.renewalOpenAt) && (body.subscriptionEndsAt === undefined ? current.subscriptionEndsAt : body.subscriptionEndsAt) && (body.renewalOpenAt === undefined ? current.renewalOpenAt : body.renewalOpenAt)! > (body.subscriptionEndsAt === undefined ? current.subscriptionEndsAt : body.subscriptionEndsAt)!) throw httpError(400, 'بداية التجديد بعد نهاية الاشتراك');
      if ((body.bankTransferEnabled ?? current.bankTransferEnabled) && !(body.bankTransferInstructions ?? current.bankTransferInstructions)) throw httpError(400, 'أضف تعليمات التحويل البنكي قبل تفعيله');
      if (await tx.classSession.count({ where: { courseId: current.id, status: 'LIVE' } }))
        throw httpError(409, 'أنهِ الحصة المباشرة قبل تعديل الدورة');
      if (
        body.teacherId &&
        !(await tx.teacherProfile.findFirst({ where: { id: body.teacherId, user: { suspendedAt: null } } }))
      )
        throw httpError(404, 'المعلم غير موجود أو حسابه معلّق');
      if (
        body.maxStudents !== undefined &&
        body.maxStudents <
          (await tx.enrollment.count({ where: { courseId: current.id, status: 'ACTIVE' } }))
      )
        throw httpError(409, 'السعة أقل من عدد الطلاب المسجلين');
      if (
        body.month &&
        body.month !== current.month &&
        (await tx.classSession.count({ where: { courseId: current.id } }))
      )
        throw httpError(409, 'لا يمكن تغيير شهر دورة لها حصص. أنشئ دورة الشهر الجديد بدلًا منها.');
      if (
        ((body.month && body.month !== current.month) ||
          (body.timeZone && body.timeZone !== current.timeZone)) &&
        (await tx.classSession.count({ where: { courseId: current.id } }))
      )
        throw httpError(409, 'لا يمكن تغيير الشهر أو المنطقة الزمنية بعد إضافة المواعيد');
      if (body.teacherId && body.teacherId !== current.teacherId) {
        await tx.$queryRaw`SELECT id FROM "TeacherProfile" WHERE id = ${body.teacherId} FOR UPDATE`;
        const assigned = await tx.classSession.findMany({
          where: { courseId: current.id, status: 'SCHEDULED' },
        });
        const existing = await tx.classSession.findMany({
          where: {
            teacherId: body.teacherId,
            status: { in: ['SCHEDULED', 'LIVE'] },
            courseId: { not: current.id },
          },
        });
        if (
          assigned.some((a) =>
            existing.some(
              (b) =>
                a.scheduledAt.getTime() < b.scheduledAt.getTime() + b.durationMinutes * 60000 &&
                a.scheduledAt.getTime() + a.durationMinutes * 60000 > b.scheduledAt.getTime()
            )
          )
        )
          throw httpError(409, 'مواعيد الدورة تتعارض مع حصص المعلم الجديد');
      }
      if (
        body.maxStudents !== undefined &&
        body.maxStudents <
          (await tx.enrollment.count({ where: { courseId: current.id, status: 'ACTIVE' } })) +
            (await tx.seatReservation.count({ where: { courseId: current.id } }))
      )
        throw httpError(409, 'السعة أقل من المقاعد المسجلة والمحجوزة');
      const updated = await tx.course.update({ where: { id: current.id }, data: body });
      if (body.teacherId && body.teacherId !== current.teacherId)
        await audit(tx, request.user.id, 'ADMIN_COURSE_TEACHER_REASSIGNED', current.id, { previousTeacherId: current.teacherId, teacherId: body.teacherId });
      if (['price','currency', 'billingPeriod', 'includedLessons', 'subscriptionEndsAt', 'renewalOpenAt', 'renewalCourseId'].some(key => key in body))
        await audit(tx, request.user.id, 'ADMIN_SUBSCRIPTION_TERMS_UPDATED', current.id, { previous: { currency:current.currency,price: current.price, billingPeriod: current.billingPeriod, includedLessons: current.includedLessons, subscriptionEndsAt: current.subscriptionEndsAt, renewalOpenAt: current.renewalOpenAt, renewalCourseId: current.renewalCourseId }, next: body });
      if (body.teacherId)
        await tx.classSession.updateMany({
          where: { courseId: current.id, status: 'SCHEDULED' },
          data: { teacherId: body.teacherId },
        });
      return updated;
    });
    return { data: course };
  });
  app.post<{ Params: { id: string } }>('/courses/:id/enrollments', async (request, reply) => {
    const { studentId } = z.object({ studentId: z.string().min(1) }).parse(request.body);
    const enrollment = await prisma.$transaction(async (tx) => {
      const course = await lockCourse(tx, request.params.id);
      const student = await tx.studentProfile.findUnique({ where: { id: studentId } });
      if (!student?.parentId) throw httpError(400, 'اربط الطالب بولي أمر قبل تسجيله في الدورة');
      const existing = await tx.enrollment.findUnique({
        where: { courseId_studentId: { courseId: course.id, studentId } },
      });
      if (expired(course))throw httpError(409,'Subscription expired');
      if (existing?.status === 'ACTIVE') return existing;
      const renewal=await tx.courseApplication.findUnique({where:{courseId_studentId:{courseId:course.id,studentId}}});
      if(renewal&&(renewal.kind==='RENEWAL'||renewal.discountAmount?.gt(0)) && renewal.status!=='APPROVED') throw httpError(409,'Approve the renewal application first');
      if (!(await availableSeat(tx, course.id, course.maxStudents)))
        throw httpError(409, 'اكتملت مقاعد الدورة');
      const saved = await tx.enrollment.upsert({
        where: { courseId_studentId: { courseId: course.id, studentId } },
        create: { courseId: course.id, studentId },
        update: { status: 'ACTIVE' },
      });
      await queueFamilyNotification(tx, 'ENROLLMENT', saved.id, studentId);
      return saved;
    });
    return reply.status(201).send({ data: enrollment });
  });
  app.delete<{ Params: { id: string; studentId: string } }>(
    '/courses/:id/enrollments/:studentId',
    async (request) => {
      await prisma.$transaction(async (tx) => {
        await lockCourse(tx, request.params.id);
        await tx.enrollment.updateMany({
          where: {
            courseId: request.params.id,
            studentId: request.params.studentId,
            status: 'ACTIVE',
          },
          data: { status: 'CANCELLED' },
        });
      });
      return { message: 'تم إلغاء تسجيل الطالب مع الاحتفاظ بسجله' };
    }
  );
  app.post<{ Params: { id: string } }>('/courses/:id/sessions', async (request, reply) => {
    const body = sessionSchema.parse(request.body);
    if (body.scheduledAt < new Date()) throw httpError(400, 'اختر موعدًا قادمًا');
    const session = await prisma.$transaction(async (tx) => {
      const course = await lockCourse(tx, request.params.id);
      if (course.month && !inMonth(body.scheduledAt, course.month, course.timeZone))
        throw httpError(400, 'الموعد يجب أن يكون داخل شهر الدورة بحسب منطقتها الزمنية');
      await tx.$queryRaw`SELECT id FROM "TeacherProfile" WHERE id = ${course.teacherId} FOR UPDATE`;
      const others = await tx.classSession.findMany({
        where: {
          teacherId: course.teacherId,
          status: { in: ['SCHEDULED', 'LIVE'] },
          scheduledAt: {
            gte: new Date(body.scheduledAt.getTime() - 4 * 3600000),
            lte: new Date(body.scheduledAt.getTime() + 4 * 3600000),
          },
        },
      });
      const end = body.scheduledAt.getTime() + body.durationMinutes * 60000;
      if (
        others.some(
          (s) =>
            s.scheduledAt.getTime() < end &&
            s.scheduledAt.getTime() + s.durationMinutes * 60000 > body.scheduledAt.getTime()
        )
      )
        throw httpError(409, 'المعلم لديه حصة تتعارض مع هذا الموعد');
      return tx.classSession.create({
        data: { ...body, courseId: course.id, teacherId: course.teacherId },
      });
    });
    return reply.status(201).send({ data: session });
  });
  app.patch<{ Params: { id: string } }>('/sessions/:id/cancel', async (request) => {
    const session = await prisma.classSession.findUnique({ where: { id: request.params.id } });
    if (!session) throw httpError(404, 'الحصة غير موجودة');
    await prisma.$transaction(async (tx) => {
      await lockCourse(tx, session.courseId);
      const changed = await tx.classSession.updateMany({
        where: { id: session.id, status: 'SCHEDULED' },
        data: { status: 'CANCELLED' },
      });
      if (!changed.count) throw httpError(409, 'يمكن إلغاء الحصص المجدولة فقط');
      await forSession(tx,session.id,'CANCEL',{date:session.scheduledAt.toISOString()});
    });
    return { message: 'تم إلغاء الموعد' };
  });
}
