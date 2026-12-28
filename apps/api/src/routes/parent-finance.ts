import {financialEvent} from '../lib/communication';
import { accessState, renewalEligible } from '../lib/entitlement';
import { applicationPayment } from '../lib/finance';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit, parentFor, requireAdmin } from '../lib/academy-operations';

async function ownedEnrollment(userId: string, id: string) {
  const parent = await parentFor({ id: userId, role: 'PARENT' });
  const enrollment = await prisma.enrollment.findFirst({ where: { id, student: { parentId: parent.id } }, include: { student: { select: { parentId: true, user: { select: { name: true } } } }, course: { include: { renewalCourse: { select: { month:true,timeZone:true,publicationStatus:true,id: true, title: true, price: true, currency: true, billingPeriod: true, subscriptionEndsAt: true, maxStudents: true } } } } } });
  if (!enrollment) throw httpError(404, 'الاشتراك غير موجود في حسابك');
  return { parent, enrollment };
}
async function paymentAccess(userId: string, paymentId: string) {
  const parent = await parentFor({ id: userId, role: 'PARENT' });
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { invoice: { select: { id: true, invoiceNumber: true, issuedAt: true } }, course: { select: { title: true } } } });
  if (!payment) throw httpError(404, 'الدفعة غير موجودة');
  if (payment.userId !== userId) {
    const linked = await prisma.courseApplication.findFirst({ where: { parentId: parent.id, student: { parentId: parent.id, userId: payment.userId }, paymentReference: payment.providerPaymentId ?? '__none__', courseId: payment.courseId, paymentStatus: { in:['PAID','REFUNDED'] } }, select: { id: true } });
    if (!linked) throw httpError(404, 'الدفعة غير موجودة');
  }
  return payment;
}
export async function parentFinanceRoutes(app: FastifyInstance) {
  app.get('/subscriptions', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    const enrollments = await prisma.enrollment.findMany({ where: { student: { parentId: parent.id } }, include: { student: { select: { user: { select: { name: true, avatarUrl: true } } } }, course: { include: { teacher: { select: { user: { select: { name: true } } } }, renewalCourse: { select: { month:true,timeZone:true,publicationStatus:true,id: true, title: true, price: true, currency: true, billingPeriod: true, subscriptionEndsAt: true } } } } }, orderBy: { enrolledAt: 'desc' } });
    const settings = await prisma.academySettings.findUnique({where:{id:'academy'}});
    const [applications, consents, bookings] = await Promise.all([
      prisma.courseApplication.findMany({ where: { parentId: parent.id, student: { parentId: parent.id } }, select: { id: true, studentId: true, courseId: true, quotedAmount: true, currency: true, paymentStatus: true, status: true, paidAt: true, kind: true } }),
      prisma.parentRenewalConsent.findMany({ where: { parentId: parent.id, student: { parentId: parent.id } } }),
      prisma.parentLessonBooking.groupBy({ by: ['studentId', 'courseId'], where: { parentId: parent.id, status: 'CONFIRMED' }, _count: { _all: true } }),
    ]);
    return { data: enrollments.map((enrollment) => {
      const application = applications.find((item) => item.studentId === enrollment.studentId && item.courseId === enrollment.courseId);
      const consent = consents.find((item) => item.studentId === enrollment.studentId && item.courseId === enrollment.courseId);
      const next = enrollment.course.renewalCourse;
      const consentCurrent = !!consent && !consent.revokedAt && !!next && consent.renewalCourseId === next.id && consent.priceSnapshot === next.price && consent.currencySnapshot === next.currency && consent.termsSnapshot === next.billingPeriod;
      const usedLessons = bookings.find((item) => item.studentId === enrollment.studentId && item.courseId === enrollment.courseId)?._count._all ?? 0;
      return { timeZone:settings?.timeZone,id: enrollment.id, childId: enrollment.studentId, childName: enrollment.student.user.name, childAvatarUrl: enrollment.student.user.avatarUrl, courseId: enrollment.courseId, title: enrollment.course.title, teacherName: enrollment.course.teacher.user.name, format: enrollment.course.format, status: accessState(enrollment), enrollmentStatus:enrollment.status, enrolledAt: enrollment.enrolledAt, expiresAt: enrollment.course.subscriptionEndsAt, billingPeriod: enrollment.course.billingPeriod, includedLessons: enrollment.course.includedLessons, usedLessons, remainingLessons: enrollment.course.includedLessons === null ? null : accessState(enrollment)!=='ACTIVE'?0:Math.max(0, enrollment.course.includedLessons - usedLessons), price: application?.quotedAmount ?? null, currency: application?.currency ?? enrollment.course.currency, paymentStatus: application?.paymentStatus ?? null, applicationId: application?.id ?? null, renewalOpenAt: enrollment.course.renewalOpenAt, renewalCourse: next?.publicationStatus==="PUBLISHED"?next:null, renewalEligible: renewalEligible(enrollment,next) && ![...applications,...enrollments].some(item=>item.studentId===enrollment.studentId && item.courseId===next?.id), autoRenewalConsent: consentCurrent, autoRenewalOperational: false };
    }) };
  });
  app.get<{ Params: { id: string } }>('/subscriptions/:id', { preHandler: [app.authenticate] }, async (request) => {
    const { enrollment } = await ownedEnrollment(request.user.id, request.params.id);
    const settings = await prisma.academySettings.findUnique({where:{id:'academy'}});
    const [application, consent, usedLessons] = await Promise.all([
      prisma.courseApplication.findUnique({ where: { courseId_studentId: { courseId: enrollment.courseId, studentId: enrollment.studentId } }, select: { id: true, quotedAmount: true, currency: true, paymentStatus: true, status: true, paidAt: true, kind: true } }),
      prisma.parentRenewalConsent.findUnique({ where: { parentId_studentId_courseId: { parentId: enrollment.student.parentId!, studentId: enrollment.studentId, courseId: enrollment.courseId } } }),
      prisma.parentLessonBooking.count({ where: { studentId: enrollment.studentId, courseId: enrollment.courseId, status: 'CONFIRMED' } }),
    ]);
    const next = enrollment.course.renewalCourse;
    return { data: { timeZone:settings?.timeZone,id: enrollment.id, childId: enrollment.studentId, childName: enrollment.student.user.name, courseId: enrollment.courseId, title: enrollment.course.title, status: accessState(enrollment), enrollmentStatus:enrollment.status, enrolledAt: enrollment.enrolledAt, expiresAt: enrollment.course.subscriptionEndsAt, billingPeriod: enrollment.course.billingPeriod, includedLessons: enrollment.course.includedLessons, usedLessons, remainingLessons: enrollment.course.includedLessons === null ? null : accessState(enrollment)!=='ACTIVE'?0:Math.max(0, enrollment.course.includedLessons - usedLessons), price: application?.quotedAmount ?? null, currency: application?.currency ?? enrollment.course.currency, paymentStatus: application?.paymentStatus ?? null, applicationId: application?.id ?? null, renewalOpenAt: enrollment.course.renewalOpenAt, renewalCourse: next?.publicationStatus==="PUBLISHED"?next:null, renewalEligible: renewalEligible(enrollment,next) && !await prisma.courseApplication.count({where:{studentId:enrollment.studentId,courseId:next!.id}}) && !await prisma.enrollment.count({where:{studentId:enrollment.studentId,courseId:next!.id}}), autoRenewalConsent: !!consent && !consent.revokedAt && !!next && consent.renewalCourseId === next.id && consent.priceSnapshot === next.price && consent.currencySnapshot === next.currency && consent.termsSnapshot === next.billingPeriod, autoRenewalOperational: false } };
  });
  app.patch<{ Params: { id: string } }>('/subscriptions/:id/renewal-consent', { preHandler: [app.authenticate] }, async (request) => {
    const { parent, enrollment } = await ownedEnrollment(request.user.id, request.params.id);
    const body = z.object({ enabled: z.boolean(), acceptTerms: z.boolean().optional() }).parse(request.body);
    const next = enrollment.course.renewalCourse;
    if (body.enabled && (!next || !body.acceptTerms)) throw httpError(400, 'يلزم اختيار عرض التجديد والموافقة الصريحة على شروطه');
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Enrollment" WHERE id = ${enrollment.id} FOR UPDATE`;
      const current = await tx.parentRenewalConsent.findUnique({ where: { parentId_studentId_courseId: { parentId: parent.id, studentId: enrollment.studentId, courseId: enrollment.courseId } } });
      if (!body.enabled) {
        if (!current || current.revokedAt) return { enabled: false };
        await tx.parentRenewalConsent.update({ where: { id: current.id }, data: { revokedAt: new Date() } });
        await audit(tx, request.user.id, 'AUTO_RENEWAL_CONSENT_REVOKED', enrollment.id);
        return { enabled: false };
      }
      if (current && !current.revokedAt && current.renewalCourseId === next!.id && current.priceSnapshot === next!.price && current.currencySnapshot === next!.currency && current.termsSnapshot === next!.billingPeriod) return { enabled: true, operational: false };
      await tx.parentRenewalConsent.upsert({ where: { parentId_studentId_courseId: { parentId: parent.id, studentId: enrollment.studentId, courseId: enrollment.courseId } }, create: { parentId: parent.id, studentId: enrollment.studentId, courseId: enrollment.courseId, renewalCourseId: next!.id, priceSnapshot: next!.price, currencySnapshot: next!.currency, termsSnapshot: next!.billingPeriod, consentedAt: new Date() }, update: { renewalCourseId: next!.id, priceSnapshot: next!.price, currencySnapshot: next!.currency, termsSnapshot: next!.billingPeriod, consentedAt: new Date(), revokedAt: null } });
      await audit(tx, request.user.id, 'AUTO_RENEWAL_CONSENT_GIVEN', enrollment.id, { renewalCourseId: next!.id, price: next!.price, currency: next!.currency });
      return { enabled: true, operational: false };
    });
    return { data: result };
  });
  app.get('/payments', { preHandler: [app.authenticate] }, async (request) => {
    const parent = await parentFor(request.user);
    const applications = await prisma.courseApplication.findMany({ where: { parentId: parent.id, student: { parentId: parent.id }, paymentStatus: {in:['PAID','REFUNDED']} }, select: { pricing:true,paymentStatus:true,id: true, studentId: true, courseId: true, quotedAmount: true, currency: true, paymentReference: true, paidAt: true, course: { select: { title: true } }, student: { select: { user: { select: { id: true, name: true } } } } } });
    const refs = applications.map((item) => item.paymentReference).filter(Boolean);
    const due = await prisma.courseApplication.findMany({ where: { parentId: parent.id, student: { parentId: parent.id }, status: 'PAYMENT_READY', paymentStatus: 'UNPAID',OR:[{couponState:null},{couponState:{not:'RELEASED'}}] }, select: { pricing:true,id: true, studentId: true, courseId: true, quotedAmount: true, currency: true, createdAt: true, course: { select: { title: true } }, student: { select: { user: { select: { name: true } } } } }, orderBy: { createdAt: 'desc' } });
    const payments = await prisma.payment.findMany({ where: { OR: [{ userId: request.user.id }, { userId: { in: applications.map((item) => item.student.user.id) }, providerPaymentId: { in: refs } }] }, include: { refunds:{where:{state:'CONFIRMED'},select:{amount:true}},course: { select: { title: true } }, invoice: { select: { id: true, invoiceNumber: true, issuedAt: true } } }, orderBy: { createdAt: 'desc' }, take: 200 });
    const recordedRefs = new Set(payments.map((item) => item.providerPaymentId).filter(Boolean));
    return { data: [...payments.map((item) => { const app = applications.find((entry) => entry.courseId===item.courseId && (entry.id===item.applicationId || item.providerPaymentId==="academy:"+entry.id || (entry.paymentReference && entry.paymentReference === item.providerPaymentId))); return { pricing:app?.pricing,id: item.id, applicationId: app?.id ?? null, childId: app?.studentId ?? null, childName: app?.student.user.name ?? null, courseId: item.courseId, courseTitle: item.course.title, confirmedRefunds:item.refunds,amount: item.amount, currency: item.currency, status: item.status, provider: item.provider, requiresReview: item.requiresReview, createdAt: item.createdAt, invoice: item.invoice }; }), ...applications.filter((item) => !recordedRefs.has(item.paymentReference) && !recordedRefs.has("academy:"+item.id) && !payments.some(p=>p.applicationId===item.id)).map((item) => ({ pricing:item.pricing,id: `application:${item.id}`, applicationId: item.id, childId: item.studentId, childName: item.student.user.name, courseId: item.courseId, courseTitle: item.course.title, amount: item.quotedAmount, currency: item.currency, status: item.paymentStatus==='REFUNDED'?'REFUNDED':'COMPLETED', provider: 'academy_verified', requiresReview: false, createdAt: item.paidAt, invoice: null })), ...due.map((item) => ({ pricing:item.pricing,id: `due:${item.id}`, applicationId: item.id, childId: item.studentId, childName: item.student.user.name, courseId: item.courseId, courseTitle: item.course.title, amount: item.quotedAmount, currency: item.currency, status: 'PENDING', provider: 'application_pending', requiresReview: false, createdAt: item.createdAt, invoice: null }))].sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()) };
  });
  app.get<{ Params: { id: string } }>('/invoices/:id/download', { preHandler: [app.authenticate] }, async (request, reply) => {
    const invoice = await prisma.parentPaymentInvoice.findUnique({ where: { id: request.params.id }, select: { invoiceNumber: true, pdf: true, paymentId: true } });
    if (!invoice) throw httpError(404, 'الفاتورة غير موجودة');
    await paymentAccess(request.user.id, invoice.paymentId);
    return reply.header('Content-Type', 'application/pdf').header('Content-Disposition', `attachment; filename="invoice-${invoice.invoiceNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf"`).header('Cache-Control', 'private, no-store').send(Buffer.from(invoice.pdf));
  });
  app.post('/invoices', { preHandler: [app.authenticate], bodyLimit: 3_000_000 }, async (request, reply) => {
    requireAdmin(request.user);
    const body = z.object({ paymentId: z.string().optional(), applicationId: z.string().optional(), invoiceNumber: z.string().trim().min(3).max(80), pdfBase64: z.string().max(3_000_000) }).refine((value) => !!value.paymentId !== !!value.applicationId).parse(request.body);
    if (!/^[A-Za-z0-9+/=]+$/.test(body.pdfBase64)) throw httpError(400, 'ملف PDF غير صالح');
    const pdf = Buffer.from(body.pdfBase64, 'base64');
    if (pdf.length < 8 || pdf.length > 2_000_000 || pdf.subarray(0, 5).toString() !== '%PDF-' || !pdf.toString('latin1').includes('%%EOF')) throw httpError(400, 'ملف PDF غير صالح');
    const invoice = await prisma.$transaction(async (tx) => {
      const paymentId = body.applicationId ? (await applicationPayment(tx,body.applicationId)).id : body.paymentId;
      await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${paymentId!} FOR UPDATE`;
      const payment = await tx.payment.findUnique({ where: { id: paymentId! } });
      if (!payment || payment.status !== 'COMPLETED' || payment.requiresReview) throw httpError(409, 'الفاتورة تتطلب دفعة مؤكدة');
      const prior = await tx.parentPaymentInvoice.findUnique({ where: { paymentId: payment.id } });
      if (prior) {
        if (prior.invoiceNumber !== body.invoiceNumber || !Buffer.from(prior.pdf).equals(pdf)) throw httpError(409, 'صدرت فاتورة مختلفة لهذه الدفعة');
        return prior;
      }
      const created = await tx.parentPaymentInvoice.create({ data: { paymentId: payment.id, invoiceNumber: body.invoiceNumber, pdf, issuedById: request.user.id } });
      await financialEvent(tx,'RECEIPT',payment,created.id,String(payment.amount));
      await audit(tx, request.user.id, 'PAYMENT_INVOICE_ISSUED', created.id, { paymentId: payment.id });
      return created;
    });
    return reply.status(201).send({ data: { id: invoice.id, invoiceNumber: invoice.invoiceNumber, issuedAt: invoice.issuedAt } });
  });
}
