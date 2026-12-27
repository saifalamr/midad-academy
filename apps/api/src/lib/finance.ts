/// <reference lib="es2022.intl" />
import { Prisma, type Payment, type CourseApplication } from '@prisma/client';
import { httpError } from './access';
import { prisma } from './prisma';

const D = Prisma.Decimal;
export const currencies = Intl.supportedValuesOf('currency').filter(
  (c) => !/^X(AG|AU|PD|PT|DR|SU|TS|UA|XX)$/.test(c)
);
const zero = new Set('BIF CLP DJF GNF JPY KMF KRW MGA PYG RWF UGX VND VUV XAF XOF XPF'.split(' '));
const three = new Set(['BHD', 'JOD', 'KWD', 'OMR', 'TND']);
export function minor(value: number | string, currency: string, stripe = false) {
  if (!currencies.includes(currency)) throw httpError(400, 'Invalid currency');
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    .maximumFractionDigits!;
  const amount = new D(value);
  if (!amount.isFinite() || amount.lt(0) || amount.decimalPlaces() > digits)
    throw httpError(400, 'Invalid currency precision');
  const scale = stripe
    ? three.has(currency)
      ? 3
      : zero.has(currency) && currency !== 'UGX'
        ? 0
        : 2
    : digits;
  const units = amount.mul(10 ** scale);
  if (
    !units.isInteger() ||
    !Number.isSafeInteger(units.toNumber()) ||
    (stripe &&
      (units.gt(99999999) ||
        (three.has(currency) && !units.mod(10).isZero()) ||
        (['ISK', 'UGX'].includes(currency) && !amount.isInteger())))
  )
    throw httpError(400, 'Unsupported payment precision');
  return units.toNumber();
}

type Tx = Prisma.TransactionClient;
export async function applicationPayment(tx: Tx, id: string) {
  // Acquire course before application and payment, as in checkout and refund settlement.
  await tx.$queryRaw`SELECT id FROM "Course" WHERE id = (SELECT "courseId" FROM "CourseApplication" WHERE id = ${id}) FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM "CourseApplication" WHERE id = ${id} FOR UPDATE`;
  const a = await tx.courseApplication.findUnique({
    where: { id },
    include: { parent: true, student: true },
  });
  if (
    !a ||
    a.status !== 'APPROVED' ||
    a.paymentStatus !== 'PAID' ||
    !a.paidAt ||
    a.student.parentId !== a.parentId
  )
    throw httpError(409, 'Payment not confirmed');
  const matches = await tx.payment.findMany({
    where: {
      OR: [
        { applicationId: id },
        { providerPaymentId: { in: [a.paymentReference, 'academy:' + id].filter(Boolean) } },
      ],
    },
  });
  const p = matches[0];
  if (
    matches.length > 1 ||
    (p &&
      ((p.applicationId && p.applicationId !== id) ||
        ![a.parent.userId, a.student.userId].includes(p.userId) ||
        p.courseId !== a.courseId ||
        p.amount !== a.quotedAmount ||
        p.currency !== a.currency ||
        p.status !== 'COMPLETED' ||
        p.requiresReview))
  )
    throw httpError(409, 'Payment mismatch');
  if (p)
    return p.applicationId
      ? p
      : tx.payment.update({ where: { id: p.id }, data: { applicationId: id } });
  return tx.payment.create({
    data: {
      applicationId: id,
      userId: a.parent.userId,
      courseId: a.courseId,
      amount: a.quotedAmount,
      currency: a.currency,
      status: 'COMPLETED',
      provider: a.bankTransferSubmittedAt ? 'bank_transfer_verified' : 'academy_verified',
      providerPaymentId: 'academy:' + id,
      createdAt: a.paidAt,
    },
  });
}

