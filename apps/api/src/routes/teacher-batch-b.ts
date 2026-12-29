import {forSession} from '../lib/communication';
import { deadlineFields, deadlineUpdate } from '../lib/deadline';
import { entitled } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { httpError } from '../lib/access';
import { lockCourse } from '../lib/enrollment';
import { question } from './homework';

const id = z.string().cuid();
const materialInput = z.object({
  version: z.number().int().min(0),
  contentIds: z
    .array(id)
    .max(50)
    .refine((value) => new Set(value).size === value.length),
});
const gameInput = z.object({
  ...deadlineFields,assessed:z.boolean().default(false),maxAttempts:z.number().int().positive().max(2147483647).default(1),
  gameId: id,
  mode: z.enum(['CLASSROOM', 'HOMEWORK']),
  studentId: id.nullable().optional(),
});
const homeworkInput = z
  .object({
    version: z.number().int().min(0),
    title: z.string().trim().min(2).max(200),
    instructions: z.string().trim().max(3000).default(''),
    ...deadlineFields,
    dueAt: z.string().datetime().nullable().optional(),
    publish: z.boolean(),
    questions: z.array(question).max(30),
  })
  .refine(
    (value) => new Set(value.questions.map((q) => q.id)).size === value.questions.length,
    'Duplicate question IDs'
  )
  .refine(
    (value) => !value.publish || value.questions.length > 0,
    'Published homework requires a question'
  );

