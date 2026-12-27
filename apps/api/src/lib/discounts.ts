import { Prisma, type CourseApplication } from '@prisma/client';
import { httpError } from './access';
import { minor } from './finance';
import { audit } from './academy-operations';

type Tx = Prisma.TransactionClient;
type Order = Pick<CourseApplication, 'parentId' | 'studentId' | 'kind' | 'courseId' | 'currency'>;
type Rule = {
  startsAt: Date | null;
  endsAt: Date | null;
  allowNew: boolean;
  allowRenewal: boolean;
  courseIds: string[];
};
function applies(rule: Rule, o: Order, now: Date) {
  return (
    (!rule.startsAt || rule.startsAt <= now) &&
    (!rule.endsAt || now < rule.endsAt) &&
    (o.kind === 'RENEWAL' ? rule.allowRenewal : rule.allowNew) &&
    (!rule.courseIds.length || rule.courseIds.includes(o.courseId))
  );
}
const unavailable = () => httpError(409, 'Coupon unavailable');
export async function quote(tx: Tx, o: Order, price: number, code?: string, orderId?: string) {
  const units = minor(price, o.currency);
  const scale = minor(1, o.currency);
  const amount = (n: number) => new Prisma.Decimal(n).div(scale);
  const percent = (p: Prisma.Decimal) =>
    new Prisma.Decimal(units)
      .times(p)
      .div(100)
      .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
      .toNumber();
  let coupon = 0,
    sibling = 0;
  if (code) await tx.$queryRaw`SELECT id FROM "AcademyCoupon" WHERE code=${code} FOR UPDATE`;
  const c = code ? await tx.academyCoupon.findUnique({ where: { code } }) : null;
  const now = new Date();
  // A configured successor cannot obtain new-only savings by changing the form classification.
  const linkedRenewal =
    o.kind === 'NEW' &&
    (await tx.enrollment.findFirst({
      where: {
        studentId: o.studentId,
        student: { parentId: o.parentId },
        status: 'ACTIVE',
        enrolledAt: { lte: now },
        course: { renewalCourseId: o.courseId },
      },
      select: { id: true },
    }));
  if (code) {
    if (
      !c?.active ||
      !c.published ||
      !applies(c, o, now) ||
      linkedRenewal ||
      (c.courseId && c.courseId !== o.courseId) ||
      (c.currency && c.currency !== o.currency) ||
      !['PERCENT', 'FIXED'].includes(c.kind)
    )
      throw unavailable();
    const where = {
      couponId: c.id,
      couponState: { in: ['CONFIRMED', 'RESERVED'] },
      ...(orderId ? { id: { not: orderId } } : {}),
    };
    if (
      (c.maxRedemptions && (await tx.courseApplication.count({ where })) >= c.maxRedemptions) ||
      (c.perAccount &&
        (await tx.courseApplication.count({ where: { ...where, parentId: o.parentId } })) >=
          c.perAccount) ||
      (c.perStudent &&
        (await tx.courseApplication.count({ where: { ...where, studentId: o.studentId } })) >=
          c.perStudent)
    )
      throw unavailable();
    coupon = Math.min(
      units,
      c.kind === 'PERCENT' ? percent(c.value) : minor(c.value.toString(), o.currency)
    );
    if (coupon <= 0) throw unavailable();
  }
  const rule = await tx.siblingRule.findUnique({ where: { id: 'academy' } });
  if (!linkedRenewal && rule?.enabled && applies(rule, o, now)) {
    const count = await qualifyingSiblings(tx, o, rule, now);
    if (count >= rule.minimum) sibling = percent(rule.percent);
  }
  const best = Math.max(coupon, sibling);
  const selected = best === 0 ? 'NONE' : coupon > sibling ? 'COUPON' : 'SIBLING';
  const couponId = selected === 'COUPON' ? c!.id : null;
  const pricing = {
    selected,
    currency: o.currency,
    originalUnits: units,
    scale,
    discountUnits: best,
    finalUnits: units - best,
    couponUnits: coupon,
    siblingUnits: sibling,
    siblingTerms:
      selected === 'SIBLING' && rule
        ? { statuses: rule.statuses, minimum: rule.minimum, paidOnly: rule.paidOnly }
        : null,
    studentId: o.studentId,
    courseId: o.courseId,
    parentId: o.parentId,
    code: c?.code ?? null,
    couponId: c?.id ?? null,
    couponKind: c?.kind ?? null,
    couponValue: c?.value.toString() ?? null,
    siblingPercent: sibling ? rule!.percent.toString() : null,
    couponVersion: c?.updatedAt.toISOString() ?? null,
    ruleId: sibling ? rule!.id : null,
    ruleVersion: sibling ? rule!.updatedAt.toISOString() : null,
    kind: o.kind,
    calculatedAt: now.toISOString(),
  };
  return {
    originalAmount: amount(units),
    discountAmount: amount(best),
    quotedAmount: amount(units - best).toNumber(),
    pricing,
    couponId,
    couponState: couponId ? 'RESERVED' : null,
  };
}

