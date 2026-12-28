import {forSession} from '../lib/communication';
import { academicRoutes } from './academic';
export { eligible } from '../lib/academic';
import { availability, checkAttempt, eligible } from '../lib/academic';
import { audit } from '../lib/academy-operations';
import { deadlineFields, deadlineUpdate } from '../lib/deadline';
import { canParticipate, homeworkTerm } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import type { Prisma, HomeworkSubmission } from '@prisma/client';
import { z } from 'zod';
import { queueFamilyNotification } from '../lib/notifications';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { lockCourse } from '../lib/enrollment';

const questionDefinition = z
  .object({
    id: z.string().uuid(),
    text: z.string().trim().min(2).max(2000),
    type: z.enum(['MCQ', 'TRUE_FALSE', 'MATCHING', 'ORDERING', 'AUDIO']),
    maxSeconds: z.number().int().min(10).max(120).optional(),
    points: z.number().int().min(1).max(100),
    options: z.array(z.string().trim().min(1).max(300)).min(2).max(8).optional(),
    optionImages: z
      .record(z.string(), z.string().url().startsWith('https://').max(2048))
      .optional(),
    correctAnswer: z.string().trim().max(300).optional(),
    correctOrder: z.array(z.string().trim().min(1).max(300)).min(2).max(8).optional(),
    pairs: z
      .array(
        z.object({
          left: z.string().trim().min(1).max(300),
          right: z.string().trim().min(1).max(300),
          rightImageUrl: z.string().url().startsWith('https://').max(2048).optional(),
        })
      )
      .min(2)
      .max(8)
      .optional(),
  })
  .superRefine((q, ctx) => {
    let valid = false;
    if (q.type === 'AUDIO') valid = true;
    else if (q.type === 'ORDERING')
      valid =
        !!q.options &&
        !!q.correctOrder &&
        q.options.length === q.correctOrder.length &&
        new Set(q.options).size === q.options.length &&
        q.correctOrder.every((word) => q.options!.includes(word));
    else if (q.type === 'MATCHING')
      valid =
        !!q.pairs &&
        new Set(q.pairs.map((p) => p.left)).size === q.pairs.length &&
        new Set(q.pairs.map((p) => p.right)).size === q.pairs.length;
    else if (q.type === 'TRUE_FALSE') valid = ['true', 'false'].includes(q.correctAnswer ?? '');
    else
      valid =
        !!q.options &&
        new Set(q.options).size === q.options.length &&
        q.options.includes(q.correctAnswer ?? '');
    if (!valid)
      ctx.addIssue({
        code: 'custom',
        message: 'راجع الخيارات والإجابة الصحيحة؛ عناصر التوصيل والخيارات يجب أن تكون مختلفة',
      });
  });
