import type { AcademicPermission, Prisma } from '@prisma/client';
import { httpError } from './access';
import { classify } from './deadline';
import { canParticipate } from './entitlement';

type Assignment = {
  dueAt: Date | null;
  deadlineZone: string | null;
  deadlineMode: string | null;
  latePolicy: string;
  maxAttempts: number;
};
export function availability(
  row: Assignment,
  permission: AcademicPermission | null,
  now = new Date()
) {
  const extended = !!permission?.dueAt && !!row.dueAt && permission.dueAt > row.dueAt;
  const { dueAt, deadlineMode, deadlineZone } = extended ? permission : row;
  const allowedThrough =
    permission && (!permission.expiresAt || permission.expiresAt >= now)
      ? Math.min(row.maxAttempts, permission.allowedThrough)
      : 1;
  return {
    dueAt,
    deadlineMode,
    deadlineZone,
    extended,
    latePolicy: row.latePolicy,
    maxAttempts: row.maxAttempts,
    allowedThrough,
    closed: !!dueAt && now > dueAt && row.latePolicy === 'REJECT',
  };
}

export async function checkAttempt(
  tx: Prisma.TransactionClient,
  key: { sessionId: string } | { assignmentId: string },
  row: Assignment,
  studentId: string,
  courseId: string,
  attemptNo: number,
  now = new Date()
) {
  const permission = await tx.academicPermission.findFirst({ where: { ...key, studentId } });
  const timing = availability(row, permission, now);
  if (
    attemptNo > timing.allowedThrough ||
    (attemptNo > 1 && !(await canParticipate(tx, studentId, courseId)))
  )
    throw httpError(403, 'المحاولة غير مصرح بها / Attempt not authorized');
  return { late: classify(timing, now), submissionDeadline: timing.dueAt };
}

export async function eligible(
  tx: Prisma.TransactionClient,
  studentId: string,
  session: { id: string; courseId: string; scheduledAt: Date; individualStudentId: string | null }
) {
  if (session.individualStudentId && session.individualStudentId !== studentId) return false;
  return (
    !!(await tx.sessionReport.findUnique({
      where: { sessionId_studentId: { sessionId: session.id, studentId } },
      select: { id: true },
    })) ||
    !!(await tx.sessionAttendance.findUnique({
      where: { sessionId_studentId: { sessionId: session.id, studentId } },
      select: { id: true },
    })) ||
    !!(await tx.enrollment.findFirst({
      where: {
        studentId,
        courseId: session.courseId,
        status: 'ACTIVE',
        enrolledAt: { lte: session.scheduledAt },
      },
      select: { id: true },
    }))
  );
}