type LedgerPayment = Payment & {
  course: { format: string };
  refunds: { amount: Prisma.Decimal; confirmedAt: Date | null }[];
};
type Application = CourseApplication & {
  course: { format: string };
  parent: { userId: string };
  student: { userId: string };
};
export async function report(payments: LedgerPayment[], applications: Application[]) {
  const settings = await prisma.academySettings.findUnique({ where: { id: 'academy' } });
  const timeZone = settings?.timeZone || null;
  const calendar = timeZone
    ? new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit' })
    : null;
  const month = calendar?.format(new Date());
  const links = new Set(payments.map((p) => p.applicationId).filter(Boolean));
  const references = new Map(
    payments.filter((p) => p.providerPaymentId).map((p) => [p.providerPaymentId, p])
  );
  const manual = applications.filter((a) => {
    if (
      a.status !== 'APPROVED' ||
      a.paymentStatus !== 'PAID' ||
      !a.paidAt ||
      links.has(a.id) ||
      references.has('academy:' + a.id)
    )
      return false;
    const match = references.get(a.paymentReference);
    return (
      !match ||
      match.courseId !== a.courseId ||
      ![a.student.userId, a.parent.userId].includes(match.userId)
    );
  });
  const verified = [
    ...payments
      .filter((p) => !p.requiresReview && ['COMPLETED', 'REFUNDED'].includes(p.status))
      .map((p) => ({
        id: p.id,
        payer: p.userId,
        amount: p.amount,
        currency: p.currency,
        date: p.createdAt,
        format: p.course.format,
        source: p.provider,
      })),
    ...manual.map((a) => ({
      id: a.id,
      payer: a.parent.userId,
      amount: a.quotedAmount,
      currency: a.currency,
      date: a.paidAt!,
      format: a.course.format,
      source: 'APPLICATION',
    })),
  ];
  const refunds = payments
    .filter((p) => !p.requiresReview)
    .flatMap((p) => {
      const confirmed = p.refunds.filter((r) => r.confirmedAt);
      return confirmed.length
        ? confirmed.map((r) => ({
            id: p.id,
            payer: p.userId,
            amount: r.amount.toNumber(),
            currency: p.currency,
            date: r.confirmedAt,
            format: p.course.format,
            source: 'REFUND',
          }))
        : p.status === 'REFUNDED'
          ? [
              {
                id: p.id,
                payer: p.userId,
                amount: p.amount,
                currency: p.currency,
                date: null,
                format: p.course.format,
                source: 'REFUND',
              },
            ]
          : [];
    });
  function sum(rows: { amount: number; currency: string }[]) {
    const totals = new Map<string, Prisma.Decimal>();
    for (const r of rows)
      totals.set(r.currency, (totals.get(r.currency) ?? new D(0)).plus(r.amount));
    return Object.fromEntries([...totals].map(([c, v]) => [c, v.toNumber()]));
  }
  const netRows = [...verified, ...refunds.map((r) => ({ ...r, amount: -r.amount }))];
  const grouped = new Map<string, typeof netRows>();
  for (const row of netRows) {
    const bucket = grouped.get(row.payer) ?? [];
    bucket.push(row);
    grouped.set(row.payer, bucket);
  }
  return {
    byPayer: Object.fromEntries([...grouped].map(([id, rows]) => [id, sum(rows)])),
    timeZone,
    verified,
    manualIds: manual.map((a) => a.id),
    refunds,
    totals: sum(verified),
    refunded: sum(refunds),
    pending: sum(payments.filter((p) => p.status === 'PENDING')),
    underReview: sum(payments.filter((p) => p.requiresReview && p.status === 'COMPLETED')),
    discounts: sum(applications.filter(a=>a.status==='APPROVED'&&a.discountAmount?.gt(0)).map(a=>({amount:Number(a.discountAmount),currency:a.currency}))),
    waived: sum(
      applications
        .filter((a) => a.paymentStatus === 'WAIVED')
        .map((a) => ({ amount: a.quotedAmount, currency: a.currency }))
    ),
    manual: sum(
      verified.filter((r) =>
        ['APPLICATION', 'bank_transfer_verified', 'academy_verified'].includes(r.source)
      )
    ),
    partial: sum(
      refunds.filter((r) => payments.some((p) => p.id === r.id && p.status === 'COMPLETED'))
    ),
    full: sum(
      refunds.filter((r) => payments.some((p) => p.id === r.id && p.status === 'REFUNDED'))
    ),
    net: sum(netRows),
    monthly: sum(netRows.filter((r) => calendar && r.date && calendar.format(r.date) === month)),
    byFormat: Object.fromEntries(
      ['PRIVATE', 'GROUP', 'INDIVIDUAL'].map((f) => [f, sum(netRows.filter((r) => r.format === f))])
    ),
  };
}
export async function dashboardFinance() {
  const [payments, applications] = await prisma.$transaction(
    [
      prisma.payment.findMany({ include: { course: { select: { format: true } }, refunds: true } }),
      prisma.courseApplication.findMany({
        include: {
          parent: { select: { userId: true } },
          student: { select: { userId: true } },
          course: { select: { format: true } },
        },
      }),
    ],
    { isolationLevel: 'RepeatableRead' }
  );
  return report(payments, applications);
}
