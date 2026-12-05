import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { createPresentation, expectedAnswerCount, maxGameScore, parsePresentation, presentGame, validatePresentedAnswer } from '../lib/game-play';
import { parseGameContent } from '../lib/educational-games';

const params = z.object({ id: z.string().cuid() });
const startBody = z.object({ courseId: z.string().cuid().optional() }).strict();
const answerBody = z.object({ itemId: z.string().min(1).max(80), response: z.unknown() }).strict();
const playableTypes = new Set(['LETTER_RECOGNITION', 'LISTENING_SOUND', 'WORD_MATCHING']);

export async function gamePlayRoutes(app: FastifyInstance) {
  async function studentId(userId: string) {
    return (await prisma.studentProfile.findUnique({ where: { userId }, select: { id: true, level: true } })) ?? null;
  }
  async function loadAttempt(id: string, userId: string) {
    const student = await studentId(userId);
    if (!student) return null;
    const attempt = await prisma.educationalGameAttempt.findFirst({ where: { id, studentId: student.id }, include: { version: { include: { game: { include: { world: { include: { courses: true } }, assignments: true } } } }, answers: true } });
    if (!attempt) return null;
    const eligible = await prisma.enrollment.findFirst({ where: { studentId: student.id, courseId: attempt.courseId, status: 'ACTIVE' }, select: { id: true } });
    if (!eligible || !attempt.version.publishedAt || !attempt.version.game.world.publishedAt || !attempt.version.game.world.allowedLevels.includes(student.level) || !attempt.version.game.world.courses.some((link) => link.courseId === attempt.courseId) || !attempt.version.game.assignments.some((link) => link.courseId === attempt.courseId)) return null;
    return attempt;
  }
  app.post<{ Params: { id: string } }>('/games/:id/attempts', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const { courseId } = startBody.parse(request.body ?? {});
    const student = await studentId(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const game = await prisma.educationalGame.findUnique({ where: { id }, include: { world: { include: { courses: true } }, assignments: true, versions: { where: { publishedAt: { not: null } }, orderBy: { version: 'desc' }, take: 1 } } });
    if (!game || !game.world.publishedAt || !game.versions.length) return reply.code(404).send({ error: 'Game not found' });
    if (!playableTypes.has(game.type)) return reply.code(422).send({ error: 'This template is not playable in Batch B' });
    const enrollments = await prisma.enrollment.findMany({ where: { studentId: student.id, status: 'ACTIVE' }, select: { courseId: true } });
    const allowedCourses = new Set(enrollments.map((row) => row.courseId));
    const eligibleCourses = game.assignments.map((row) => row.courseId).filter((assigned) => allowedCourses.has(assigned) && game.world.courses.some((link) => link.courseId === assigned));
    if (!game.world.allowedLevels.includes(student.level) || !eligibleCourses.length || (courseId && !eligibleCourses.includes(courseId))) return reply.code(403).send({ error: 'Game access requires an eligible level and active course' });
    const content = parseGameContent(game.versions[0].content, game.type);
    const presentation = createPresentation(content);
    const attempt = await prisma.educationalGameAttempt.create({ data: { studentId: student.id, courseId: courseId ?? eligibleCourses[0], versionId: game.versions[0].id, maxScore: maxGameScore(content), presentation: presentation as unknown as Prisma.InputJsonValue } });
    return reply.code(201).send({ data: { attemptId: attempt.id, status: attempt.status, gameId: game.id, gameTitle: game.title, gameType: game.type, score: 0, maxScore: attempt.maxScore, content: presentGame(content, presentation), answers: [] } });
  });
  app.get<{ Params: { id: string } }>('/attempts/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const attempt = await loadAttempt(id, request.user.id);
    if (!attempt) return reply.code(404).send({ error: 'Attempt not found' });
    const content = parseGameContent(attempt.version.content, attempt.version.game.type);
    return { data: { attemptId: attempt.id, status: attempt.status, gameId: attempt.version.gameId, gameTitle: attempt.version.game.title, gameType: attempt.version.game.type, score: attempt.score, maxScore: attempt.maxScore, content: presentGame(content, parsePresentation(attempt.presentation)), answers: attempt.answers.map((answer) => ({ itemId: answer.itemId, response: answer.response, correct: answer.correct, points: answer.points })) } };
  });
  app.post<{ Params: { id: string } }>('/attempts/:id/answers', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const body = answerBody.parse(request.body);
    const attempt = await loadAttempt(id, request.user.id);
    if (!attempt) return reply.code(404).send({ error: 'Attempt not found' });
    if (attempt.status !== 'IN_PROGRESS') return reply.code(409).send({ error: 'Attempt is complete' });
    const content = parseGameContent(attempt.version.content, attempt.version.game.type);
    let evaluation: ReturnType<typeof validatePresentedAnswer>;
    try { evaluation = validatePresentedAnswer(content, parsePresentation(attempt.presentation), body.itemId, body.response); }
    catch { return reply.code(400).send({ error: 'Invalid answer choice' }); }
    const inserted = await prisma.educationalGameAnswer.createMany({ data: { attemptId: id, itemId: evaluation.answerKey, response: evaluation.response, correct: evaluation.correct, points: evaluation.points }, skipDuplicates: true });
    const saved = inserted.count ? evaluation : await prisma.educationalGameAnswer.findUniqueOrThrow({ where: { attemptId_itemId: { attemptId: id, itemId: evaluation.answerKey } } });
    const aggregate = await prisma.educationalGameAnswer.aggregate({ where: { attemptId: id }, _sum: { points: true }, _count: { itemId: true } });
    const score = aggregate._sum.points ?? 0;
    await prisma.educationalGameAttempt.updateMany({ where: { id, status: 'IN_PROGRESS' }, data: { score } });
    return { data: { itemId: evaluation.answerKey, correct: saved.correct, points: saved.points, score, answered: aggregate._count.itemId, total: expectedAnswerCount(content) } };
  });
  app.post<{ Params: { id: string } }>('/attempts/:id/complete', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const attempt = await loadAttempt(id, request.user.id);
    if (!attempt) return reply.code(404).send({ error: 'Attempt not found' });
    const content = parseGameContent(attempt.version.content, attempt.version.game.type);
    const answered = await prisma.educationalGameAnswer.count({ where: { attemptId: id } });
    if (answered !== expectedAnswerCount(content)) return reply.code(409).send({ error: 'Answer every item before completing' });
    const result = await prisma.$transaction(async (tx) => {
      const score = (await tx.educationalGameAnswer.aggregate({ where: { attemptId: id }, _sum: { points: true } }))._sum.points ?? 0;
      const changed = await tx.educationalGameAttempt.updateMany({ where: { id, status: 'IN_PROGRESS' }, data: { status: 'COMPLETE', score, completedAt: new Date() } });
      let earned = { xp: 0, coins: 0, coursePoints: 0 };
      if (changed.count) {
        const rule = await tx.rewardRule.findUnique({ where: { event: 'game_complete' } });
        const reward = attempt.version.rewardXp !== null ? { xp: attempt.version.rewardXp, coins: attempt.version.rewardCoins ?? 0, coursePoints: attempt.version.rewardCoursePoints ?? 0 } : rule?.enabled ? { xp: rule.xp, coins: rule.coins, coursePoints: rule.coursePoints } : null;
        if (reward && (reward.xp || reward.coins || reward.coursePoints)) {
          const inserted = await tx.studentRewardEvent.createMany({ data: { studentId: attempt.studentId, courseId: attempt.courseId, event: 'game_complete', sourceKey: `game_complete:${attempt.studentId}:${attempt.version.gameId}`, ...reward }, skipDuplicates: true });
          if (inserted.count) {
            if (reward.xp) await tx.studentProfile.update({ where: { id: attempt.studentId }, data: { totalPoints: { increment: reward.xp } } });
            earned = reward;
          }
        }
      }
      return { score, earned };
    });
    return { data: { attemptId: id, status: 'COMPLETE', score: result.score, maxScore: attempt.maxScore, earned: result.earned } };
  });
}
