import { availability } from '../lib/academic';
import { accessState } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

export function matchesHomework(
  link: {
    mode: string;
    studentId: string | null;
    session: { individualStudentId: string | null; courseId: string };
  },
  studentId: string,
  courseId: string
) {
  return (
    link.mode === 'HOMEWORK' &&
    link.session.courseId === courseId &&
    (!link.session.individualStudentId || link.session.individualStudentId === studentId) &&
    (link.studentId === studentId || (!link.studentId && !link.session.individualStudentId))
  );
}

export async function gameHomeworkRoutes(app: FastifyInstance) {
  app.get('/homework', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { role, id } = request.user;
    const { studentId, courseId, sessionId } = z
      .object({
        studentId: z.string().min(1).max(100).optional(),
        courseId: z.string().min(1).max(100).optional(),
        sessionId: z.string().min(1).max(100).optional(),
      })
      .strict()
      .parse(request.query);
    if (!['TEACHER', 'PARENT', 'STUDENT'].includes(role) || (role === 'PARENT' && !studentId))
      return reply.code(403).send({ error: 'Access denied' });
    const studentScope = {
      id: studentId,
      ...(role === 'PARENT'
        ? { parent: { userId: id } }
        : role === 'STUDENT'
          ? { userId: id }
          : {}),
    };
    const roster = { status: 'ACTIVE' as const, student: studentScope };
    const rows = await prisma.teacherGameAssignment.findMany({
      where: {
        mode: 'HOMEWORK',
        session: {
          id: sessionId,
          courseId,
          ...(role === 'TEACHER' ? { teacher: { userId: id } } : {}),
          course: { enrollments: { some: roster } },
        },
      },
      select: {
        id: true,
        studentId: true,
        mode: true,
        assessed: true,
        maxAttempts: true,
        deadlineZone: true,
        deadlineMode: true,
        latePolicy: true,
        dueAt: true,
        permissions: { where: { student: studentScope } },
        gameId: true,
        game: {
          select: {
            title: true,
            world: {
              select: {
                allowedLevels: true,
                publishedAt: true,
                courses: { select: { courseId: true } },
              },
            },
            versions: { where: { stageOnly:false,publishedAt: { not: null } }, select: { id: true } },
          },
        },
        session: {
          select: {
            courseId: true,
            individualStudentId: true,
            title: true,
            course: {
              select: {
                title: true,
                subscriptionEndsAt: true,
                enrollments: {
                  where: roster,
                  select: {
                    status: true,
                    enrolledAt: true,
                    student: {
                      select: { id: true, level: true, user: { select: { name: true } } },
                    },
                  },
                },
              },
            },
          },
        },
        attempts: {
          orderBy: { attemptNo: 'desc' },
          where: { student: studentScope },
          select: {
            id: true,
            studentId: true,
            versionId: true,
            attemptNo: true,
            late: true,
            accepted: true,
            publishedAt: true,
            academicFeedback: true,
            status: true,
            score: true,
            maxScore: true,
            completedAt: true,
            pausedAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return {
      data: rows.flatMap((row) =>
        row.session.course.enrollments.flatMap(({ student, status, enrolledAt }) => {
          if (!matchesHomework(row, student.id, row.session.courseId)) return [];
          const attempt = row.attempts.find((a) => a.studentId === student.id);
          const { world, versions } = row.game;
          if (
            role !== 'TEACHER' &&
            accessState({ status, enrolledAt, course: row.session.course }) !== 'ACTIVE' &&
            attempt?.status !== 'COMPLETE'
          )
            return [];
          const timing = availability(
            row,
            row.permissions.find((p) => p.studentId === student.id) ?? null
          );
          if (accessState({ status, enrolledAt, course: row.session.course }) !== 'ACTIVE')
            timing.allowedThrough = 1;
          const complete = attempt?.status === 'COMPLETE';
          if (
            !complete &&
            (!world.publishedAt ||
              !world.allowedLevels.includes(student.level) ||
              !world.courses.some((link) => link.courseId === row.session.courseId) ||
              !versions.some((v) => !attempt || v.id === attempt.versionId))
          )
            return [];
          return [
            {
              assignmentId: row.id,
              assessed: row.assessed,
              attemptNo: attempt?.attemptNo ?? 0,
              timing,
              history: row.attempts
                .filter((a) => a.studentId === student.id && a.status === 'COMPLETE')
                .map((a) => ({
                  id: a.id,
                  attemptNo: a.attemptNo,
                  score: a.score,
                  maxScore: a.maxScore,
                  late: a.late,
                  accepted: a.accepted,
                  ...(a.publishedAt
                    ? { feedback: a.academicFeedback, publishedAt: a.publishedAt }
                    : {}),
                })),
              gameId: row.gameId,
              title: row.game.title,
              course: row.session.course.title,
              session: row.session.title,
              studentId: student.id,
              studentName: student.user.name,
              attemptId: attempt?.id ?? null,
              status: attempt?.pausedAt ? 'PAUSED' : (attempt?.status ?? 'PENDING'),
              result: complete
                ? {
                    score: attempt.score,
                    maxScore: attempt.maxScore,
                    completedAt: attempt.completedAt,
                  }
                : null,
            },
          ];
        })
      ),
    };
  });
}
