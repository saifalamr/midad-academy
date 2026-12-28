import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { httpError } from './access';

const lease = 15000;
type Interval = { startedAt: Date; endedAt: Date | null; lastActivity: Date | null };
export function activeMilliseconds(
  intervals: Interval[],
  start: Date,
  end: Date,
  now = Date.now()
) {
  let cursor = +start,
    total = 0;
  for (const row of intervals.slice().sort((a, b) => +a.startedAt - +b.startedAt)) {
    // Preserve closed legacy evidence. An open legacy row has no pulses;
    // never let it charge another day.
    const bound = row.lastActivity
      ? +row.lastActivity + lease
      : row.endedAt || row.startedAt >= start
        ? now
        : +row.startedAt;
    const stop = Math.min(+end, now, row.endedAt?.getTime() ?? now, bound);
    total += Math.max(0, stop - Math.max(cursor, +row.startedAt));
    cursor = Math.max(cursor, stop);
  }
  return total;
}
export async function independentGameUsage(studentId: string) {
  const control = await prisma.parentChildControl.findUnique({
    where: { studentId },
    select: { dailyGameMinutes: true },
  });
  const settings = await prisma.gameCitySettings.findUnique({
    where: { id: 'academy' },
    select: { timeZone: true },
  });
  const zone =
    settings?.timeZone ||
    (await prisma.academySettings.findUnique({ where: { id: 'academy' } }))?.timeZone ||
    'UTC';
  const [{ start, end }] = await prisma.$queryRaw<{ start: Date; end: Date }[]>`
    SELECT date_trunc('day', now() AT TIME ZONE ${zone}) AT TIME ZONE ${zone} AS start,
      (date_trunc('day', now() AT TIME ZONE ${zone}) + interval '1 day') AT TIME ZONE ${zone} AS "end"`;
  const intervals = await prisma.studentGameTimeInterval.findMany({
    where: {
      attempt: { studentId, classroomAssignmentId: null },
      startedAt: { lt: end },
      OR: [{ endedAt: { gte: start } }, { endedAt: null }],
    },
    select: { startedAt: true, endedAt: true, lastActivity: true },
  });
  const milliseconds = activeMilliseconds(intervals, start, end);
  return {
    usedMinutes: Math.floor(milliseconds / 60_000),
    limitMinutes: control?.dailyGameMinutes ?? null,
    exhausted:
      control?.dailyGameMinutes != null && milliseconds >= control.dailyGameMinutes * 60_000,
  };
}
export async function assertIndependentGameTime(studentId: string) {
  const usage = await independentGameUsage(studentId);
  if (usage.exhausted) throw httpError(403, 'انتهى وقت الألعاب المستقلة لهذا اليوم');
}

// Caller holds the attempt row lock. Never backfill disconnected time.
export async function recordIndependentGameActivity(
  tx: Prisma.TransactionClient,
  attemptId: string
) {
  const now = new Date();
  const open = await tx.studentGameTimeInterval.findFirst({ where: { attemptId, endedAt: null } });
  if (open?.lastActivity && +now - +open.lastActivity <= lease) {
    await tx.studentGameTimeInterval.update({
      where: { id: open.id },
      data: { lastActivity: now },
    });
    return;
  }
  if (open)
    await tx.studentGameTimeInterval.update({
      where: { id: open.id },
      data: { endedAt: open.lastActivity ? new Date(+open.lastActivity + lease) : now },
    });
  await tx.studentGameTimeInterval.create({
    data: { attemptId, startedAt: now, lastActivity: now },
  });
}
