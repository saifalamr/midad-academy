import { entitled } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { canReadClassroom, httpError } from '../lib/access';
import { lockCourse } from '../lib/enrollment';
import { parseGameContent } from '../lib/educational-games';
import { createPresentation, expectedAnswerCount, maxGameScore, parsePresentation, presentGame, revealMemoryCard, validatePresentedAnswer } from '../lib/game-play';
import { completeGameAttempt } from '../lib/complete-game-attempt';
import { finalizeClassroomGames } from '../lib/finalize-classroom-game';
import { audit } from '../lib/academy-operations';

const params = z.object({ id: z.string().cuid() });
const answerBody = z.object({ itemId: z.string().min(1).max(80), response: z.unknown() }).strict();
const controlBody = z.object({ action: z.enum(['PAUSE', 'RESUME', 'REVEAL', 'NEXT', 'END']), questionIndex: z.number().int().min(0).optional() }).strict();

export async function classroomGamePlayRoutes(app: FastifyInstance) {
  async function run(id: string, actor: { id: string; role: string }) {
    const assignment = await prisma.teacherGameAssignment.findUnique({ where: { id }, include: { session: { include: { teacher: { include: { user: { select: { name: true, avatarUrl: true } } } } } }, game: { include: { world: true } } } });
    if (!assignment || !assignment.mode.startsWith('CLASSROOM') || !assignment.launchedAt || !assignment.versionId) throw httpError(404, 'Classroom game not found');
    if (actor.role === 'TEACHER') {
      if (assignment.session.teacher.userId !== actor.id) throw httpError(403, 'Assigned teacher required');
    } else if (actor.role === 'STUDENT') {
      if (!(await canReadClassroom(actor as Parameters<typeof canReadClassroom>[0], assignment.session.courseId))) throw httpError(403, 'Classroom access required');
      const student = await prisma.studentProfile.findUnique({ where: { userId: actor.id }, select: { id: true, level: true } });
      if (!student || !assignment.game.world.allowedLevels.includes(student.level) || (assignment.session.individualStudentId && assignment.session.individualStudentId !== student.id)) throw httpError(403, 'Game access denied');
    } else throw httpError(403, 'Classroom participant required');
    const version = await prisma.educationalGameVersion.findUniqueOrThrow({ where: { id: assignment.versionId } });
    const content = parseGameContent(version.content, assignment.game.type);
    return { assignment, version, content };
  }
  async function studentProfile(userId: string) {
    return prisma.studentProfile.findUniqueOrThrow({ where: { userId }, select: { id: true } });
  }
  const answerCount = async (tx: Prisma.TransactionClient, attemptId: string, memory: boolean) => tx.educationalGameAnswer.count({ where: { attemptId, ...(memory ? { correct: true } : {}) } });

  app.get<{ Params: { id: string } }>('/games/run/:id', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = params.parse(request.params);
    const { assignment, content } = await run(id, request.user);
    const group = assignment.mode === 'CLASSROOM_GROUP';
    const ended = assignment.endedAt !== null || assignment.session.status !== 'LIVE';
    if (request.user.role === 'STUDENT') {
      const student = await studentProfile(request.user.id);
      const attempt = await prisma.educationalGameAttempt.findUnique({ where: { classroomAssignmentId_studentId_attemptNo: { attemptNo:1, classroomAssignmentId: id, studentId: student.id } }, include: { answers: true } });
      const message = await prisma.studentNotification.findFirst({ where: { studentId: student.id, title: 'رسالة من معلمك أثناء اللعبة', href: `/classroom/${assignment.session.courseId}`, createdAt: { gte: assignment.launchedAt! } }, orderBy: { createdAt: 'desc' }, select: { id: true, body: true } });
      const nextIndex = attempt ? content.items.findIndex(item => {
        const answers = attempt.answers.filter(answer => answer.itemId === item.id || answer.itemId.startsWith(`${item.id}:`));
        return answers.filter(answer => content.type !== 'MEMORY_MATCHING' || answer.correct).length < ('pairs' in item ? item.pairs.length : 1);
      }) : 0;
      const currentIndex = group ? assignment.questionIndex : Math.min(content.items.length - 1, nextIndex < 0 ? content.items.length - 1 : nextIndex);
      const presentation = attempt ? parsePresentation(attempt.presentation) : group ? parsePresentation(assignment.presentation) : null;
      const matchedTokens = new Set<string>(attempt?.answers.filter(answer => answer.correct).flatMap(answer => { const response = answer.response as { wordToken?: string; imageToken?: string }; return [response.wordToken, response.imageToken].filter((token): token is string => !!token) }) ?? []);
      const shown = presentation ? presentGame(content, presentation, matchedTokens).items : [];
      const revealed = group && !!assignment.revealedAt;
      const concealed = group && !revealed && !ended;
      const item = shown[currentIndex] ?? null;
      const correctToken = revealed && item && 'options' in content.items[currentIndex] && 'options' in item && item.options
        ? item.options.find(option => presentation?.items[content.items[currentIndex].id]?.kind === 'choice' && (presentation.items[content.items[currentIndex].id] as { options: { optionId: string; token: string }[] }).options.some(row => row.token === option.token && row.optionId === (content.items[currentIndex] as { answerId: string }).answerId))?.token ?? null : null;
      const visibleScore = concealed ? attempt?.answers.filter(answer => answer.itemId !== content.items[currentIndex]?.id && !answer.itemId.startsWith(`${content.items[currentIndex]?.id}:`)).reduce((sum, answer) => sum + answer.points, 0) ?? 0 : attempt?.score ?? 0;
      return { data: { id, mode: assignment.mode, title: assignment.game.title, gameType: content.type, teacher: assignment.session.teacher.user, ended, paused: !!assignment.pausedAt, revealed, questionIndex: currentIndex, totalQuestions: content.items.length, attemptId: attempt?.id ?? null, status: attempt?.status ?? null, score: visibleScore, maxScore: attempt?.maxScore ?? maxGameScore(content), earned: attempt ? { xp: attempt.earnedXp, coins: attempt.earnedCoins, coursePoints: attempt.earnedCoursePoints } : null, item, answers: attempt?.answers.filter(answer => !group || answer.itemId === content.items[currentIndex]?.id || answer.itemId.startsWith(`${content.items[currentIndex]?.id}:`)).map(answer => ({ itemId: answer.itemId, response: answer.response, correct: concealed ? null : answer.correct, points: concealed ? null : answer.points })) ?? [], correctToken, message } };
    }
    const roster = await prisma.enrollment.findMany({ where: { courseId: assignment.session.courseId, ...entitled(), ...(assignment.session.individualStudentId ? { studentId: assignment.session.individualStudentId } : {}) }, select: { student: { select: { id: true, user: { select: { name: true, avatarUrl: true } } } } } });
    const attempts = await prisma.educationalGameAttempt.findMany({ where: { classroomAssignmentId: id }, include: { answers: true } });
    const presentation = group && assignment.presentation ? parsePresentation(assignment.presentation) : null;
    const item = presentation ? presentGame(content, presentation).items[assignment.questionIndex] ?? null : null;
    const authored = content.items[assignment.questionIndex];
    const authoredView = authored && presentation?.items[authored.id];
    const correctToken = authored && 'answerId' in authored && authoredView?.kind === 'choice' ? authoredView.options.find(option => option.optionId === authored.answerId)?.token ?? null : null;
    const students = roster.map(row => {
      const attempt = attempts.find(candidate => candidate.studentId === row.student.id);
      return { studentId: row.student.id, name: row.student.user.name, avatarUrl: row.student.user.avatarUrl, status: attempt?.status ?? 'NOT_STARTED', score: attempt?.score ?? 0, maxScore: attempt?.maxScore ?? maxGameScore(content), answered: attempt?.answers.length ?? 0, currentAnswer: attempt?.answers.find(answer => answer.itemId === content.items[assignment.questionIndex]?.id)?.response ?? null, earned: attempt ? { xp: attempt.earnedXp, coins: attempt.earnedCoins, coursePoints: attempt.earnedCoursePoints } : null };
    });
    return { data: { id, mode: assignment.mode, title: assignment.game.title, gameType: content.type, ended, paused: !!assignment.pausedAt, revealed: !!assignment.revealedAt, questionIndex: assignment.questionIndex, totalQuestions: content.items.length, item, correctToken, students } };
  });

  app.post<{ Params: { id: string } }>('/games/run/:id/join', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') throw httpError(403, 'Student access required');
    const { id } = params.parse(request.params);
    const { assignment, content } = await run(id, request.user);
    if (assignment.endedAt || assignment.session.status !== 'LIVE') throw httpError(409, 'Game has ended');
    const student = await studentProfile(request.user.id);
    const attempt = await prisma.$transaction(async tx => {
      await lockCourse(tx, assignment.session.courseId);
      const current = await tx.teacherGameAssignment.findUniqueOrThrow({ where: { id } });
      if (current.endedAt) throw httpError(409, 'Game has ended');
      const existing = await tx.educationalGameAttempt.findUnique({ where: { classroomAssignmentId_studentId_attemptNo: { attemptNo:1, classroomAssignmentId: id, studentId: student.id } } });
      if (existing) return existing;
      return tx.educationalGameAttempt.create({ data: { studentId: student.id, courseId: assignment.session.courseId, versionId: assignment.versionId!, classroomAssignmentId: id, maxScore: maxGameScore(content), presentation: (assignment.mode === 'CLASSROOM_GROUP' ? parsePresentation(current.presentation) : createPresentation(content)) as unknown as Prisma.InputJsonValue } });
    });
    return reply.code(200).send({ data: { attemptId: attempt.id, status: attempt.status } });
  });

  app.post<{ Params: { id: string } }>('/games/run/:id/flip', { preHandler: [app.authenticate] }, async (request) => {
    if (request.user.role !== 'STUDENT') throw httpError(403, 'Student access required');
    const { id } = params.parse(request.params);
    const { assignment, content } = await run(id, request.user);
    const { itemId, token } = z.object({ itemId: z.string(), token: z.string().uuid() }).strict().parse(request.body);
    const student = await studentProfile(request.user.id);
    return prisma.$transaction(async tx => {
      await lockCourse(tx, assignment.session.courseId);
      const current = await tx.teacherGameAssignment.findUniqueOrThrow({ where: { id } });
      if (current.endedAt || current.pausedAt || current.revealedAt || current.sessionId !== assignment.sessionId || (current.mode === 'CLASSROOM_GROUP' && content.items[current.questionIndex]?.id !== itemId)) throw httpError(409, 'Question unavailable');
      const attempt = await tx.educationalGameAttempt.findUniqueOrThrow({ where: { classroomAssignmentId_studentId_attemptNo: { attemptNo:1, classroomAssignmentId: id, studentId: student.id } } });
      if (attempt.status !== 'IN_PROGRESS') throw httpError(409, 'Attempt completed');
      let result: ReturnType<typeof revealMemoryCard>;
      try { result = revealMemoryCard(content, parsePresentation(attempt.presentation), itemId, token); }
      catch { throw httpError(400, 'Invalid card'); }
      await tx.educationalGameAttempt.update({ where: { id: attempt.id }, data: { presentation: result.presentation as unknown as Prisma.InputJsonValue } });
      return { data: { card: result.card, openTokens: result.openTokens } };
    });
  });

  app.post<{ Params: { id: string } }>('/games/run/:id/answers', { preHandler: [app.authenticate] }, async (request) => {
    if (request.user.role !== 'STUDENT') throw httpError(403, 'Student access required');
    const { id } = params.parse(request.params);
    const { assignment, content } = await run(id, request.user);
    const body = answerBody.parse(request.body);
    const student = await studentProfile(request.user.id);
    return prisma.$transaction(async tx => {
      await lockCourse(tx, assignment.session.courseId);
      const current = await tx.teacherGameAssignment.findUniqueOrThrow({ where: { id } });
      if (current.endedAt || current.pausedAt || current.revealedAt || (current.mode === 'CLASSROOM_GROUP' && content.items[current.questionIndex]?.id !== body.itemId)) throw httpError(409, 'Question unavailable');
      const attempt = await tx.educationalGameAttempt.findUniqueOrThrow({ where: { classroomAssignmentId_studentId_attemptNo: { attemptNo:1, classroomAssignmentId: id, studentId: student.id } } });
      if (attempt.status !== 'IN_PROGRESS') throw httpError(409, 'Attempt completed');
      let evaluation: ReturnType<typeof validatePresentedAnswer>;
      try { evaluation = validatePresentedAnswer(content, parsePresentation(attempt.presentation), body.itemId, body.response); }
      catch { throw httpError(400, 'Invalid answer choice'); }
      const inserted = await tx.educationalGameAnswer.createMany({ data: { attemptId: attempt.id, itemId: evaluation.answerKey, response: evaluation.response, correct: evaluation.correct, points: evaluation.points }, skipDuplicates: true });
      const saved = inserted.count ? evaluation : await tx.educationalGameAnswer.findUniqueOrThrow({ where: { attemptId_itemId: { attemptId: attempt.id, itemId: evaluation.answerKey } } });
      if (content.type === 'MEMORY_MATCHING') {
        const presentation = parsePresentation(attempt.presentation);
        const view = presentation.items[body.itemId];
        if (view?.kind === 'match') { view.openTokens = []; await tx.educationalGameAttempt.update({ where: { id: attempt.id }, data: { presentation: presentation as unknown as Prisma.InputJsonValue } }); }
      }
      const score = (await tx.educationalGameAnswer.aggregate({ where: { attemptId: attempt.id }, _sum: { points: true } }))._sum.points ?? 0;
      await tx.educationalGameAttempt.update({ where: { id: attempt.id }, data: { score } });
      const answered = await answerCount(tx, attempt.id, content.type === 'MEMORY_MATCHING');
      const completed = current.mode !== 'CLASSROOM_GROUP' && answered >= expectedAnswerCount(content) ? await completeGameAttempt(tx, attempt.id) : null;
      return { data: { itemId: evaluation.answerKey, correct: current.mode === 'CLASSROOM_GROUP' ? null : saved.correct, points: current.mode === 'CLASSROOM_GROUP' ? null : saved.points, score: current.mode === 'CLASSROOM_GROUP' ? null : score, answered, total: expectedAnswerCount(content), status: completed?.status ?? 'IN_PROGRESS', earned: completed ? { xp: completed.earnedXp, coins: completed.earnedCoins, coursePoints: completed.earnedCoursePoints } : null } };
    });
  });

  app.post<{ Params: { id: string } }>('/games/run/:id/control', { preHandler: [app.authenticate] }, async (request) => {
    if (request.user.role !== 'TEACHER') throw httpError(403, 'Assigned teacher required');
    const { id } = params.parse(request.params);
    const { assignment, content } = await run(id, request.user);
    const { action, questionIndex } = controlBody.parse(request.body);
    return prisma.$transaction(async tx => {
      await lockCourse(tx, assignment.session.courseId);
      const current = await tx.teacherGameAssignment.findUniqueOrThrow({ where: { id } });
      if (current.endedAt || assignment.session.status !== 'LIVE') throw httpError(409, 'Game has ended');
      if (['NEXT', 'REVEAL'].includes(action) && questionIndex !== current.questionIndex) throw httpError(409, 'Question changed; refresh before continuing');
      const now = new Date();
      if (action === 'END' || (action === 'NEXT' && current.questionIndex + 1 >= content.items.length)) {
        await finalizeClassroomGames(tx, [id]);
        await tx.teacherGameAssignment.update({ where: { id }, data: { endedAt: now } });
      } else if (action === 'PAUSE') await tx.teacherGameAssignment.update({ where: { id }, data: { pausedAt: now } });
      else if (action === 'RESUME') await tx.teacherGameAssignment.update({ where: { id }, data: { pausedAt: null } });
      else if (action === 'REVEAL') await tx.teacherGameAssignment.update({ where: { id }, data: { revealedAt: now } });
      else if (action === 'NEXT') await tx.teacherGameAssignment.update({ where: { id }, data: { questionIndex: { increment: 1 }, revealedAt: null } });
      await audit(tx, request.user.id, `CLASSROOM_GAME_${action}`, id, { sessionId: assignment.sessionId });
      return { data: { action, ended: action === 'END' || (action === 'NEXT' && current.questionIndex + 1 >= content.items.length) } };
    });
  });

  app.post<{ Params: { id: string } }>('/games/run/:id/message', { preHandler: [app.authenticate] }, async (request) => {
    if (request.user.role !== 'TEACHER') throw httpError(403, 'Assigned teacher required');
    const { id } = params.parse(request.params);
    const { assignment } = await run(id, request.user);
    if (assignment.endedAt || assignment.session.status !== 'LIVE') throw httpError(409, 'Game has ended');
    const body = z.object({ studentId: z.string().cuid(), message: z.string().trim().min(1).max(200) }).strict().parse(request.body);
    const enrolled = await prisma.enrollment.findFirst({ where: { studentId: body.studentId, courseId: assignment.session.courseId, ...entitled() }, select: { id: true } });
    if (!enrolled || (assignment.session.individualStudentId && assignment.session.individualStudentId !== body.studentId)) throw httpError(403, 'Assigned student required');
    return prisma.$transaction(async tx => {
      await tx.studentNotification.create({ data: { studentId: body.studentId, title: 'رسالة من معلمك أثناء اللعبة', body: body.message, href: `/classroom/${assignment.session.courseId}` } });
      await audit(tx, request.user.id, 'CLASSROOM_GAME_MESSAGE', id, { studentId: body.studentId });
      return { data: { sent: true } };
    });
  });
}
