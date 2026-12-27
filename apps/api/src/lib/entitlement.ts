import type { Prisma } from '@prisma/client';
import { httpError } from './access';
import { courseHasEnded } from './academy-operations';

type Term = { subscriptionEndsAt: Date | null };

export function expired(course: Term, at = new Date()) {
  return course.subscriptionEndsAt !== null && course.subscriptionEndsAt <= at;
}

// An enrollment is a grant. Course.month is an intake rule, not an access deadline.
export function accessState(
  row: { status: string; enrolledAt: Date; course: Term },
  at = new Date()
) {
  if (row.status !== 'ACTIVE') return row.status;
  if (expired(row.course, at)) return 'EXPIRED';
  return row.enrolledAt > at ? 'PENDING' : 'ACTIVE';
}

// AND preserves callers' existing student, teacher and course constraints.
export function entitled(at = new Date()) {
  return {
    status: 'ACTIVE' as const,
    AND: [
      {
        enrolledAt: { lte: at },
        course: { OR: [{ subscriptionEndsAt: null }, { subscriptionEndsAt: { gt: at } }] },
      },
    ],
  } satisfies Prisma.EnrollmentWhereInput;
}
export async function canParticipate(
  db: Prisma.TransactionClient,
  studentId: string,
  courseId: string
) {
  return !!(await db.enrollment.findFirst({
    where: { studentId, courseId, ...entitled() },
    select: { id: true },
  }));
}

export function classroomTTL(course: Term) {
  if (!course.subscriptionEndsAt) return 60;
  const seconds =
    Math.floor(course.subscriptionEndsAt.getTime() / 1000) - Math.floor(Date.now() / 1000);
  if (seconds < 1) throw httpError(403, 'Subscription expired');
  return Math.min(60, seconds);
}

type Source = {
  status: string;
  enrolledAt: Date;
  course: { renewalCourseId: string | null; renewalOpenAt: Date | null };
};
type Target = Term & {
  id: string;
  publicationStatus: string;
  month: string | null;
  timeZone: string;
};
export function renewalEligible(source: Source, target: Target | null, at = new Date()) {
  return (
    !!target &&
    source.status === 'ACTIVE' &&
    source.enrolledAt <= at &&
    source.course.renewalCourseId === target.id &&
    (!source.course.renewalOpenAt || source.course.renewalOpenAt <= at) &&
    target.publicationStatus === 'PUBLISHED' &&
    !expired(target, at) &&
    !courseHasEnded(target)
  );
}

export async function renewalSource(
  db: Prisma.TransactionClient,
  studentId: string,
  parentId: string,
  target: Target,
  id?: string
) {
  const rows = await db.enrollment.findMany({
    where: {
      id,
      studentId,
      student: { parentId },
      status: 'ACTIVE',
      course: { renewalCourseId: target.id },
    },
    include: { course: true },
    take: 2,
  });
  if (rows.length !== 1 || !renewalEligible(rows[0], target))
    throw httpError(409, 'Renewal unavailable');
  return rows[0].id;
}
export async function validateApplication(
  db: Prisma.TransactionClient,
  a: { kind: string; studentId: string; parentId: string; renewalEnrollmentId: string | null },
  target: Target
) {
  if (expired(target)) throw httpError(409, 'Subscription expired');
  if (a.kind === 'RENEWAL')
    return renewalSource(db, a.studentId, a.parentId, target, a.renewalEnrollmentId ?? undefined);
}

// Roster snapshots remain an independent homework grant after ordinary withdrawal.
// Callers must also verify session eligibility and ownership.
export async function homeworkTerm(
  db: Prisma.TransactionClient,
  studentId: string,
  courseId: string
) {
  const enrollment = await db.enrollment.findUnique({
    where: { courseId_studentId: { courseId, studentId } },
    include: { course: { select: { subscriptionEndsAt: true } } },
  });
  if (!enrollment || expired(enrollment.course) || enrollment.enrolledAt > new Date()) return false;
  if (enrollment.status === 'ACTIVE') return true;
  if (enrollment.status !== 'CANCELLED') return false;
  return !(await db.financialRefund.findFirst({
    where: {
      enrollmentId: enrollment.id,
      enrolledAt: enrollment.enrolledAt,
      state: 'CONFIRMED',
      access: 'REVOKE',
    },
    select: { id: true },
  }));
}
