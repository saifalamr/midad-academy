import { entitled } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

const cuid = z.string().cuid();
type Cadence = 'DAILY' | 'WEEKLY';
async function period(timeZone: string, cadence: Cadence) {
  const rows = cadence === 'DAILY'
    ? await prisma.$queryRaw<{ start: Date; end: Date }[]>`SELECT date_trunc('day', now() AT TIME ZONE ${timeZone}) AT TIME ZONE ${timeZone} AS start, (date_trunc('day', now() AT TIME ZONE ${timeZone}) + interval '1 day') AT TIME ZONE ${timeZone} AS "end"`
    : await prisma.$queryRaw<{ start: Date; end: Date }[]>`SELECT date_trunc('week', now() AT TIME ZONE ${timeZone}) AT TIME ZONE ${timeZone} AS start, (date_trunc('week', now() AT TIME ZONE ${timeZone}) + interval '1 week') AT TIME ZONE ${timeZone} AS "end"`;
  return rows[0];
}
async function activeStudent(userId: string) {
  const student = await prisma.studentProfile.findUnique({ where: { userId }, select: { id: true, level: true, user: { select: { name: true, avatarUrl: true } } } });
  if (!student) return null;
  const enrollments = await prisma.enrollment.findMany({ where: { studentId: student.id, ...entitled() }, select: { courseId: true, course: { select: { title: true } } } });
  return { ...student, enrollments };
}
async function accessibleWorld(worldId: string, level: string, courses: Set<string>) {
  const world = await prisma.educationalGameWorld.findUnique({ where: { id: worldId }, include: { courses: true } });
  return world && world.publishedAt && world.allowedLevels.includes(level) && world.courses.some((link) => courses.has(link.courseId)) ? world : null;
}
async function challengeProgress(challenge: { metric: 'GAMES_COMPLETED' | 'EARNED_XP'; worldId: string | null; activeFrom: Date; activeUntil: Date }, studentId: string, window: { start: Date; end: Date }) {
  const start = new Date(Math.max(challenge.activeFrom.getTime(), window.start.getTime()));
  const end = new Date(Math.min(challenge.activeUntil.getTime(), window.end.getTime()));
  if (challenge.metric === 'GAMES_COMPLETED') return prisma.educationalGameAttempt.count({ where: { attemptNo:1,studentId, status: 'COMPLETE', completedAt: { gte: start, lt: end }, ...(challenge.worldId ? { version: { game: { worldId: challenge.worldId } } } : {}) } });
  const [earned, legacy] = await Promise.all([
    prisma.studentRewardEvent.aggregate({ where: { studentId, createdAt: { gte: start, lt: end } }, _sum: { xp: true } }),
    prisma.pointTransaction.aggregate({ where: { studentId, createdAt: { gte: start, lt: end } }, _sum: { points: true } }),
  ]);
  return (earned._sum.xp ?? 0) + (legacy._sum.points ?? 0);
}