export async function teacherBatchBRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  async function teacherId(user: { id: string; role: string }) {
    if (user.role !== 'TEACHER') throw httpError(403, 'Teacher access required');
    const teacher = await prisma.teacherProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!teacher) throw httpError(404, 'Teacher profile not found');
    return teacher.id;
  }
  async function ownedSession(user: { id: string; role: string }, sessionId: string) {
    const teacher = await teacherId(user);
    const session = await prisma.classSession.findFirst({
      where: { id: id.parse(sessionId), teacherId: teacher },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            level: true,
            timeZone: true,
            enrollments: {
              where: { ...entitled() },
              select: {
                studentId: true,
                student: { select: { level: true, user: { select: { name: true } } } },
              },
            },
          },
        },
        individualStudent: { select: { id: true, user: { select: { name: true } } } },
        materials: { orderBy: { order: 'asc' } },
        teacherGames: {
          include: {
            game: { select: { title: true, imageUrl: true } },
            student: { select: { user: { select: { name: true } } } },
          },
        },
        homework: true,
      },
    });
    if (!session) throw httpError(404, 'Session not found');
    return session;
  }
  app.get('/sessions/:id/prepare', async (request) => {
    const session = await ownedSession(request.user, (request.params as { id: string }).id);
    return { data: session };
  });
  app.get('/library', async (request) => {
    const sessionId = id.parse((request.query as { sessionId: string }).sessionId);
    const session = await ownedSession(request.user, sessionId);
    const content = await prisma.courseContent.findMany({
      where: { courseId: session.courseId, type: { in: ['PDF', 'VIDEO', 'IMAGE'] } },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
    return { data: { session, content } };
  });
  app.put('/sessions/:id/materials', async (request) => {
    const session = await ownedSession(request.user, (request.params as { id: string }).id);
    const body = materialInput.parse(request.body);
    const result = await prisma.$transaction(async (tx) => {
      await lockCourse(tx, session.courseId);
      const current = await tx.classSession.findUniqueOrThrow({ where: { id: session.id } });
      if (current.teacherId !== session.teacherId || current.status !== 'SCHEDULED')
        throw httpError(409, 'Session plan is locked');
      if (current.materialsVersion !== body.version)
        throw httpError(409, 'Session plan changed; reload');
      const content = await tx.courseContent.findMany({
        where: {
          id: { in: body.contentIds },
          courseId: session.courseId,
          type: { in: ['PDF', 'VIDEO', 'IMAGE'] },
        },
      });
      if (content.length !== body.contentIds.length)
        throw httpError(400, 'Only approved course materials can be selected');
      const byId = new Map(content.map((row) => [row.id, row]));
      await tx.sessionMaterial.deleteMany({ where: { sessionId: session.id } });
      await tx.sessionMaterial.createMany({
        data: body.contentIds.map((contentId, order) => {
          const item = byId.get(contentId)!;
          return {
            sessionId: session.id,
            contentId,
            order,
            title: item.title,
            type: item.type,
            contentUrl: item.contentUrl,
            description: item.description,
          };
        }),
      });
      return tx.classSession.update({
        where: { id: session.id },
        data: { materialsVersion: { increment: 1 } },
        include: { materials: { orderBy: { order: 'asc' } } },
      });
    });
    return { data: result };
  });
  app.get('/games', async (request) => {
    const session = await ownedSession(
      request.user,
      id.parse((request.query as { sessionId: string }).sessionId)
    );
    const games = await prisma.educationalGame.findMany({
      where: {
        world: { publishedAt: { not: null }, courses: { some: { courseId: session.courseId } } },
        versions: { some: { stageOnly:false,publishedAt: { not: null } } },
      },
      select: {
        id: true,
        title: true,
        description: true,
        imageUrl: true,
        difficulty: true,
        type: true,
        world: { select: { title: true } },
        versions: {
          where: { stageOnly:false,publishedAt: { not: null } },
          orderBy: { version: 'desc' },
          take: 1,
          select: { version: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return { data: { session, games } };
  });
  app.post('/sessions/:id/games', async (request, reply) => {
    const session = await ownedSession(request.user, (request.params as { id: string }).id);
    const body = gameInput.parse(request.body);
    if((body.mode!=='HOMEWORK'&&(body.assessed||body.deadline||body.latePolicy))||(!body.assessed&&body.maxAttempts>1)) throw httpError(400,'Invalid assessment settings');
    if (session.status !== 'SCHEDULED')
      throw httpError(409, 'Prepare games before the lesson starts');
    if (
      body.studentId &&
      ((session.individualStudentId && body.studentId !== session.individualStudentId) ||
        !session.course.enrollments.some((e) => e.studentId === body.studentId))
    )
      throw httpError(403, 'Student is not assigned to this session');
    const game = await prisma.educationalGame.findFirst({
      where: {
        id: body.gameId,
        ...(body.mode==='CLASSROOM'?{type:{notIn:['LANGUAGE_MAZE' as const,'WORD_RACING' as const,'INTERACTIVE_STORY' as const,'TREASURE_HUNT' as const]}}:{}),
        world: { publishedAt: { not: null }, courses: { some: { courseId: session.courseId } } },
        versions: { some: { stageOnly:false,publishedAt: { not: null } } },
      },
      select: { id: true, world: { select: { allowedLevels: true } } },
    });
    if (!game) throw httpError(400, 'Select an approved published game for this course');
    await prisma.$transaction(async (tx) => {
      await lockCourse(tx, session.courseId);
      const current = await tx.classSession.findUniqueOrThrow({ where: { id: session.id } });
      if (
        current.teacherId !== session.teacherId ||
        current.courseId !== session.courseId ||
        current.status !== 'SCHEDULED'
      )
        throw httpError(409, 'Session changed; reload');
      const targetStudentId = body.studentId ?? current.individualStudentId;
      if (
        targetStudentId &&
        !(await tx.enrollment.findFirst({
          where: { courseId: session.courseId, studentId: targetStudentId, ...entitled() },
          select: { id: true },
        }))
      )
        throw httpError(403, 'Student is no longer enrolled');
      const currentGame = await tx.educationalGame.findFirst({
        where: {
          id: game.id,
          world: { publishedAt: { not: null }, courses: { some: { courseId: session.courseId } } },
          versions: { some: { stageOnly:false,publishedAt: { not: null } } },
        },
        select: {versions:{where:{stageOnly:false,publishedAt:{not:null}},orderBy:{version:'desc'},take:1,select:{id:true}}, world: { select: { allowedLevels: true } } },
      });
      if (!currentGame) throw httpError(409, 'Game publication or course access changed');
      const assignedStudents = await tx.enrollment.findMany({
        where: {
          courseId: session.courseId,
          ...entitled(),
          ...(targetStudentId ? { studentId: targetStudentId } : {}),
        },
        select: { student: { select: { level: true } } },
      });
      if (
        !assignedStudents.length ||
        assignedStudents.some((row) => !currentGame.world.allowedLevels.includes(row.student.level))
      )
        throw httpError(400, 'Game level does not match the selected students');
      const added=await tx.teacherGameAssignment.createMany({
        data: [
          {
            sessionId: session.id,
            gameId: game.id,
            versionId:body.mode==='HOMEWORK'?currentGame.versions[0].id:null,
            studentId: targetStudentId,
            mode: body.mode,assessed:body.assessed,maxAttempts:body.maxAttempts,...await deadlineUpdate(tx,body),
            assignedById: request.user.id,
          },
        ],
        skipDuplicates: true,
      });
      if(added.count&&body.mode==='HOMEWORK'){
        const assigned=await tx.teacherGameAssignment.findFirstOrThrow({where:{gameId:game.id,sessionId:session.id,mode:body.mode,studentId:targetStudentId},orderBy:{createdAt:'desc'}});
        await forSession(tx,session.id,'HOMEWORK',{game:true,date:assigned.dueAt?.toISOString()},assigned.id,targetStudentId??undefined);
      }
    });
    return reply.code(201).send({ data: await ownedSession(request.user, session.id) });
  });
  app.get('/homework', async (request) => {
    const teacher = await teacherId(request.user);
    const sessions = await prisma.classSession.findMany({
      where: { teacherId: teacher, homework: { isNot: null } },
      include: {
        course: { select: { title: true } },
        homework: {
          include: {
            submissions: {
              include: { student: { select: { user: { select: { name: true } } } } },
              orderBy: { submittedAt: 'desc' },
            },
          },
        },
      },
      orderBy: { scheduledAt: 'desc' },
      take: 100,
    });
    return { data: sessions };
  });
  app.put('/sessions/:id/homework', async (request) => {
    const session = await ownedSession(request.user, (request.params as { id: string }).id);
    const body = homeworkInput.parse(request.body);
    const homework = await prisma.$transaction(async (tx) => {
      await lockCourse(tx, session.courseId);
      const current = await tx.classSession.findUniqueOrThrow({
        where: { id: session.id },
        include: { homework: { include: { submissions: { select: { id: true } } } } },
      });
      if (current.teacherId !== session.teacherId || current.status !== 'SCHEDULED')
        throw httpError(409, 'Prepare homework before the lesson starts');
      if (current.homework?.submissions.length)
        throw httpError(409, 'Submitted homework cannot be edited');
      if ((current.homework?.version ?? 0) !== body.version)
        throw httpError(409, 'Homework changed; reload');
      const imageUrls = new Set(
        (
          await tx.sessionMaterial.findMany({
            where: { sessionId: session.id, type: 'IMAGE' },
            select: { contentUrl: true },
          })
        ).map((row) => row.contentUrl)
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
        throw httpError(400, 'Question images must come from session materials');
      const value = {
        title: body.title,
        instructions: body.instructions,
        ...await deadlineUpdate(tx,body),
        questions: body.questions,
        publishedAt: body.publish ? new Date() : null,
      };
      const saved=await tx.sessionHomework.upsert({
        where: { sessionId: session.id },
        create: { sessionId: session.id, ...value },
        update: { ...value, version: { increment: 1 } },
      });
      if(saved.publishedAt&&current.homework?.publishedAt&&saved.dueAt?.getTime()!==current.homework.dueAt?.getTime())
        await forSession(tx,saved.sessionId,'DEADLINE',{date:saved.dueAt?.toISOString(),revision:String(saved.version)});
      return saved;
    });
    return { data: homework };
  });
}
