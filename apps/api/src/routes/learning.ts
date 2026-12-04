import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { canAccessCourse } from '../lib/access';
import { getLessonAccess } from '../lib/lessonAccess';

const stateSchema = z.object({ completed: z.boolean().optional(), note: z.string().max(5000).optional() }).strict()
  .refine(body => body.completed !== undefined || body.note !== undefined, 'Provide completion or a note');

export async function learningRoutes(app: FastifyInstance) {
  app.get<{ Params: { courseId: string } }>('/courses/:courseId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.status(403).send({ error: 'Only students can access private learning notes' });
    if (!await canAccessCourse(request.user, request.params.courseId)) return reply.status(403).send({ error: 'An active enrollment is required' });
    const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: request.user.id } });
    const states = await prisma.learningState.findMany({ where: { studentId: student.id, content: { courseId: request.params.courseId } }, select: { contentId: true, completedAt: true, note: true, updatedAt: true } });
    return { data: states };
  });

  app.patch<{ Params: { contentId: string } }>('/lessons/:contentId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.status(403).send({ error: 'Only students can update their learning state' });
    const body = stateSchema.parse(request.body);
    const content = await prisma.courseContent.findUnique({ where: { id: request.params.contentId }, select: { courseId: true, quiz: { select: { id: true } } } });
    if (!content || !await canAccessCourse(request.user, content.courseId)) return reply.status(403).send({ error: 'An active enrollment is required' });
    const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: request.user.id } });
    if (!await getLessonAccess(student.id, request.params.contentId)) return reply.status(403).send({ error: 'This lesson is locked' });
    if (body.completed && content.quiz && !await prisma.studentQuizResult.findFirst({ where: { studentId: student.id, quizId: content.quiz.id, passed: true, status: 'COMPLETE' }, select: { id: true } })) return reply.status(409).send({ error: 'Pass the lesson activity before completing this lesson' });
    const state = await prisma.$transaction(async tx => {
      const previous = await tx.learningState.findUnique({ where: { studentId_contentId: { studentId: student.id, contentId: request.params.contentId } } });
      const updated = await tx.learningState.upsert({
        where: { studentId_contentId: { studentId: student.id, contentId: request.params.contentId } },
        create: { studentId: student.id, contentId: request.params.contentId, note: body.note ?? '', completedAt: body.completed ? new Date() : null },
        update: { ...(body.note !== undefined ? { note: body.note } : {}), ...(body.completed !== undefined ? { completedAt: body.completed ? previous?.completedAt ?? new Date() : null } : {}) },
        select: { contentId: true, completedAt: true, note: true, updatedAt: true },
      });
      if (body.completed && !previous?.completedAt) {
        const rule = await tx.rewardRule.findUnique({ where: { event: 'lesson_completed' } });
        if (rule?.enabled && (rule.xp || rule.coins || rule.coursePoints)) {
          const created = await tx.studentRewardEvent.createMany({ data: [{ studentId: student.id, courseId: content.courseId, event: 'lesson_completed', sourceKey: `lesson_completed:${student.id}:${request.params.contentId}`, xp: rule.xp, coins: rule.coins, coursePoints: rule.coursePoints }], skipDuplicates: true });
          if (created.count && rule.xp) await tx.studentProfile.update({ where: { id: student.id }, data: { totalPoints: { increment: rule.xp } } });
        }
      }
      return updated;
    });
    return { data: state };
  });
}