export async function gameCityCommunityRoutes(app: FastifyInstance) {
  app.get('/challenges/active', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const student = await activeStudent(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const settings = await prisma.gameCitySettings.findUnique({ where: { id: 'academy' } });
    if (!settings?.timeZone) return { data: { timeZone: null, challenges: [] } };
    const now = new Date(); const courses = new Set(student.enrollments.map((row) => row.courseId));
    const rows = await prisma.educationalGameChallenge.findMany({ where: { publishedAt: { not: null }, activeFrom: { lte: now }, activeUntil: { gt: now } }, orderBy: [{ cadence: 'asc' }, { activeUntil: 'asc' }] });
    const challenges = await Promise.all(rows.map(async (challenge) => {
      const world = challenge.worldId ? await accessibleWorld(challenge.worldId, student.level, courses) : null;
      if (challenge.worldId && !world) return null;
      const window = await period(settings.timeZone!, challenge.cadence);
      const progress = await challengeProgress(challenge, student.id, window);
      const sourceKey = `game_challenge:${student.id}:${challenge.id}:${window.start.toISOString()}`;
      const [claim, rule] = await Promise.all([prisma.studentRewardEvent.findUnique({ where: { sourceKey }, select: { id: true } }), challenge.rewardRuleEvent ? prisma.rewardRule.findUnique({ where: { event: challenge.rewardRuleEvent } }) : null]);
      return { id: challenge.id, title: challenge.title, description: challenge.description, cadence: challenge.cadence, metric: challenge.metric, worldId: challenge.worldId, eligibleCourseIds: world ? world.courses.filter((link) => courses.has(link.courseId)).map((link) => link.courseId) : student.enrollments.map((row) => row.courseId), target: challenge.target, progress: Math.min(progress, challenge.target), claimed: Boolean(claim), claimable: progress >= challenge.target && !claim && Boolean(rule?.enabled), reward: rule?.enabled ? { xp: rule.xp, coins: rule.coins, coursePoints: rule.coursePoints } : null, endsAt: new Date(Math.min(challenge.activeUntil.getTime(), window.end.getTime())) };
    }));
    return { data: { timeZone: settings.timeZone, challenges: challenges.filter(Boolean) } };
  });
  app.post<{ Params: { id: string } }>('/challenges/:id/claim', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const id = cuid.parse(request.params.id);
    const { courseId } = z.object({ courseId: cuid.optional() }).strict().parse(request.body ?? {});
    const student = await activeStudent(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const settings = await prisma.gameCitySettings.findUnique({ where: { id: 'academy' } });
    const challenge = await prisma.educationalGameChallenge.findUnique({ where: { id } });
    const now = new Date();
    if (!settings?.timeZone || !challenge?.publishedAt || challenge.activeFrom > now || challenge.activeUntil <= now) return reply.code(404).send({ error: 'Challenge unavailable' });
    const activeCourses = new Set(student.enrollments.map((row) => row.courseId));
    const world = challenge.worldId ? await accessibleWorld(challenge.worldId, student.level, activeCourses) : null;
    if (challenge.worldId && !world) return reply.code(403).send({ error: 'World entitlement required' });
    const window = await period(settings.timeZone, challenge.cadence);
    const progress = await challengeProgress(challenge, student.id, window);
    if (progress < challenge.target) return reply.code(409).send({ error: 'Challenge target not reached' });
    const rule = challenge.rewardRuleEvent ? await prisma.rewardRule.findUnique({ where: { event: challenge.rewardRuleEvent } }) : null;
    if (!rule?.enabled) return reply.code(409).send({ error: 'Challenge reward is not configured' });
    if (rule.coursePoints && (!courseId || (world && !world.courses.some((link) => link.courseId === courseId)) || !activeCourses.has(courseId))) return reply.code(400).send({ error: 'Eligible course required for course points' });
    const sourceKey = `game_challenge:${student.id}:${challenge.id}:${window.start.toISOString()}`;
    const result = await prisma.$transaction(async (tx) => {
      const inserted = await tx.studentRewardEvent.createMany({ data: { studentId: student.id, courseId: rule.coursePoints ? courseId : null, event: challenge.rewardRuleEvent!, sourceKey, xp: rule.xp, coins: rule.coins, coursePoints: rule.coursePoints }, skipDuplicates: true });
      if (inserted.count && rule.xp) await tx.studentProfile.update({ where: { id: student.id }, data: { totalPoints: { increment: rule.xp } } });
      return { claimed: true, awarded: inserted.count ? { xp: rule.xp, coins: rule.coins, coursePoints: rule.coursePoints } : { xp: 0, coins: 0, coursePoints: 0 } };
    });
    return { data: result };
  });
  app.get('/leaderboards', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { scope, courseId } = z.object({ scope: z.enum(['ACADEMY', 'COURSE']), courseId: cuid.optional() }).parse(request.query);
    const student = await activeStudent(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const course = scope === 'COURSE' ? student.enrollments.find((row) => row.courseId === courseId) : null;
    if (scope === 'COURSE' && !course) return reply.code(403).send({ error: 'Active course required' });
    const settings = await prisma.gameCitySettings.findUnique({ where: { id: 'academy' } });
    const window = scope === 'ACADEMY' && settings?.timeZone ? await period(settings.timeZone, 'WEEKLY') : null;
    const consent = await prisma.studentLeaderboardConsent.findMany({
      where: { consentedAt: { not: null }, ...(courseId && scope === 'COURSE' ? { student: { enrollments: { some: { courseId, ...entitled() } } } } : {}) },
      select: { studentId: true, student: { select: { user: { select: { name: true } } } } },
    });
    const ids = [...new Set([...consent.map((row) => row.studentId), student.id])];
    // No academy ranking period exists until a time zone is configured.
    const earned = scope === 'ACADEMY' && !window ? [] : await prisma.studentRewardEvent.groupBy({
      by: ['studentId'],
      where: {
        studentId: { in: ids },
        ...(window ? { createdAt: { gte: window.start, lt: window.end } } : { courseId }),
      },
      _sum: { xp: true, coursePoints: true },
    });
    const scores = new Map(ids.map((id) => [id, 0]));
    for (const row of earned) scores.set(row.studentId, scope === 'COURSE' ? row._sum.coursePoints ?? 0 : row._sum.xp ?? 0);
    if (scope === 'ACADEMY' && window) { const legacy = await prisma.pointTransaction.groupBy({ by: ['studentId'], where: { studentId: { in: ids }, createdAt: { gte: window.start, lt: window.end } }, _sum: { points: true } }); for (const row of legacy) scores.set(row.studentId, (scores.get(row.studentId) ?? 0) + (row._sum.points ?? 0)); }
    const entries = consent.map((row) => ({ studentId: row.studentId, firstName: row.student.user.name.trim().split(/\s+/)[0], points: scores.get(row.studentId) ?? 0 })).filter((entry) => entry.points > 0).sort((a, b) => b.points - a.points || a.studentId.localeCompare(b.studentId)).slice(0, 50).map((entry, index) => ({ ...entry, rank: index + 1, isSelf: entry.studentId === student.id }));
    const self = { name: student.user.name, avatarUrl: student.user.avatarUrl, points: scores.get(student.id) ?? 0, rank: entries.find((entry) => entry.studentId === student.id)?.rank ?? null, shared: consent.some((row) => row.studentId === student.id) };
    return { data: { scope, courseId: course?.courseId ?? null, courseTitle: course?.course.title ?? null, timeZone: settings?.timeZone ?? null, periodEndsAt: window?.end ?? null, self, entries: entries.map(({ studentId: _studentId, ...entry }) => entry), courses: student.enrollments.map((row) => ({ id: row.courseId, title: row.course.title })) } };
  });
}
