import { accessState } from '../lib/entitlement';
import { currencies, minor, report } from '../lib/finance';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { audit } from '../lib/academy-operations';
import { httpError } from '../lib/access';

const limit=z.number().int().positive().max(2147483647);
const scope={
  allowNew:z.boolean(),allowRenewal:z.boolean(),courseIds:z.array(z.string().min(1).max(100)).max(500),
  startsAt:z.coerce.date().nullable(),endsAt:z.coerce.date().nullable()
};
async function validateIds(ids:string[]){
  if(ids.length!==await prisma.course.count({where:{id:{in:ids}}}))throw httpError(400,'Invalid offerings');
}
const couponInput = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,40}$/),
  description: z.string().trim().max(1000).default(''),
  kind: z.enum(['PERCENT', 'FIXED']),
  value: z.number().positive().max(1_000_000),
  currency: z.string().trim().regex(/^[A-Z]{3}$/).nullable(),
  courseId: z.string().min(1).nullable(),
  ...scope,courseIds:scope.courseIds.optional(),allowNew:z.boolean().optional(),allowRenewal:z.boolean().optional(),
  active:z.boolean().optional(),perAccount:limit.nullable().optional(),perStudent:limit.nullable().optional(),
  maxRedemptions:limit.nullable(),
  published: z.boolean(),
}).strict().refine(v => v.kind !== 'PERCENT' || v.value <= 100, 'Percentage exceeds 100')
  .refine(v => v.kind !== 'FIXED' || !!v.currency, 'Fixed discount needs currency')
  .refine(v => !v.startsAt || !v.endsAt || v.endsAt > v.startsAt, 'End must follow start')
  .refine(v => v.kind==='FIXED'||Number(v.value.toFixed(2)) === v.value, 'Invalid currency precision')
  .transform(v => {
    if(v.courseId&&v.courseIds?.length)throw httpError(400,'Choose one course scope');
    if (v.currency) minor(v.kind === 'FIXED' ? v.value : 0, v.currency);
    return v;
  });

