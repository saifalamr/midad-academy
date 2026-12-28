import { prisma } from './prisma';
import { entitled } from './entitlement';

export async function participants(courseId?: string, studentId?: string) {
  const rows = await prisma.studentLeaderboardConsent.findMany({
    where: {
      studentId,
      consentedAt: { not: null },
      parent: { role: 'PARENT', suspendedAt: null },
      student: {
        user: { role: 'STUDENT', suspendedAt: null },
        ...(courseId ? { enrollments: { some: { courseId, ...entitled() } } } : {}),
      },
    },
    select: {
      studentId: true,
      parentUserId: true,
      student: {
        select: { parent: { select: { userId: true } }, user: { select: { name: true } } },
      },
    },
  });
  return rows.filter((row) => row.student.parent?.userId === row.parentUserId);
}
