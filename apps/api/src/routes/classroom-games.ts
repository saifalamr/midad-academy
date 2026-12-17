import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { canReadClassroom, httpError } from '../lib/access';
import { lockCourse } from '../lib/enrollment';
import { audit } from '../lib/academy-operations';

const bodySchema = z.object({ courseId: z.string().min(1), gameId: z.string().cuid() });
const courseSchema = z.object({ courseId: z.string().min(1) });

export async function classroomGameRoutes(app: FastifyInstance) {
  app.get<{ Params: { courseId: string } }>('/games/live/:courseId', { preHandler: [app.authenticate] }, async (request) => {
    const { courseId } = courseSchema.parse(request.params);
    if (!['TEACHER', 'STUDENT'].includes(request.user.role) || !(await canReadClassroom(request.user, courseId)))
      throw httpError(403, 'Classroom access required');
    const session = await prisma.classSession.findFirst({ where: { courseId, status: 'LIVE' }, select: { id: true } });
    if (!session) throw httpError(409, 'This class is not live');
    const assignment = await prisma.teacherGameAssignment.findFirst({
      where: { sessionId: session.id, mode: 'CLASSROOM', launchedAt: { not: null }, endedAt: null },
      orderBy: { launchedAt: 'desc' },
      select: { id: true, launchedAt: true, game: { select: { id: true, title: true, description: true, imageUrl: true, type: true, difficulty: true, world: { select: { allowedLevels: true } } } } },
    });
    if (request.user.role === 'STUDENT' && assignment) {
      const student = await prisma.studentProfile.findUnique({ where: { userId: request.user.id }, select: { level: true } });
      if (!student || !assignment.game.world.allowedLevels.includes(student.level)) return { data: null };
    }
    return { data: assignment ? { id: assignment.id, launchedAt: assignment.launchedAt, game: { id: assignment.game.id, title: assignment.game.title, description: assignment.game.description, imageUrl: assignment.game.imageUrl, type: assignment.game.type, difficulty: assignment.game.difficulty } } : null };
  });

  app.post('/games/launch', { preHandler: [app.authenticate] }, async (request) => {
    if (request.user.role !== 'TEACHER') throw httpError(403, 'Assigned teacher required');
    const { courseId, gameId } = bodySchema.parse(request.body);
    const result = await prisma.$transaction(async tx => {
      await lockCourse(tx, courseId);
      const session = await tx.classSession.findFirst({ where: { courseId, status: 'LIVE', teacher: { userId: request.user.id } } });
      if (!session) throw httpError(403, 'Assigned live classroom required');
      const game = await tx.educationalGame.findFirst({
        where: { id: gameId, world: { publishedAt: { not: null }, courses: { some: { courseId } } }, versions: { some: { publishedAt: { not: null } } } },
        select: { id: true, world: { select: { allowedLevels: true } } },
      });
      if (!game) throw httpError(400, 'Select an approved published game for this course');
      const students = await tx.enrollment.findMany({ where: { courseId, status: 'ACTIVE', ...(session.individualStudentId ? { studentId: session.individualStudentId } : {}) }, select: { student: { select: { level: true } } } });
      if (!students.length || students.some(row => !game.world.allowedLevels.includes(row.student.level)))
        throw httpError(400, 'Game level does not match the enrolled classroom students');
      const active = await tx.teacherGameAssignment.findFirst({ where: { sessionId: session.id, mode: 'CLASSROOM', launchedAt: { not: null }, endedAt: null } });
      if (active?.gameId === gameId) return active;
      const now = new Date();
      await tx.teacherGameAssignment.updateMany({ where: { sessionId: session.id, mode: 'CLASSROOM', launchedAt: { not: null }, endedAt: null }, data: { endedAt: now } });
      const assignment = await tx.teacherGameAssignment.findFirst({ where: { sessionId: session.id, gameId, mode: 'CLASSROOM', studentId: session.individualStudentId } });
      const launched = assignment
        ? await tx.teacherGameAssignment.update({ where: { id: assignment.id }, data: { launchedAt: now, endedAt: null } })
        : await tx.teacherGameAssignment.create({ data: { sessionId: session.id, gameId, studentId: session.individualStudentId, mode: 'CLASSROOM', assignedById: request.user.id, launchedAt: now } });
      await audit(tx, request.user.id, 'CLASSROOM_GAME_LAUNCHED', launched.id, { sessionId: session.id, gameId });
      return launched;
    });
    return { data: { id: result.id, gameId: result.gameId, launchedAt: result.launchedAt } };
  });

  app.post('/games/stop', { preHandler: [app.authenticate] }, async (request) => {
    if (request.user.role !== 'TEACHER') throw httpError(403, 'Assigned teacher required');
    const { courseId } = courseSchema.parse(request.body);
    return prisma.$transaction(async tx => {
      await lockCourse(tx, courseId);
      const session = await tx.classSession.findFirst({ where: { courseId, status: 'LIVE', teacher: { userId: request.user.id } }, select: { id: true } });
      if (!session) throw httpError(403, 'Assigned live classroom required');
      const active = await tx.teacherGameAssignment.findMany({ where: { sessionId: session.id, mode: 'CLASSROOM', launchedAt: { not: null }, endedAt: null }, select: { id: true } });
      if (active.length) {
        await tx.teacherGameAssignment.updateMany({ where: { id: { in: active.map(row => row.id) } }, data: { endedAt: new Date() } });
        await audit(tx, request.user.id, 'CLASSROOM_GAME_STOPPED', session.id, { assignmentIds: active.map(row => row.id) });
      }
      return { data: { stopped: active.length } };
    });
  });
}
