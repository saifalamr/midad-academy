import { prisma } from './prisma';
import { httpError } from './access';

// Counts server-created active intervals within the academy's local day.
// Paused attempts stop accruing time; lessons and homework never use this guard.
export async function independentGameUsage(studentId: string) {
  const control = await prisma.parentChildControl.findUnique({ where: { studentId }, select: { dailyGameMinutes: true } });
  const settings = await prisma.gameCitySettings.findUnique({ where: { id: 'academy' }, select: { timeZone: true } });
  const zone = settings?.timeZone || 'UTC';
  const [{ start, end }] = await prisma.$queryRaw<{ start: Date; end: Date }[]>`
    SELECT date_trunc('day', now() AT TIME ZONE ${zone}) AT TIME ZONE ${zone} AS start,
      (date_trunc('day', now() AT TIME ZONE ${zone}) + interval '1 day') AT TIME ZONE ${zone} AS "end"`;
  const intervals = await prisma.studentGameTimeInterval.findMany({ where: { attempt: { studentId }, startedAt: { lt: end }, OR: [{ endedAt: { gte: start } }, { endedAt: null }] }, select: { startedAt: true, endedAt: true } });
  const now = Date.now();
  const milliseconds = intervals.reduce((total, interval) => total + Math.max(0, Math.min(end.getTime(), interval.endedAt?.getTime() ?? now) - Math.max(start.getTime(), interval.startedAt.getTime())), 0);
  return { usedMinutes: Math.floor(milliseconds / 60_000), limitMinutes: control?.dailyGameMinutes ?? null, exhausted: control?.dailyGameMinutes != null && milliseconds >= control.dailyGameMinutes * 60_000 };
}
export async function assertIndependentGameTime(studentId: string) {
  const usage = await independentGameUsage(studentId);
  if (usage.exhausted) throw httpError(403, 'انتهى وقت الألعاب المستقلة لهذا اليوم');
}

// Reopens the clock for pre-migration unfinished attempts on their first new
// action. The partial unique index permits only one open interval per attempt.
export async function recordIndependentGameActivity(attemptId: string) {
  await prisma.studentGameTimeInterval.createMany({ data: { attemptId }, skipDuplicates: true });
}