type FamilyTerms = { statuses: string[]; minimum: number; paidOnly: boolean };
async function qualifyingSiblings(tx: Tx, o: Order, rule: FamilyTerms, now: Date) {
  const siblings = await tx.enrollment.findMany({
    where: {
      student: { parentId: o.parentId },
      studentId: { not: o.studentId },
      status: {
        in: rule.statuses.filter((s) => s !== 'CANCELLED') as ('ACTIVE' | 'COMPLETED' | 'PAUSED')[],
      },
      enrolledAt: { lte: now },
      course: { OR: [{ subscriptionEndsAt: null }, { subscriptionEndsAt: { gt: now } }] },
    },
    select: { studentId: true, courseId: true },
  });
  const qualified = new Set<string>();
  for (const row of siblings) {
    if (rule.paidOnly) {
      const a = await tx.courseApplication.findFirst({
        where: {
          ...row,
          parentId: o.parentId,
          status: 'APPROVED',
          paymentStatus: 'PAID',
          paidAt: { not: null },
          quotedAmount: { gt: 0 },
        },
      });
      if (
        !a ||
        (await tx.payment.findFirst({
          where: {
            OR: [
              { applicationId: a.id },
              ...(a.paymentReference ? [{ providerPaymentId: a.paymentReference }] : []),
            ],
            NOT: { status: 'COMPLETED', requiresReview: false },
          },
        }))
      )
        continue;
    }
    qualified.add(row.studentId);
  }

  return qualified.size;
}

// Retain approved terms while checking the actual grants against today's ownership and cutoff.
export async function validateGrant(tx: Tx, a: CourseApplication) {
  checkQuote(a);
  if (!a.pricing) return;
  const saved = a.pricing as Record<string, Prisma.JsonValue>;
  if (
    saved.studentId !== a.studentId ||
    saved.courseId !== a.courseId ||
    saved.parentId !== a.parentId ||
    saved.kind !== a.kind ||
    saved.currency !== a.currency ||
    saved.finalUnits !== minor(a.quotedAmount, a.currency) ||
    (saved.selected === 'COUPON' &&
      (!a.couponId ||
        saved.couponId !== a.couponId ||
        !['RESERVED', 'CONFIRMED'].includes(a.couponState ?? '')))
  )
    throw httpError(409, 'Refresh pricing');
  if (saved.selected === 'SIBLING' && a.paymentStatus === 'UNPAID' && !a.bankTransferSubmittedAt) {
    const terms = saved.siblingTerms as FamilyTerms;
    if (!terms || (await qualifyingSiblings(tx, a, terms, new Date())) < terms.minimum)
      throw httpError(409, 'Refresh pricing');
  }
}
export function checkQuote(a: CourseApplication) {
  if (!a.pricing) return;
  if (
    a.couponState === 'RELEASED' ||
    !a.originalAmount ||
    !a.discountAmount ||
    !a.originalAmount.minus(a.discountAmount).eq(a.quotedAmount)
  )
    throw httpError(409, 'Refresh pricing');
}
export async function checkoutOpen(tx: Tx, a: CourseApplication) {
  return tx.seatReservation.findUnique({
    where: { courseId_studentId: { courseId: a.courseId, studentId: a.studentId } },
  });
}
export async function releaseQuote(tx: Tx, a: CourseApplication, actor: string) {
  if (
    a.paymentStatus !== 'UNPAID' ||
    a.bankTransferSubmittedAt ||
    a.couponState === 'CONFIRMED' ||
    (await checkoutOpen(tx, a))
  )
    throw httpError(409, 'Payment requires review');
  if (a.couponState === 'RESERVED') {
    await audit(tx, actor, 'COUPON_RELEASED', a.couponId!, {
      applicationId: a.id,
      pricing: a.pricing,
    });
    return { couponState: 'RELEASED' };
  }
  return {};
}
export async function recordQuote(tx: Tx, a: CourseApplication, actor: string) {
  await audit(tx, actor, 'APPLICATION_PRICED', a.id, { pricing: a.pricing });
  if (a.couponId) await audit(tx, actor, 'COUPON_RESERVED', a.couponId, { applicationId: a.id });
}
export async function consume(tx: Tx, a: CourseApplication, actor: string) {
  checkQuote(a);
  if (a.couponState !== 'RESERVED') return {};
  await audit(tx, actor, 'COUPON_CONFIRMED', a.couponId!, { applicationId: a.id });
  return { couponState: 'CONFIRMED' };
}