export async function adminBatchDRoutes(app: FastifyInstance) {
  app.get('/batch-d/overview', async () => {
    const [payments, applications, enrollments, consents, invoices, courses, coupons,sibling,history] = await prisma.$transaction([
      prisma.payment.findMany({ include: { refunds:true,user: { select: { name: true } }, course: { select: { title: true, format: true } }, invoice: { select: { id: true, invoiceNumber: true, issuedAt: true } } }, orderBy: { createdAt: 'desc' } }),
      prisma.courseApplication.findMany({ include: { parent: { select: { userId:true, user: { select: { name: true } } } }, student: { select: { userId:true, user: { select: { name: true } } } }, course: { select: { title: true, format: true } } }, orderBy: { createdAt: 'desc' } }),
      prisma.enrollment.findMany({ include: { student: { select: { user: { select: { name: true } } } }, course: { select: { title: true, format: true, price: true, currency: true, billingPeriod: true, includedLessons: true, subscriptionEndsAt: true, renewalOpenAt: true, renewalCourseId: true } } }, orderBy: { enrolledAt: 'desc' } }),
      prisma.parentRenewalConsent.findMany({ select: { parentId: true, studentId: true, courseId: true, renewalCourseId: true, priceSnapshot: true, currencySnapshot: true, termsSnapshot: true, consentedAt: true, revokedAt: true } }),
      prisma.parentPaymentInvoice.findMany({ select: { id: true, paymentId: true, invoiceNumber: true, issuedAt: true }, orderBy: { issuedAt: 'desc' } }),
      prisma.course.findMany({ select: { id: true, title: true, price: true, currency: true, billingPeriod: true, includedLessons: true, subscriptionEndsAt: true, renewalOpenAt: true, renewalCourseId: true, format: true, publicationStatus: true }, orderBy: { title: 'asc' } }),
      prisma.academyCoupon.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.siblingRule.findUnique({where:{id:'academy'}}),
      prisma.auditEvent.findMany({where:{OR:[{action:{startsWith:'COUPON_'}},{action:'SIBLING_UPDATED'}]},select:{targetId:true,actorId:true,createdAt:true,action:true},orderBy:{createdAt:'desc'}}),
    ],{isolationLevel:'RepeatableRead'});
    return { data: { payments, applications, enrollments:enrollments.map(r=>({...r,accessStatus:accessState(r)})), consents,invoices,courses,sibling,history,coupons:coupons.map(c=>{
      const used=applications.filter(a=>a.couponId===c.id);
      const confirmed=used.filter(a=>a.couponState==='CONFIRMED').length;
      const reserved=used.filter(a=>a.couponState==='RESERVED').length;
      return {...c,confirmed,reserved,remaining:c.maxRedemptions===null?null:Math.max(0,c.maxRedemptions-confirmed-reserved)};
    }),currencies,...await report(payments,applications) } };
  });

  app.get<{ Params: { id: string } }>('/batch-d/invoices/:id/download', async (request, reply) => {
    const invoice = await prisma.parentPaymentInvoice.findUnique({ where: { id: request.params.id }, select: { id: true, invoiceNumber: true, pdf: true } });
    if (!invoice) throw httpError(404, 'Invoice not found');
    await prisma.auditEvent.create({ data: { actorId: request.user.id, action: 'ADMIN_INVOICE_DOWNLOADED', targetId: invoice.id, details: {} } });
    return reply.header('Content-Type', 'application/pdf').header('Content-Disposition', `attachment; filename="invoice-${invoice.invoiceNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf"`).header('Cache-Control', 'private, no-store').send(Buffer.from(invoice.pdf));
  });

  app.put('/batch-d/sibling',async request=>{
    const body=z.object({...scope,enabled:z.boolean(),paidOnly:z.boolean(),minimum:limit,percent:z.number().positive().max(100).refine(n=>Number(n.toFixed(2))===n),
      statuses:z.array(z.enum(['ACTIVE','PAUSED','COMPLETED'])).min(1)}).strict().refine(r=>!r.startsAt||!r.endsAt||r.startsAt<r.endsAt).parse(request.body);
    await validateIds(body.courseIds);
    return {data:await prisma.$transaction(async tx=>{
      const saved=await tx.siblingRule.upsert({where:{id:'academy'},create:body,update:body});
      await audit(tx,request.user.id,'SIBLING_UPDATED',saved.id,JSON.parse(JSON.stringify(saved)));
      return saved;
    })};
  });
  app.post('/batch-d/coupons', async (request, reply) => {
    const body = couponInput.parse(request.body);
    await validateIds(body.courseIds??[]);
    if (body.courseId && !await prisma.course.findUnique({ where: { id: body.courseId }, select: { id: true } })) throw httpError(404, 'Course not found');
    const saved = await prisma.$transaction(async tx => { const row = await tx.academyCoupon.create({ data: body }); await audit(tx, request.user.id, 'COUPON_CREATED', row.id, JSON.parse(JSON.stringify(row))); return row; });
    return reply.code(201).send({ data: saved });
  });
  app.put<{ Params: { id: string } }>('/batch-d/coupons/:id', async request => {
    const body = couponInput.parse(request.body);
    await validateIds(body.courseIds??[]);
    if (body.courseId && !await prisma.course.findUnique({ where: { id: body.courseId }, select: { id: true } })) throw httpError(404, 'Course not found');
    return { data: await prisma.$transaction(async tx => { const current = await tx.academyCoupon.findUnique({ where: { id: request.params.id } }); if (!current) throw httpError(404, 'Coupon not found'); const row = await tx.academyCoupon.update({ where: { id: current.id }, data: body }); await audit(tx, request.user.id, 'COUPON_UPDATED', row.id, JSON.parse(JSON.stringify(row))); return row; }) };
  });
}
