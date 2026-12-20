import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { audit } from '../lib/academy-operations';
import { httpError } from '../lib/access';

const couponInput = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,40}$/),
  description: z.string().trim().max(1000).default(''),
  kind: z.enum(['PERCENT', 'FIXED']),
  value: z.number().positive().max(1_000_000),
  currency: z.string().trim().regex(/^[A-Z]{3}$/).nullable(),
  courseId: z.string().cuid().nullable(),
  startsAt: z.coerce.date().nullable(),
  endsAt: z.coerce.date().nullable(),
  maxRedemptions: z.number().int().positive().nullable(),
  published: z.boolean(),
}).strict().refine(v => v.kind !== 'PERCENT' || v.value <= 100, 'Percentage exceeds 100')
  .refine(v => v.kind !== 'FIXED' || !!v.currency, 'Fixed discount needs currency')
  .refine(v => !v.startsAt || !v.endsAt || v.endsAt > v.startsAt, 'End must follow start');

export async function adminBatchDRoutes(app: FastifyInstance) {
  app.get('/batch-d/overview', async () => {
    const [payments, applications, enrollments, consents, invoices, courses, coupons] = await Promise.all([
      prisma.payment.findMany({ include: { user: { select: { name: true } }, course: { select: { title: true, format: true } }, invoice: { select: { id: true, invoiceNumber: true, issuedAt: true } } }, orderBy: { createdAt: 'desc' } }),
      prisma.courseApplication.findMany({ include: { parent: { select: { user: { select: { name: true } } } }, student: { select: { user: { select: { name: true } } } }, course: { select: { title: true, format: true } } }, orderBy: { createdAt: 'desc' } }),
      prisma.enrollment.findMany({ include: { student: { select: { user: { select: { name: true } } } }, course: { select: { title: true, format: true, price: true, currency: true, billingPeriod: true, includedLessons: true, subscriptionEndsAt: true, renewalOpenAt: true, renewalCourseId: true } } }, orderBy: { enrolledAt: 'desc' } }),
      prisma.parentRenewalConsent.findMany({ select: { parentId: true, studentId: true, courseId: true, renewalCourseId: true, priceSnapshot: true, currencySnapshot: true, termsSnapshot: true, consentedAt: true, revokedAt: true } }),
      prisma.parentPaymentInvoice.findMany({ select: { id: true, paymentId: true, invoiceNumber: true, issuedAt: true }, orderBy: { issuedAt: 'desc' } }),
      prisma.course.findMany({ select: { id: true, title: true, price: true, currency: true, billingPeriod: true, includedLessons: true, subscriptionEndsAt: true, renewalOpenAt: true, renewalCourseId: true, format: true, publicationStatus: true }, orderBy: { title: 'asc' } }),
      prisma.academyCoupon.findMany({ orderBy: { createdAt: 'desc' } }),
    ]);
    // Verified paid applications may not yet have a Payment row (e.g. reviewed bank transfer).
    // Deduplicate provider records, and never treat pending/review payments as revenue.
    const recorded = new Set(payments.flatMap(p => p.providerPaymentId ? [p.providerPaymentId] : []));
    const verified = [
      ...payments.filter(p => p.status === 'COMPLETED' && !p.requiresReview).map(p => ({ id: p.id, amount: p.amount, currency: p.currency, date: p.createdAt, format: p.course.format, source: 'PAYMENT' })),
      ...applications.filter(a => a.status === 'APPROVED' && a.paymentStatus === 'PAID' && a.paidAt && !recorded.has(a.paymentReference) && !recorded.has(`academy:${a.id}`)).map(a => ({ id: a.id, amount: a.quotedAmount, currency: a.currency, date: a.paidAt!, format: a.course.format, source: 'APPLICATION' })),
    ];
    const totals = verified.reduce<Record<string, number>>((sum, row) => { sum[row.currency] = (sum[row.currency] ?? 0) + row.amount; return sum; }, {});
    return { data: { payments, applications, enrollments, consents, invoices, courses, coupons, verified, totals } };
  });

  app.get<{ Params: { id: string } }>('/batch-d/invoices/:id/download', async (request, reply) => {
    const invoice = await prisma.parentPaymentInvoice.findUnique({ where: { id: request.params.id }, select: { id: true, invoiceNumber: true, pdf: true } });
    if (!invoice) throw httpError(404, 'Invoice not found');
    await prisma.auditEvent.create({ data: { actorId: request.user.id, action: 'ADMIN_INVOICE_DOWNLOADED', targetId: invoice.id, details: {} } });
    return reply.header('Content-Type', 'application/pdf').header('Content-Disposition', `attachment; filename="invoice-${invoice.invoiceNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf"`).header('Cache-Control', 'private, no-store').send(Buffer.from(invoice.pdf));
  });

  app.post('/batch-d/coupons', async (request, reply) => {
    const body = couponInput.parse(request.body);
    if (body.courseId && !await prisma.course.findUnique({ where: { id: body.courseId }, select: { id: true } })) throw httpError(404, 'Course not found');
    const saved = await prisma.$transaction(async tx => { const row = await tx.academyCoupon.create({ data: body }); await audit(tx, request.user.id, 'COUPON_CREATED', row.id, { code: row.code }); return row; });
    return reply.code(201).send({ data: saved });
  });
  app.put<{ Params: { id: string } }>('/batch-d/coupons/:id', async request => {
    const body = couponInput.parse(request.body);
    if (body.courseId && !await prisma.course.findUnique({ where: { id: body.courseId }, select: { id: true } })) throw httpError(404, 'Course not found');
    return { data: await prisma.$transaction(async tx => { const current = await tx.academyCoupon.findUnique({ where: { id: request.params.id } }); if (!current) throw httpError(404, 'Coupon not found'); const row = await tx.academyCoupon.update({ where: { id: current.id }, data: body }); await audit(tx, request.user.id, 'COUPON_UPDATED', row.id, { code: row.code, published: row.published }); return row; }) };
  });
}