// A question type validates only its own fields, even when an editor switches types.
export const question = z.preprocess((value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const input = { ...(value as Record<string, unknown>) };
  if (input.type !== 'MCQ' && input.type !== 'ORDERING') delete input.options;
  if (input.type !== 'MCQ') delete input.optionImages;
  if (input.type !== 'MATCHING') delete input.pairs;
  if (input.type !== 'ORDERING') delete input.correctOrder;
  if (input.type === 'MATCHING' || input.type === 'ORDERING' || input.type === 'AUDIO')
    delete input.correctAnswer;
  return input;
}, questionDefinition);
const definition = z.object({
  title: z.string().trim().min(2).max(200),
  ...deadlineFields,
  dueAt: z.string().datetime().nullable().optional(),
  version: z.number().int().min(0),
  questions: z
    .array(question)
    .min(1)
    .max(30)
    .refine((q) => new Set(q.map((v) => v.id)).size === q.length, 'لا تكرر معرف السؤال'),
});
type Question = z.infer<typeof question>;
type Answers = Record<string, string | string[]>;
function questionsForStudent(questions: Question[]) {
  return questions.map((q) => ({
    id: q.id,
    text: q.text,
    type: q.type,
    points: q.points,
    ...(q.type === 'AUDIO' ? { maxSeconds: q.maxSeconds ?? 60 } : {}),
    ...(q.type === 'MATCHING'
      ? {
          left: q.pairs!.map((p) => p.left),
          options: q.pairs!.map((p) => p.right).sort(),
          optionImages: Object.fromEntries(
            q.pairs!.filter((p) => p.rightImageUrl).map((p) => [p.right, p.rightImageUrl])
          ),
        }
      : {
          options: q.type === 'TRUE_FALSE' ? ['true', 'false'] : q.options,
          ...(q.type === 'MCQ' ? { optionImages: q.optionImages } : {}),
        }),
  }));
}
function score(questions: Question[], answers: Answers) {
  if (
    Object.keys(answers).length !== questions.length ||
    Object.keys(answers).some((id) => !questions.some((q) => q.id === id))
  )
    throw httpError(400, 'أجب عن أسئلة هذا الواجب فقط، وعنها كلها');
  return Object.fromEntries(
    questions.map((q) => {
      const value = answers[q.id];
      let correct = false;
      if (q.type === 'AUDIO') {
        if (typeof value !== 'string' || !z.string().uuid().safeParse(value).success)
          throw httpError(400, 'احفظ التسجيل الصوتي لكل سؤال قبل التسليم');
      } else if (q.type === 'ORDERING') {
        if (
          !Array.isArray(value) ||
          value.length !== q.options!.length ||
          new Set(value).size !== value.length ||
          value.some((word) => !q.options!.includes(word))
        )
          throw httpError(400, 'رتب كلمات السؤال المعروضة كلها');
        correct = q.correctOrder!.every((word, i) => value[i] === word);
      } else if (q.type === 'MATCHING') {
        if (
          !Array.isArray(value) ||
          value.length !== q.pairs!.length ||
          new Set(value).size !== value.length ||
          value.some((v) => !q.pairs!.some((p) => p.right === v))
        )
          throw httpError(400, 'صل كل عنصر بإجابة مختلفة من القائمة');
        correct = q.pairs!.every((p, i) => p.right === value[i]);
      } else {
        const options = q.type === 'TRUE_FALSE' ? ['true', 'false'] : q.options!;
        if (typeof value !== 'string' || !options.includes(value))
          throw httpError(400, 'اختر إجابة صحيحة من الخيارات');
        correct = value === q.correctAnswer;
      }
      return [q.id, correct ? q.points : 0];
    })
  );
}
function publicSubmission(s: HomeworkSubmission | null) {
  if (!s) return null;
  return {
    id: s.id,
    studentId: s.studentId,
    attemptNo: s.attemptNo,
    accepted: s.accepted && !!s.publishedAt,
    submittedAt: s.submittedAt,
    late: s.late,
    submissionDeadline: s.submissionDeadline,
    publishedAt: s.publishedAt,
    answers: s.answers,
    ...(s.publishedAt ? { grades: s.grades, feedback: s.feedback } : {}),
  };
}
const include = {
  homework: true,
  course: { select: { title: true, timeZone: true } },
  teacher: { select: { user: { select: { name: true, avatarUrl: true } } } },
  materials: { where: { type: 'IMAGE' as const }, select: { title: true, contentUrl: true } },
} as const;
export async function homeworkRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  academicRoutes(app);
  app.get('/', async (request) => {
    const actor = request.user;
    if (actor.role === 'ADMIN') throw httpError(403, 'افتح واجب الحصة من صفحة الإدارة');
    if (actor.role === 'PARENT') {
      const children = await prisma.studentProfile.findMany({
        where: { parent: { userId: actor.id } },
        select: { id: true, user: { select: { name: true } } },
      });
      const childIds = children.map((child) => child.id);
      const sessions = await prisma.classSession.findMany({
        where: {
          status: 'COMPLETED',
          homework: { is: { publishedAt: { not: null } } },
          AND: [{ OR: [{ individualStudentId: null }, { individualStudentId: { in: childIds } }] }],
          OR: [
            { reports: { some: { studentId: { in: childIds } } } },
            { attendance: { some: { studentId: { in: childIds } } } },
            {
              course: { enrollments: { some: { studentId: { in: childIds }, status: 'ACTIVE' } } },
            },
          ],
        },
        include: {
          ...include,
          reports: { where: { studentId: { in: childIds } }, select: { studentId: true } },
          attendance: { where: { studentId: { in: childIds } }, select: { studentId: true } },
          course: {
            select: {
              title: true,
              enrollments: {
                where: { studentId: { in: childIds }, status: 'ACTIVE' },
                select: { studentId: true, enrolledAt: true },
              },
            },
          },
          homework: {
            include: {
              permissions: { where: { studentId: { in: childIds } } },
              submissions: {
                where: { studentId: { in: childIds } },
                orderBy: { attemptNo: 'asc' },
              },
            },
          },
        },
        orderBy: { scheduledAt: 'desc' },
        take: 100,
      });
      return {
        data: sessions.flatMap((session) =>
          children.flatMap((child) => {
            if (session.individualStudentId && session.individualStudentId !== child.id) return [];
            const eligibleChild =
              session.reports.some((r) => r.studentId === child.id) ||
              session.attendance.some((a) => a.studentId === child.id) ||
              session.course.enrollments.some(
                (e) => e.studentId === child.id && e.enrolledAt <= session.scheduledAt
              );
            if (!eligibleChild) return [];
            const submission =
              session.homework!.submissions.find((s) => s.studentId === child.id && s.accepted) ??
              null;
            return [
              {
                history: session
                  .homework!.submissions.filter((s) => s.studentId === child.id)
                  .map((s) => ({
                    attemptNo: s.attemptNo,
                    late: s.late,
                    ...(s.publishedAt
                      ? { grades: s.grades, accepted: s.accepted, feedback: s.feedback }
                      : {}),
                  })),
                ...publicSubmission(submission),
                ...availability(
                  session.homework!,
                  session.homework!.permissions.find((p) => p.studentId === child.id) ?? null
                ),
                id: submission?.id ?? `${session.id}:${child.id}`,
                title: session.homework!.title,
                sessionTitle: session.title,
                courseTitle: session.course.title,
                studentName: child.user.name,
                status: !submission
                  ? 'NOT_SUBMITTED'
                  : submission.publishedAt
                    ? 'GRADED'
                    : 'PENDING',
                ...(submission?.publishedAt
                  ? {
                      audioAnswers: (session.homework!.questions as Question[])
                        .filter((q) => q.type === 'AUDIO')
                        .map((q) => (submission.answers as Answers)[q.id]),
                    }
                  : {}),
                maxPoints: (session.homework!.questions as Question[]).reduce(
                  (sum, q) => sum + q.points,
                  0
                ),
              },
            ];
          })
        ),
      };
    }
    const sessions = await prisma.classSession.findMany({
      where: {
        status: 'COMPLETED',
        homework:
          actor.role === 'TEACHER' ? { isNot: null } : { is: { publishedAt: { not: null } } },
        ...(actor.role === 'STUDENT'
          ? {
              AND: [
                {
                  OR: [{ individualStudentId: null }, { individualStudent: { userId: actor.id } }],
                },
              ],
            }
          : {}),
        ...(actor.role === 'TEACHER'
          ? { teacher: { userId: actor.id } }
          : {
              OR: [
                { reports: { some: { student: { userId: actor.id } } } },
                { attendance: { some: { student: { userId: actor.id } } } },
                {
                  course: {
                    enrollments: { some: { student: { userId: actor.id }, status: 'ACTIVE' } },
                  },
                },
              ],
            }),
      },
      include,
      orderBy: { scheduledAt: 'desc' },
      take: 100,
    });
    const student =
      actor.role === 'STUDENT'
        ? await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actor.id } })
        : null;
    const data: {
      id: string;
      title: string;
      sessionTitle: string;
      courseTitle: string;
      scheduledAt: Date;
      courseId: string;
      teacherName: string;
      teacherAvatarUrl: string | null;
      questionCount: number;
      questionTypes: string[];
      version: number;
      dueAt: Date | null;
      deadlineZone: string | null;
      deadlineMode: string | null;
      latePolicy: string;
      feedback?: string | null;
      grades?: Prisma.JsonValue;
      submissions: number;
      pending: number;
      status: string;
    }[] = [];
    for (const session of sessions) {
      if (student && !(await eligible(prisma, student.id, session))) continue;
      const submissions = await prisma.homeworkSubmission.findMany({
        where: {
          sessionId: session.id,
          ...(student ? { studentId: student.id, accepted: true } : {}),
        },
        select: { id: true, publishedAt: true, feedback: true, grades: true },
      });
      if (
        student &&
        !submissions.length &&
        !(await homeworkTerm(prisma, student.id, session.courseId))
      )
        continue;
      data.push({
        id: session.id,
        title: session.homework!.title,
        sessionTitle: session.title,
        courseTitle: session.course.title,
        scheduledAt: session.scheduledAt,
        courseId: session.courseId,
        teacherName: session.teacher.user.name,
        teacherAvatarUrl: session.teacher.user.avatarUrl,
        questionCount: (session.homework!.questions as Question[]).length,
        questionTypes: [...new Set((session.homework!.questions as Question[]).map((q) => q.type))],
        version: session.homework!.version,
        ...availability(
          session.homework!,
          student
            ? await prisma.academicPermission.findFirst({
                where: { sessionId: session.id, studentId: student.id },
              })
            : null
        ),
        ...(student && submissions[0]?.publishedAt
          ? { feedback: submissions[0].feedback, grades: submissions[0].grades }
          : {}),
        submissions: submissions.length,
        pending: submissions.filter((s) => !s.publishedAt).length,
        status: !submissions.length
          ? 'NOT_SUBMITTED'
          : submissions.every((s) => s.publishedAt)
            ? 'GRADED'
            : 'PENDING',
      });
    }
    return { data };
  });
  app.get<{ Params: { id: string } }>('/:id', async (request) => {
    const actor = request.user;
    const session = await prisma.classSession.findUnique({
      where: { id: request.params.id },
      include,
    });
    if (!session) throw httpError(404, 'الحصة غير موجودة');
    const hw = session.homework;
    if (actor.role === 'ADMIN') return { data: { session, homework: hw } };
    if (actor.role === 'TEACHER') {
      if (
        !(await prisma.teacherProfile.findFirst({
          where: { id: session.teacherId, userId: actor.id },
        }))
      )
        throw httpError(404, 'الحصة غير موجودة');
      const submissions = await prisma.homeworkSubmission.findMany({
        where: { sessionId: session.id },
        include: { student: { select: { user: { select: { name: true } } } } },
        orderBy: { submittedAt: 'asc' },
      });
      return {
        data: {
          session,
          homework: hw,
          submissions: submissions.map(({ student, ...s }) => ({
            ...s,
            studentName: student.user.name,
          })),
        },
      };
    }
    if (actor.role !== 'STUDENT') throw httpError(403, 'هذه الصفحة لحل الطالب وتصحيح المعلم');
    const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actor.id } });
    if (!(await eligible(prisma, student.id, session)))
      throw httpError(403, 'هذا الواجب ليس من حصصك');
    if (session.status !== 'COMPLETED')
      throw httpError(409, 'الواجب يفتح بعد انتهاء الحصة. أعد المحاولة بعد قليل');
    if (!hw?.publishedAt) throw httpError(404, 'لم يُنشر واجب لهذه الحصة');
    const where = { sessionId: session.id, studentId: student.id };
    const history = await prisma.homeworkSubmission.findMany({
      where,
      orderBy: { attemptNo: 'asc' },
    });
    const submission = history.find((a) => a.accepted) ?? null;
    const timing = availability(hw, await prisma.academicPermission.findFirst({ where }));
    if (history.length && !(await canParticipate(prisma, student.id, session.courseId)))
      timing.allowedThrough = 1;
    if (!submission && !(await homeworkTerm(prisma, student.id, session.courseId)))
      throw httpError(403, 'Subscription expired');
    // Never expose session.homework or correct answers to students.
    return {
      data: {
        session: { id: session.id, title: session.title, course: session.course },
        homework: {
          title: hw.title,
          instructions: hw.instructions,
          version: hw.version,
          questions: questionsForStudent(hw.questions as Question[]),
        },
        submission: publicSubmission(submission),
        timing,
        history: history.map(publicSubmission),
      },
    };
  });
  app.put<{ Params: { id: string } }>('/:id', async (request) => {
    if (request.user.role !== 'ADMIN') throw httpError(403, 'إعداد الواجب من صلاحيات الإدارة فقط');
    const body = definition.parse(request.body);
    const original = await prisma.classSession.findUnique({ where: { id: request.params.id } });
    if (!original) throw httpError(404, 'الحصة غير موجودة');
    const hw = await prisma.$transaction(async (tx) => {
      await lockCourse(tx, original.courseId);
      const session = await tx.classSession.findUniqueOrThrow({
        where: { id: original.id },
        include: { homework: true },
      });
      if (session.status !== 'SCHEDULED')
        throw httpError(409, 'جهز الواجب قبل بداية الحصة؛ بعدها يُحفظ في السجل');
      if ((session.homework?.version ?? 0) !== body.version)
        throw httpError(409, 'الواجب تغير في صفحة أخرى. أعد تحميله');
      const imageUrls = new Set(
        (
          await tx.sessionMaterial.findMany({
            where: { sessionId: session.id, type: 'IMAGE' },
            select: { contentUrl: true },
          })
        ).map((material) => material.contentUrl)
      );
      if (
        body.questions.some(
          (q) =>
            (q.type === 'MATCHING' &&
              q.pairs?.some((pair) => pair.rightImageUrl && !imageUrls.has(pair.rightImageUrl))) ||
            (q.type === 'MCQ' &&
              Object.entries(q.optionImages ?? {}).some(
                ([option, url]) => !q.options?.includes(option) || !imageUrls.has(url)
              ))
        )
      )
        throw httpError(400, 'اختر صور التوصيل من المواد المخصصة لهذه الحصة');
      const timing = await deadlineUpdate(tx, body);
      const saved=await tx.sessionHomework.upsert({
        where: { sessionId: session.id },
        create: {
          sessionId: session.id,
          title: body.title,
          ...timing,
          questions: body.questions,
        },
        update: {
          title: body.title,
          ...timing,
          questions: body.questions,
          version: { increment: 1 },
        },
      });
      if(saved.publishedAt&&session.homework?.publishedAt&&saved.dueAt?.getTime()!==session.homework.dueAt?.getTime())
        await forSession(tx,saved.sessionId,'DEADLINE',{date:saved.dueAt?.toISOString(),revision:String(saved.version)});
      return saved;
    });
    return { data: hw };
  });
  app.post<{ Params: { id: string } }>('/:id/submit', async (request) => {
    if (request.user.role !== 'STUDENT') throw httpError(403, 'التسليم من حساب الطالب فقط');
    const body = z
      .object({
        version: z.number().int().min(1),
        attemptNo: z.number().int().positive().default(1),
        answers: z
          .record(z.string(), z.union([z.string().max(300), z.array(z.string().max(300)).max(8)]))
          .refine((v) => Object.keys(v).length <= 30),
      })
      .parse(request.body);
    const student = await prisma.studentProfile.findUniqueOrThrow({
      where: { userId: request.user.id },
    });
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "sessionId" FROM "SessionHomework" WHERE "sessionId" = ${request.params.id} FOR UPDATE`;
      const session = await tx.classSession.findUnique({
        where: { id: request.params.id },
        include: { homework: true },
      });
      if (!session?.homework?.publishedAt || session.status !== 'COMPLETED')
        throw httpError(409, 'الواجب متاح بعد انتهاء الحصة فقط');
      if (
        !(await homeworkTerm(tx, student.id, session.courseId)) ||
        !(await eligible(tx, student.id, session))
      )
        throw httpError(403, 'هذا الواجب ليس من حصصك');
      if (body.version !== session.homework.version)
        throw httpError(409, 'حدّث الواجب قبل التسليم');
      const grades = score(session.homework.questions as Question[], body.answers);
      for (const q of session.homework.questions as Question[]) {
        if (q.type !== 'AUDIO') continue;
        const audio = await tx.homeworkAudio.findFirst({
          where: {
            id: body.answers[q.id] as string,
            sessionId: session.id,
            studentId: student.id,
            questionId: q.id,
            attemptNo: body.attemptNo,
          },
        });
        if (!audio) throw httpError(400, 'سجل السؤال الصوتي من حسابك لهذه الحصة أولًا');
      }
      const existing = await tx.homeworkSubmission.findUnique({
        where: {
          sessionId_studentId_attemptNo: {
            sessionId: session.id,
            studentId: student.id,
            attemptNo: body.attemptNo,
          },
        },
      });
      if (existing) {
        const old = existing.answers as Answers;
        if (
          Object.keys(old).some(
            (id) => JSON.stringify(old[id]) !== JSON.stringify(body.answers[id])
          )
        )
          throw httpError(409, 'سبق تسليم هذا الواجب. إجاباتك محفوظة ولا يمكن تغييرها');
        return existing;
      }
      const submittedAt = new Date();
      const attemptNo = body.attemptNo;
      const where = { sessionId: session.id, studentId: student.id };
      if (attemptNo !== 1 + (await tx.homeworkSubmission.count({ where })))
        throw httpError(409, 'Invalid attempt sequence');
      const timing = await checkAttempt(
        tx,
        { sessionId: session.id },
        session.homework,
        student.id,
        session.courseId,
        attemptNo,
        submittedAt
      );
      return tx.homeworkSubmission.create({
        data: {
          sessionId: session.id,
          studentId: student.id,
          answers: body.answers,
          grades,
          submittedAt,
          attemptNo,
          accepted: attemptNo === 1,
          ...timing,
        },
      });
    });
    return { data: publicSubmission(result) };
  });
  app.put<{ Params: { id: string } }>('/submissions/:id/grade', async (request) => {
    if (request.user.role !== 'TEACHER') throw httpError(403, 'تصحيح الواجب من حساب المعلم فقط');
    const body = z
      .object({
        version: z.number().int().min(1),
        grades: z.record(z.string(), z.number().int().min(0).max(100)),
        feedback: z.string().trim().max(3000),
        publish: z.boolean(),
        revisionReason: z.string().trim().min(1).max(1000).optional(),
        reviewedAudio: z.array(z.string().uuid()).max(30).default([]),
      })
      .parse(request.body);
    const result = await prisma.$transaction(async (tx) => {
      // Serialize selection before locking a particular attempt. Two teachers' tabs
      // can otherwise lock different attempts and then wait on each other's rows.
      await tx.$queryRaw`SELECT h."sessionId" FROM "SessionHomework" h JOIN "HomeworkSubmission" s ON h."sessionId"=s."sessionId" WHERE s.id=${request.params.id} FOR UPDATE OF h`;
      await tx.$queryRaw`SELECT id FROM "HomeworkSubmission" WHERE id = ${request.params.id} FOR UPDATE`;
      const submission = await tx.homeworkSubmission.findUnique({
        where: { id: request.params.id },
        include: { homework: { include: { session: { include: { teacher: true } } } } },
      });
      if (!submission || submission.homework.session.teacher.userId !== request.user.id)
        throw httpError(404, 'التسليم غير موجود');
      if (submission.publishedAt || submission.version !== body.version)
        throw httpError(409, 'التصحيح تغير أو اعتمد بالفعل. حدّث الصفحة');
      const questions = submission.homework.questions as Question[];
      if (
        Object.keys(body.grades).length !== questions.length ||
        questions.some((q) => body.grades[q.id] === undefined || body.grades[q.id] > q.points) ||
        Object.keys(body.grades).some((id) => !questions.some((q) => q.id === id))
      )
        throw httpError(400, 'راجع درجات جميع الأسئلة وحدودها');
      const audioIds = questions.filter((q) => q.type === 'AUDIO').map((q) => q.id);
      if (
        body.reviewedAudio.some((id) => !audioIds.includes(id)) ||
        (body.publish && audioIds.some((id) => !body.reviewedAudio.includes(id)))
      )
        throw httpError(400, 'استمع لكل تسجيل صوتي وحدد درجته وأكد مراجعته قبل اعتماد النتيجة');
      let accepted = submission.accepted;
      if (body.publish) {
        const { sessionId, studentId } = submission;
        const prior = await tx.homeworkSubmission.findFirst({
          where: { sessionId, studentId, accepted: true },
        });
        const total = (v: Record<string, number>) => Object.values(v).reduce((a, b) => a + b, 0);
        accepted =
          !prior?.publishedAt || total(body.grades) > total(prior.grades as Record<string, number>);
        if (accepted && prior && prior.id !== submission.id) {
          if (prior.publishedAt && !body.revisionReason)
            throw httpError(409, 'أدخل سبب تعديل الدرجة / Revision reason required');
          await tx.homeworkSubmission.update({
            where: { id: prior.id },
            data: { accepted: false },
          });
        }
        await audit(tx, request.user.id, 'ACADEMIC_GRADE', sessionId, {
          kind: 'work',
          reason: body.revisionReason ?? 'Highest published total',
          details: {
            studentId,
            attempt: submission.id,
            previous: prior?.publishedAt ? prior.id : null,
            selected: accepted ? submission.id : (prior?.id ?? null),
            total: total(body.grades),
          },
        });
      }
      const graded = await tx.homeworkSubmission.update({
        where: { id: submission.id },
        data: {
          ...(body.publish ? { accepted } : {}),
          grades: body.grades,
          reviewedAudio: body.reviewedAudio,
          feedback: body.feedback,
          version: { increment: 1 },
          ...(body.publish ? { publishedAt: new Date() } : {}),
        },
      });
      if (body.publish) await queueFamilyNotification(tx, 'GRADE', graded.id, graded.studentId);
      return graded;
    });
    return { data: result };
  });
}
