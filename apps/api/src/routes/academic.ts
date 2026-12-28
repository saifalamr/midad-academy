import {emit} from '../lib/communication';
import type { AcademicPermission } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { audit } from '../lib/academy-operations';
import { availability, eligible } from '../lib/academic';
import { deadlineFields, deadlineUpdate } from '../lib/deadline';
import { entitled } from '../lib/entitlement';

const params = z.object({ kind: z.enum(['game', 'work']), id: z.string().cuid() });
const change = z
  .object({
    action: z.enum(['EXTEND', 'REOPEN', 'AUTHORIZE', 'REVOKE', 'PUBLISH', 'CONFIGURE']),
    studentId: z.string().cuid().optional(),
    confirmClass: z.literal(true).optional(),
    reason: z.string().trim().min(1).max(1000),
    deadline: deadlineFields.deadline,
    maxAttempts: z.number().int().positive().max(2147483647).optional(),
    latePolicy: deadlineFields.latePolicy,
    feedback: z.string().trim().max(3000).optional(),
    attemptId: z.string().cuid().optional(),
  })
  .strict();
export function academicRoutes(app: FastifyInstance) {
  for (const method of ['GET', 'POST'] as const)
    app.route({
      method,
      url: '/academic/:kind/:id',
      async handler(req) {
        const { kind, id } = params.parse(req.params);
        if (req.user.role !== 'TEACHER') throw httpError(403, 'Teacher only');
        const body = method === 'POST' ? change.parse(req.body) : null;
        return prisma.$transaction(async (tx) => {
          if (kind === 'game')
            await tx.$queryRaw`SELECT id FROM "TeacherGameAssignment" WHERE id=${id} FOR UPDATE`;
          else
            await tx.$queryRaw`SELECT "sessionId" FROM "SessionHomework" WHERE "sessionId"=${id} FOR UPDATE`;
          const game =
            kind === 'game'
              ? await tx.teacherGameAssignment.findFirst({ where: { id, mode: 'HOMEWORK' } })
              : null;
          const row =
            game ??
            (kind === 'work'
              ? await tx.sessionHomework.findUnique({ where: { sessionId: id } })
              : null);
          if (!row) throw httpError(404, 'Assignment unavailable');
          const session = await tx.classSession.findFirst({
            where: { id: row.sessionId, teacher: { userId: req.user.id } },
          });
          if (!session) throw httpError(404, 'Assignment unavailable');
          const key = game ? { assignmentId: id } : { sessionId: id };
          const roster = await tx.enrollment.findMany({
            where: {
              courseId: session.courseId,
              ...entitled(),
              studentId: game?.studentId ?? session.individualStudentId ?? undefined,
              student: { user: { suspendedAt: null } },
            },
            select: { studentId: true, student: { select: { user: { select: { name: true } } } } },
          });
          const students: Array<
            ReturnType<typeof availability> & {
              studentId: string;
              name: string;
              permission: AcademicPermission | null;
            }
          > = [];
          for (const { studentId, student } of roster) {
            if (!game && !(await eligible(tx, studentId, session))) continue;
            const permission = await tx.academicPermission.findFirst({
              where: { ...key, studentId },
            });
            students.push({
              studentId,
              name: student.user.name,
              permission,
              ...availability(row, permission),
            });
          }
          if (!body)
            return {
              data: {
                students,
                maxAttempts: row.maxAttempts,
                latePolicy: row.latePolicy,
                dueAt: row.dueAt,
                deadlineZone: row.deadlineZone,
                deadlineMode: row.deadlineMode,
                assessed: game?.assessed ?? true,
                history: await tx.auditEvent.findMany({
                  where: { targetId: id, action: { startsWith: 'ACADEMIC_' } },
                  orderBy: { createdAt: 'desc' },
                }),
              },
            };
          const { action, studentId, reason, maxAttempts, latePolicy } = body;
          const record = async (details: unknown) =>
            audit(
              tx,
              req.user.id,
              'ACADEMIC_' + action,
              id,
              JSON.parse(JSON.stringify({ reason, kind, details }))
            );
          if (action === 'PUBLISH') {
            if (!game?.assessed || !studentId || !body.attemptId)
              throw httpError(400, 'Select assessed work');
            const attempts = await tx.educationalGameAttempt.findMany({
              where: { classroomAssignmentId: id, studentId, status: 'COMPLETE' },
              orderBy: [{ score: 'desc' }, { attemptNo: 'asc' }],
            });
            const best = attempts[0],
              old = attempts.find((a) => a.accepted);
            if (
              !best ||
              best.id !== body.attemptId ||
              best.publishedAt ||
              attempts.some((a) => a.versionId !== best.versionId || a.maxScore !== best.maxScore)
            )
              throw httpError(409, 'Review the highest compatible result');
            if (old)
              await tx.educationalGameAttempt.update({
                where: { id: old.id },
                data: { accepted: false },
              });
            await tx.educationalGameAttempt.update({
              where: { id: best.id },
              data: { accepted: true, publishedAt: new Date(), academicFeedback: body.feedback },
            });
            await emit(tx,'GAME_GRADE',best.id,{studentId});
            await record({
              studentId,
              previous: old?.id,
              selected: best.id,
              score: best.score,
              version: best.versionId,
            });
          } else if (action === 'CONFIGURE') {
            if (
              !body.confirmClass ||
              studentId ||
              !maxAttempts ||
              !latePolicy ||
              (game && !game.assessed && maxAttempts > 1)
            )
              throw httpError(400, 'Confirm class settings');
            const data = { maxAttempts, latePolicy };
            if (game) await tx.teacherGameAssignment.update({ where: { id }, data });
            else await tx.sessionHomework.update({ where: { sessionId: id }, data });
            await record({
              previous: { maxAttempts: row.maxAttempts, latePolicy: row.latePolicy },
              data,
            });
          } else {
            const selected = students.filter((s) =>
              studentId ? studentId === s.studentId : action !== 'REOPEN' || s.closed
            );
            if (!selected.length || (!studentId && !body.confirmClass))
              throw httpError(400, 'Confirm eligible students');
            const timing = await deadlineUpdate(tx, { deadline: body.deadline });
            const now = new Date();
            for (const s of selected) {
              const before = availability(row, s.permission, now);
              const extension = action === 'EXTEND' || action === 'REOPEN';
              if (
                extension &&
                (!before.dueAt ||
                  !timing.dueAt ||
                  timing.dueAt <= before.dueAt ||
                  timing.dueAt <= now ||
                  (action === 'REOPEN' && !before.closed))
              )
                throw httpError(409, 'Choose a later deadline for eligible work');
              if (
                action === 'AUTHORIZE' &&
                ((game && !game.assessed) ||
                  row.maxAttempts < 2 ||
                  (timing.dueAt && timing.dueAt <= now))
              )
                throw httpError(409, 'Check attempt settings');
              const data = extension
                ? timing
                : {
                    allowedThrough: action === 'REVOKE' ? 1 : row.maxAttempts,
                    expiresAt: timing.dueAt ?? null,
                  };
              const saved = s.permission
                ? await tx.academicPermission.update({ where: { id: s.permission.id }, data })
                : await tx.academicPermission.create({
                    data: { ...key, studentId: s.studentId, ...data },
                  });
              if(action!=='REVOKE')await emit(tx,action,id,{studentId:s.studentId,game:!!game,date:extension?saved.dueAt?.toISOString():undefined,revision:extension?saved.dueAt?.toISOString():String(saved.allowedThrough)});
              await record({
                studentId: s.studentId,
                original: row.dueAt,
                before,
                after: availability(row, saved, now),
                expiresAt: saved.expiresAt,
              });
            }
          }
          return { data: { saved: true } };
        });
      },
    });
}
