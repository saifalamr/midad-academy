import {financialEvent} from '../lib/communication';
import type { FastifyInstance } from 'fastify';
import { Prisma, type Payment, type FinancialRefund } from '@prisma/client';
import { z } from 'zod';
import Stripe from 'stripe';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit } from '../lib/academy-operations';
import { applicationPayment, minor } from '../lib/finance';
import { lockCourse } from '../lib/enrollment';

type Tx = Prisma.TransactionClient;
export const reconciliationClient = config.STRIPE_SECRET_KEY
  ? new Stripe(config.STRIPE_SECRET_KEY)
  : null;
const conflict = () => httpError(409, 'Check payment, refund amount and current status');
const reason = z.string().trim().min(1).max(500);
const requestBody = z
  .object({
    paymentId: z.string().min(1).optional(),
    applicationId: z.string().min(1).optional(),
    amount: z.string().regex(/^\d{1,12}(\.\d{1,4})?$/),
    reason,
    requestKey: z.string().uuid(),
  })
  .strict()
  .refine((v) => !!v.paymentId !== !!v.applicationId);
const transition = z.discriminatedUnion('action', [
  z.object({ action: z.literal('APPROVE'), access: z.enum(['RETAIN', 'REVOKE']), reason }).strict(),
  z.object({ action: z.literal('REJECT'), reason }).strict(),
  z.object({ action: z.literal('FAIL'), reason }).strict(),
  z
    .object({ action: z.literal('CONFIRM_BANK'), reference: z.string().trim().min(3).max(160) })
    .strict(),
  z
    .object({
      action: z.literal('VERIFY_STRIPE'),
      reference: z.string().regex(/^re_[a-zA-Z0-9]{1,150}$/),
    })
    .strict(),
]);
async function locked(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${id} FOR UPDATE`;
  const p = await tx.payment.findUnique({ where: { id }, include: { refunds: true } });
  if (!p) throw httpError(404, 'Payment not found');
  return p;
}
async function linked(tx: Tx, p: Payment) {
  const rows = await tx.courseApplication.findMany({
    where: {
      courseId: p.courseId,
      OR: [{ parent: { userId: p.userId } }, { student: { userId: p.userId } }],
      ...(p.applicationId
        ? { id: p.applicationId }
        : p.providerPaymentId?.startsWith('academy:')
          ? { id: p.providerPaymentId.slice(8) }
          : { paymentReference: p.providerPaymentId || '__unlinked__' }),
    },
  });
  if (rows.length > 1 || (p.applicationId && !rows.length)) throw conflict();
  const a = rows[0];
  if (a && (a.paymentStatus !== 'PAID' || a.currency !== p.currency || a.quotedAmount !== p.amount))
    throw conflict();
  return a;
}
export async function requestRefund(
  tx: Tx,
  actor: string,
  id: string,
  amount: string,
  reason: string,
  requestKey: string
) {
  const p = await locked(tx, id);
  const value = new Prisma.Decimal(amount);
  const prior = p.refunds.find((r) => r.requestKey === requestKey);
  if (prior) {
    if (!prior.amount.eq(value) || prior.reason !== reason || prior.requestedBy !== actor)
      throw conflict();
    return prior;
  }
  minor(amount, p.currency, p.provider === 'stripe');
  if (!['stripe', 'bank_transfer_verified', 'academy_verified'].includes(p.provider))
    throw httpError(409, 'Unknown payment provider');
  if (p.provider === 'stripe' && !p.providerPaymentId) throw conflict();
  const reserved = p.refunds
    .filter((r) => !['FAILED', 'REJECTED'].includes(r.state))
    .reduce((n, r) => n.plus(r.amount), value);
  if (p.status !== 'COMPLETED' || p.requiresReview || value.lte(0) || reserved.gt(p.amount))
    throw conflict();
  const a = await linked(tx, p);
  const studentId =
    a?.studentId ?? (await tx.studentProfile.findUnique({ where: { userId: p.userId } }))?.id;
  const enrollment = studentId
    ? await tx.enrollment.findUnique({
        where: { courseId_studentId: { studentId, courseId: p.courseId } },
      })
    : null;
  const r = await tx.financialRefund.create({
    data: {
      paymentId: id,
      currency: p.currency,
      amount: value,
      requestedBy: actor,
      reason,
      requestKey,
      enrollmentId: enrollment?.id,
      enrolledAt: enrollment?.enrolledAt,
    },
  });
  await audit(tx, actor, 'REFUND_REQUESTED', r.id, {
    paymentId: id,
    amount,
    currency: p.currency,
    reason,
  });
  return r;
}
export function providerState(
  r: Pick<FinancialRefund, 'amount' | 'currency'>,
  intent: string | null,
  refund: { payment_intent: unknown; amount: number; currency: string; status?: string | null }
) {
  if (
    !intent ||
    refund.payment_intent !== intent ||
    refund.amount !== minor(r.amount.toString(), r.currency, true) ||
    refund.currency.toUpperCase() !== r.currency
  )
    throw conflict();
  return refund.status === 'succeeded'
    ? 'CONFIRMED'
    : ['failed', 'canceled'].includes(refund.status ?? '')
      ? 'FAILED'
      : 'PENDING';
}
async function verify(r: FinancialRefund, p: Payment, reference: string) {
  if (p.provider !== 'stripe' || !p.providerPaymentId || !reconciliationClient) throw conflict();
  const stripe = reconciliationClient;
  const [session, refund] = await Promise.all([
    stripe.checkout.sessions.retrieve(p.providerPaymentId),
    stripe.refunds.retrieve(reference),
  ]).catch(() => {
    throw httpError(502, 'Provider verification unavailable');
  });
  if (
    refund.id !== reference ||
    session.payment_status !== 'paid' ||
    session.currency?.toUpperCase() !== p.currency ||
    session.amount_total !== minor(p.amount, p.currency, true)
  )
    throw conflict();
  return providerState(
    r,
    typeof session.payment_intent === 'string' ? session.payment_intent : null,
    refund
  );
}
export async function refundRoutes(app: FastifyInstance) {
  app.post('/finance/refunds', async (request) => {
    const b = requestBody.parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const id = b.paymentId ?? (await applicationPayment(tx, b.applicationId!)).id;
        return requestRefund(tx, request.user.id, id, b.amount, b.reason, b.requestKey);
      }),
    };
  });
  app.post<{ Params: { id: string } }>('/finance/payments/:id/reconcile', async (request) => {
    const b = z.object({ reason }).strict().parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const p = await locked(tx, request.params.id);
        if (!p.requiresReview || p.status !== 'COMPLETED') throw conflict();
        await audit(tx, request.user.id, 'PAYMENT_RECONCILED', p.id, b);
        const paid=await tx.payment.update({where:{id:p.id},data:{requiresReview:false}});
        if(paid.amount>0)await financialEvent(tx,'PAYMENT',paid,paid.applicationId??paid.id,String(paid.amount));
        return paid;
      }),
    };
  });
  app.post<{ Params: { id: string } }>('/finance/refunds/:id', async (request) => {
    const b = transition.parse(request.body);
    const actor = request.user.id;
    const original = await prisma.financialRefund.findUnique({
      where: { id: request.params.id },
      include: { payment: true },
    });
    if (!original) throw httpError(404, 'Refund not found');
    const reference =
      'reference' in b ? (b.action === 'VERIFY_STRIPE' ? 'stripe:' : 'bank:') + b.reference : null;
    if (original.reference && original.reference !== reference) throw conflict();
    if (original.state === 'CONFIRMED' && reference)
      return { data: { id: original.id, state: original.state } };
    const verified =
      b.action === 'VERIFY_STRIPE' && original.state === 'PENDING'
        ? await verify(original, original.payment, b.reference)
        : null;
    return {
      data: await prisma.$transaction(async (tx) => {
        await lockCourse(tx, original.payment.courseId);
        const p = await locked(tx, original.paymentId);
        const r = p.refunds.find((row) => row.id === original.id)!;
        if (r.reference && r.reference !== reference) throw conflict();
        if (r.state === 'CONFIRMED' && reference) return { id: r.id, state: r.state };
        if (p.status !== 'COMPLETED' || p.requiresReview) throw conflict();
        const now = new Date();
        let data: Prisma.FinancialRefundUpdateInput;
        if (b.action === 'APPROVE' || b.action === 'REJECT') {
          if (
            r.state !== 'REQUESTED' ||
            (b.action === 'APPROVE' && b.access === 'REVOKE' && !r.enrollmentId)
          )
            throw conflict();
          data =
            b.action === 'REJECT'
              ? { state: 'REJECTED' }
              : { state: 'PENDING', approvedAt: now, approvedBy: actor, access: b.access };
        } else {
          if (r.state !== 'PENDING' || (p.provider === 'stripe') !== (b.action === 'VERIFY_STRIPE'))
            throw conflict();
          const state =
            b.action === 'FAIL' ? 'FAILED' : b.action === 'CONFIRM_BANK' ? 'CONFIRMED' : verified;
          if (!state) throw conflict();
          data = { state, reference };
          if (state === 'CONFIRMED') {
            data.confirmedAt = now;
            const total = p.refunds
              .filter((x) => x.state === 'CONFIRMED')
              .reduce((n, x) => n.plus(x.amount), r.amount);
            if (total.gt(p.amount)) throw conflict();
            const a = await linked(tx, p);
            if (total.eq(p.amount)) {
              await tx.payment.update({ where: { id: p.id }, data: { status: 'REFUNDED' } });
              if (a)
                await tx.courseApplication.update({
                  where: { id: a.id },
                  data: { paymentStatus: 'REFUNDED', version: { increment: 1 } },
                });
            }
            if (r.access === 'REVOKE' && r.enrollmentId && r.enrolledAt) {
              const result = await tx.enrollment.updateMany({
                where: {
                  id: r.enrollmentId,
                  enrolledAt: r.enrolledAt,
                  status: { in: ['ACTIVE', 'PAUSED'] },
                },
                data: { status: 'CANCELLED' },
              });
              await audit(tx, actor, 'REFUND_ACCESS_RESULT', r.id, {
                enrollmentId: r.enrollmentId,
                changed: result.count,
              });
            }
          }
        }
        const saved = await tx.financialRefund.update({ where: { id: r.id }, data });
        if(saved.state==='CONFIRMED')await financialEvent(tx,'REFUND',p,saved.id,saved.amount.toString());
        await audit(tx, actor, 'REFUND_' + saved.state, r.id, { ...b, paymentId: p.id });
        return saved;
      }),
    };
  });
}
