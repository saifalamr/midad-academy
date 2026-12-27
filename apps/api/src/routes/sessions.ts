import { entitled, classroomTTL } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import { AccessToken, RoomServiceClient, WebhookReceiver } from 'livekit-server-sdk';
import { classroomModerationRoutes } from './classroom-moderation';
import {
  studentPublishSources,
  recordPresence,
  providerTime,
  applySpeakingState,
  removeParentsWithoutChild,
} from '../lib/classroom-control';
import { classClockRoutes } from './class-clock';
import { teacherMaterialRoutes } from './session-materials';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { canAccessCourse, canObserveCourse, canReadClassroom, httpError, parentHasChildInRoom, observerMediaPrivate } from '../lib/access';
import { lockCourse } from '../lib/enrollment';
import { completeClassroom } from '../lib/classroom';
import { setDrawingPermission, revokeParentObserver } from '../ws-server';
import { classroomGameRoutes } from './classroom-games';
import { classroomGamePlayRoutes } from './classroom-game-play';

const createSessionSchema = z.object({
  roomName: z.string().min(1, 'Room name is required'),
});

const joinSessionSchema = z.object({
  roomName: z.string().min(1, 'Room name is required'),
});

// LiveKit's RoomServiceClient needs an HTTP(S) URL, not WSS.
function toHttpUrl(wsUrl: string) {
  return wsUrl.replace(/^wss:\/\//, 'https://').replace(/^ws:\/\//, 'http://');
}

export async function sessionRoutes(app: FastifyInstance) {
  await teacherMaterialRoutes(app);
  await classroomGameRoutes(app);
  await classroomGamePlayRoutes(app);
  await classClockRoutes(app);
  await classroomModerationRoutes(app);
  app.get<{ Params: { courseId: string } }>('/end-preview/:courseId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'TEACHER') return reply.status(403).send({ error: 'Teacher access required' });
    const session = await prisma.classSession.findFirst({ where: { courseId: request.params.courseId, status: 'LIVE', teacher: { userId: request.user.id } }, select: { id: true, startedAt: true } });
    if (!session) return reply.status(404).send({ error: 'Live classroom unavailable' });
    const [participants, completedActivities] = await Promise.all([
      prisma.sessionAttendance.count({ where: { sessionId: session.id } }),
      prisma.teacherGameAssignment.count({ where: { sessionId: session.id, mode: { not: 'HOMEWORK' }, attempts: { some: { status: 'COMPLETE' } } } }),
    ]);
    return { data: { startedAt: session.startedAt, participants, completedActivities, serverTime: new Date().toISOString() } };
  });
  app.get<{ Params: { courseId: string } }>('/completion/:courseId', { preHandler: [app.authenticate] }, async (request, reply) => {
    const courseId = request.params.courseId;
    if (!['TEACHER', 'STUDENT'].includes(request.user.role) || !(await canAccessCourse(request.user, courseId)))
      return reply.status(403).send({ error: 'Course access required' });
    const student = request.user.role === 'STUDENT'
      ? await prisma.studentProfile.findUnique({ where: { userId: request.user.id }, select: { id: true } }) : null;
    const session = await prisma.classSession.findFirst({
      where: { courseId, status: 'COMPLETED', ...(request.user.role === 'STUDENT' ? {
        OR: [{ individualStudentId: null }, { individualStudentId: student?.id ?? '' }],
        attendance: { some: { studentId: student?.id ?? '' } },
      } : { teacher: { userId: request.user.id } }) },
      orderBy: { endedAt: 'desc' },
      include: {
        attendance: { select: { studentId: true } },
        homework: { select: { title: true, dueAt: true, publishedAt: true } },
        teacherGames: { where: { launchedAt: { not: null } }, select: { id: true, game: { select: { title: true } }, attempts: { select: { studentId: true, status: true, score: true, maxScore: true, earnedXp: true, earnedCoins: true, earnedCoursePoints: true } } } },
      },
    });
    if (!session) return reply.status(404).send({ error: 'Completed session unavailable' });
    const next = await prisma.classSession.findFirst({ where: { courseId, status: 'SCHEDULED', scheduledAt: { gt: session.scheduledAt }, OR: [{ individualStudentId: null }, { individualStudentId: student?.id ?? undefined }] }, orderBy: { scheduledAt: 'asc' }, select: { title: true, scheduledAt: true } });
    const attempts = session.teacherGames.flatMap(game => game.attempts);
    if (student) {
      const own = attempts.filter(attempt => attempt.studentId === student.id && attempt.status === 'COMPLETE');
      return { data: { id: session.id, title: session.title, startedAt: session.startedAt, endedAt: session.endedAt,
        activities: session.teacherGames.filter(game => game.attempts.some(attempt => attempt.studentId === student.id && attempt.status === 'COMPLETE')).map(game => game.game.title),
        rewards: { xp: own.reduce((sum, attempt) => sum + attempt.earnedXp, 0), coins: own.reduce((sum, attempt) => sum + attempt.earnedCoins, 0), coursePoints: own.reduce((sum, attempt) => sum + attempt.earnedCoursePoints, 0) },
        homework: session.homework?.publishedAt ? session.homework : null, next } };
    }
    const completed = attempts.filter(attempt => attempt.status === 'COMPLETE' && attempt.maxScore > 0);
    const students = await prisma.studentProfile.findMany({ where: { id: { in: [...new Set([...session.attendance.map(item => item.studentId), ...attempts.map(item => item.studentId)])] } }, select: { id: true, user: { select: { name: true } } } });
    return { data: { id: session.id, title: session.title, startedAt: session.startedAt, endedAt: session.endedAt,
      attendanceCount: session.attendance.length, gameAverage: completed.length ? Math.round(completed.reduce((sum, item) => sum + item.score / item.maxScore, 0) / completed.length * 100) : null,
      activityCount: session.teacherGames.filter(game => game.attempts.some(attempt => attempt.status === 'COMPLETE')).length, students: students.map(item => ({ id: item.id, name: item.user.name, attended: session.attendance.some(a => a.studentId === item.id), games: attempts.filter(a => a.studentId === item.id && a.status === 'COMPLETE').map(a => ({ score: a.score, maxScore: a.maxScore })) })) } };
  });
  // A waiting student polls only their own course. No LiveKit token or media
  // connection is created until a teacher has opened a real session.
  app.get<{ Params: { courseId: string } }>(
    '/readiness/:courseId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      if (request.user.role !== 'STUDENT' ||
        !(await canAccessCourse(request.user, request.params.courseId)))
        return reply.status(403).send({ error: 'Course access required' });
      const student = await prisma.studentProfile.findUnique({
        where: { userId: request.user.id }, select: { id: true },
      });
      const session = await prisma.classSession.findFirst({
        where: {
          courseId: request.params.courseId,
          status: { in: ['LIVE', 'SCHEDULED'] },
          OR: [{ individualStudentId: null }, { individualStudentId: student?.id ?? '' }],
        },
        orderBy: [{ status: 'asc' }, { scheduledAt: 'asc' }],
        select: {
          id: true, title: true, scheduledAt: true, status: true,
          teacher: { select: { user: { select: { name: true } } } },
        },
      });
      return { data: {
        status: session?.status ?? 'UNAVAILABLE',
        session: session ? {
          id: session.id, title: session.title,
          scheduledAt: session.scheduledAt,
          teacherName: session.teacher.user.name,
        } : null,
        serverTime: new Date().toISOString(),
      } };
    }
  );
  // ── POST /api/sessions/create ─────────────────────────────────────────────
  // Creates (or reuses) a LiveKit room and returns a signed participant token.
  // The caller's identity, display name, and role come from the verified JWT —
  // the frontend never needs to send those.
  app.post('/create', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { id: userId, role } = request.user;
    const { roomName } = createSessionSchema.parse(request.body);
    if (role !== 'TEACHER' || !(await canAccessCourse(request.user, roomName)))
      return reply.status(403).send({ error: 'Only the course teacher can start this classroom' });
    if (!config.LIVEKIT_URL || !config.LIVEKIT_API_KEY || !config.LIVEKIT_API_SECRET)
      return reply.status(503).send({ error: 'Live classroom service is not configured' });
    const live = await prisma.classSession.findFirst({
      where: { courseId: roomName, status: 'LIVE' },
    });
    if (!live)
      return reply
        .status(409)
        .send({ error: 'Start a scheduled session from your dashboard first' });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    if (!user) return reply.status(404).send({ error: 'User not found' });

    // Ensure the room exists on LiveKit Cloud (idempotent — safe to call again
    // if the room is already live).
    const roomService = new RoomServiceClient(
      toHttpUrl(config.LIVEKIT_URL),
      config.LIVEKIT_API_KEY,
      config.LIVEKIT_API_SECRET
    );
    const existing = await roomService.listRooms([live.liveKitRoomId ?? `class-${live.id}`]);
    if (!existing.length)
      return reply
        .status(409)
        .send({ error: 'This class has ended; start a new scheduled session' });

    // Mint a participant token. Role metadata is read by the classroom UI to
    // decide which video feed goes in the large "teacher" slot.
    const at = new AccessToken(config.LIVEKIT_API_KEY, config.LIVEKIT_API_SECRET, {
      identity: userId,
      ttl: '1m',
      name: user.name,
      metadata: JSON.stringify({ role: role.toLowerCase() }),
    });
    at.addGrant({
      roomJoin: true,
      room: live.liveKitRoomId ?? `class-${live.id}`,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    const token = await at.toJwt();

    return reply.send({ data: { token, roomName, livekitUrl: config.LIVEKIT_URL } });
  });

  // ── POST /api/sessions/join ───────────────────────────────────────────────
  // Lets an enrolled student join a class that's already live. Unlike
  // /create, this never creates the room — a missing room means the teacher
  // hasn't started the session yet, so we tell the student to wait.
  app.post('/join', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { id: userId, role } = request.user;

    if (role !== 'STUDENT') {
      return reply.status(403).send({ error: 'Only students can use this endpoint' });
    }

    const { roomName } = joinSessionSchema.parse(request.body);

    const studentProfile = await prisma.studentProfile.findUnique({ where: { userId } });
    if (!studentProfile) {
      return reply.status(404).send({ error: 'Student profile not found' });
    }

    // Course rooms are named after the course id (see /create + the teacher
    // dashboard's "Start Class" button) — confirm the student is enrolled.
    const enrollment = await prisma.enrollment.findUnique({
      where: { courseId_studentId: { courseId: roomName, studentId: studentProfile.id }, ...entitled() }, include: {course:true},
    });
    if (!enrollment || enrollment.status !== 'ACTIVE') {
      return reply.status(403).send({ error: 'You are not enrolled in this course' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    if (!user) return reply.status(404).send({ error: 'User not found' });

    if (!config.LIVEKIT_URL || !config.LIVEKIT_API_KEY || !config.LIVEKIT_API_SECRET)
      return reply.status(503).send({ error: 'Live classroom service is not configured' });
    const roomService = new RoomServiceClient(
      toHttpUrl(config.LIVEKIT_URL),
      config.LIVEKIT_API_KEY,
      config.LIVEKIT_API_SECRET
    );
    const live = await prisma.classSession.findFirst({
      where: { courseId: roomName, status: 'LIVE' },
    });
    if (!live?.liveKitRoomId) return reply.status(409).send({ error: 'This class is not live' });
    if (live.individualStudentId && live.individualStudentId !== studentProfile.id)
      return reply.status(403).send({ error: 'This individual lesson belongs to another student' });
    const rooms = await roomService.listRooms([live.liveKitRoomId]);
    if (rooms.length === 0) {
      return reply
        .status(409)
        .send({ error: 'This class is not live yet — please wait for your teacher to start it' });
    }

    const publishSources = studentPublishSources(false, !(await prisma.sessionCameraRestriction.findUnique({ where: { sessionId_userId: { sessionId: live.id, userId } }, select: { sessionId: true } })));
    const at = new AccessToken(config.LIVEKIT_API_KEY, config.LIVEKIT_API_SECRET, {
      identity: userId,
      ttl: classroomTTL(enrollment.course),
      name: user.name,
      metadata: JSON.stringify({ role: role.toLowerCase() }),
    });
    at.addGrant({
      roomJoin: true,
      room: live.liveKitRoomId,
      canPublish: true,
      canPublishSources: publishSources,
      canSubscribe: true,
      canPublishData: true,
    });
    const token = await at.toJwt();

    return reply.send({ data: { token, roomName, livekitUrl: config.LIVEKIT_URL } });
  });

  app.post('/observe', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { roomName } = joinSessionSchema.parse(request.body);
    if (request.user.role !== 'ADMIN' && !(await canObserveCourse(request.user, roomName)))
      return reply
        .status(403)
        .send({ error: 'Only parents of enrolled children can observe this classroom' });
    const live = await prisma.classSession.findFirst({
      where: { courseId: roomName, status: 'LIVE' },
    });
    if (!live?.liveKitRoomId) return reply.status(409).send({ error: 'This class is not live' });
    // LiveKit's canSubscribe grant is room-wide. A parent in a group room could
    // receive other children's media even if their tiles were hidden in React.
    // Keep individual observation available; group observation requires an
    // isolated provider-side media path before it can be enabled safely.
    if (request.user.role === 'PARENT' && !live.individualStudentId)
      return reply.status(403).send({ error: 'Private group observation is unavailable' });
    if (live.individualStudentId && request.user.role === 'PARENT' &&
      !(await prisma.studentProfile.findFirst({ where: { id: live.individualStudentId, parent: { userId: request.user.id } }, select: { id: true } })))
      return reply.status(403).send({ error: 'This individual lesson belongs to another family' });
    if (!config.LIVEKIT_URL || !config.LIVEKIT_API_KEY || !config.LIVEKIT_API_SECRET)
      return reply.status(503).send({ error: 'Live classroom service is not configured' });
    const service = new RoomServiceClient(
      toHttpUrl(config.LIVEKIT_URL),
      config.LIVEKIT_API_KEY,
      config.LIVEKIT_API_SECRET
    );
    if (!(await service.listRooms([live.liveKitRoomId])).length)
      return reply.status(409).send({ error: 'This class has ended' });
    if (request.user.role === 'PARENT') {
      const participants = await service.listParticipants(live.liveKitRoomId);
      const child = await prisma.studentProfile.findUnique({
        where: { id: live.individualStudentId! }, select: { userId: true },
      });
      if (!child || !observerMediaPrivate(participants, child.userId, request.user.id))
        return reply.status(403).send({ error: 'Private observation is unavailable' });
      if (!(await parentHasChildInRoom(
        request.user.id, roomName, participants.map((participant) => participant.identity)
      ))) return reply.status(403).send({ error: 'يمكنك مشاهدة الحصة أثناء مشاركة طفلك فيها فقط' });
    }
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: request.user.id },
      select: { name: true },
    });
    const at = new AccessToken(config.LIVEKIT_API_KEY, config.LIVEKIT_API_SECRET, {
      identity: request.user.id,
      name: user.name,
      ttl: request.user.role === 'PARENT' ? classroomTTL(await prisma.course.findUniqueOrThrow({where:{id:roomName}})) : '1m',
      metadata: JSON.stringify({ role: request.user.role.toLowerCase() }),
    });
    at.addGrant({
      roomJoin: true,
      room: live.liveKitRoomId,
      canSubscribe: true,
      canPublish: false,
      canPublishData: false,
      canUpdateOwnMetadata: false,
      hidden: request.user.role === 'ADMIN',
    });
    if (request.user.role === 'ADMIN')
      request.log.info(
        { actorId: request.user.id, sessionId: live.id },
        'Administration observation started'
      );
    return { data: { token: await at.toJwt(), roomName, livekitUrl: config.LIVEKIT_URL } };
  });

  // ── POST /api/sessions/schedule ───────────────────────────────────────────
  // A teacher schedules a class session for one of their courses.
  app.post('/schedule', { preHandler: [app.authenticate] }, async (request, reply) => {
    return reply.status(403).send({ error: 'مواعيد الحصص تحددها إدارة الأكاديمية.' });
  });

  // ── GET /api/sessions/upcoming ────────────────────────────────────────────
  // Teachers see their own upcoming sessions; students see upcoming sessions
  // for courses they're enrolled in.
  app.get('/upcoming', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { id: userId, role } = request.user;

    if (role === 'ADMIN') {
      return {
        data: await prisma.classSession.findMany({
          where: { status: 'LIVE' },
          include: { course: { select: { title: true } } },
          orderBy: { scheduledAt: 'asc' },
        }),
      };
    }

    if (role === 'PARENT') {
      const sessions = await prisma.classSession.findMany({
        where: {
          status: 'LIVE',
          course: { enrollments: { some: { ...entitled(), student: { parent: { userId } } } } },
          OR: [{ individualStudentId: null }, { individualStudent: { parent: { userId } } }],
        },
        select: {
          id: true,
          courseId: true,
          title: true,
          scheduledAt: true,
          status: true,
          course: { select: { title: true } },
          teacher: { select: { user: { select: { name: true } } } },
        },
        orderBy: { scheduledAt: 'asc' },
      });
      return {
        data: sessions.map(({ teacher, ...session }) => ({
          ...session,
          teacherName: teacher.user.name,
        })),
      };
    }

    if (role === 'TEACHER') {
      const teacherProfile = await prisma.teacherProfile.findUnique({ where: { userId } });
      if (!teacherProfile) {
        return reply.status(404).send({ error: 'Teacher profile not found' });
      }

      const sessions = await prisma.classSession.findMany({
        where: {
          teacherId: teacherProfile.id,
          OR: [
            { status: 'LIVE' },
            { status: 'SCHEDULED', scheduledAt: { gte: new Date(Date.now() - 24 * 60 * 60_000) } },
          ],
        },
        include: { course: { select: { id: true, title: true } } },
        orderBy: { scheduledAt: 'asc' },
      });

      return reply.send({ data: sessions });
    }

    if (role === 'STUDENT') {
      const studentProfile = await prisma.studentProfile.findUnique({ where: { userId } });
      if (!studentProfile) {
        return reply.status(404).send({ error: 'Student profile not found' });
      }

      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: studentProfile.id, ...entitled() },
        select: { courseId: true },
      });
      const courseIds = enrollments.map((e) => e.courseId);

      const sessions = await prisma.classSession.findMany({
        where: {
          courseId: { in: courseIds },
          OR: [{ individualStudentId: null }, { individualStudentId: studentProfile.id }],
          AND: { OR: [
            { status: 'LIVE' },
            { status: 'SCHEDULED', scheduledAt: { gte: new Date(Date.now() - 24 * 60 * 60_000) } },
          ] },
        },
        include: {
          course: { select: { id: true, title: true } },
          teacher: { include: { user: { select: { name: true } } } },
        },
        orderBy: { scheduledAt: 'asc' },
      });

      return reply.send({
        data: sessions.map((s) => ({
          ...s,
          teacherName: s.teacher.user.name,
          teacher: undefined,
        })),
      });
    }

    return reply.status(403).send({ error: 'Not authorized to view sessions' });
  });

  // ── PATCH /api/sessions/:id/cancel ────────────────────────────────────────
  // The owning teacher cancels a scheduled class session.
  app.patch<{ Params: { id: string } }>(
    '/:id/cancel',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      return reply.status(403).send({ error: 'إلغاء المواعيد من صلاحيات إدارة الأكاديمية.' });
    }
  );

  // ── PATCH /api/sessions/:id/start ─────────────────────────────────────────
  // The owning teacher starts a scheduled class session — marks it LIVE and
  // records the LiveKit room (named after the course id, per the classroom
  // join convention).
  app.patch<{ Params: { id: string } }>(
    '/:id/start',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { id: userId, role } = request.user;
      const { id: sessionId } = request.params;

      if (role !== 'TEACHER') {
        return reply.status(403).send({ error: 'Only teachers can start sessions' });
      }

      const teacherProfile = await prisma.teacherProfile.findUnique({ where: { userId } });
      if (!teacherProfile) {
        return reply.status(404).send({ error: 'Teacher profile not found' });
      }

      const session = await prisma.classSession.findUnique({ where: { id: sessionId } });
      if (!session || session.teacherId !== teacherProfile.id) {
        return reply.status(404).send({ error: 'Session not found' });
      }

      if (!config.LIVEKIT_URL || !config.LIVEKIT_API_KEY || !config.LIVEKIT_API_SECRET)
        return reply.status(503).send({ error: 'Live classroom service is not configured' });
      const service = new RoomServiceClient(
        toHttpUrl(config.LIVEKIT_URL),
        config.LIVEKIT_API_KEY,
        config.LIVEKIT_API_SECRET
      );
      // Starts, ends and provider completion share the same course lock. Re-entering
      // a LIVE session must never recreate an expired room with an old room name.
      const updated = await prisma.$transaction(
        async (tx) => {
          const course = await lockCourse(tx, session.courseId);
          const current = await tx.classSession.findUniqueOrThrow({ where: { id: sessionId } });
          if (!['SCHEDULED', 'LIVE'].includes(current.status))
            throw httpError(409, 'This session cannot be started');
          if (
            await tx.classSession.findFirst({
              where: { courseId: session.courseId, status: 'LIVE', id: { not: sessionId } },
            })
          )
            throw httpError(409, 'End the current live session first');
          if (current.status === 'LIVE') {
            const existing = current.liveKitRoomId
              ? await service.listRooms([current.liveKitRoomId])
              : [];
            if (!existing.length)
              throw httpError(
                409,
                'This class has ended; end it in the dashboard and schedule a new session'
              );
            return current;
          }
          const liveKitRoomId = `class-${current.id}`;
          await service.createRoom({
            name: liveKitRoomId,
            emptyTimeout: 600,
            maxParticipants: course.maxStudents * 2 + 2,
          });
          // Snapshot the starting roster so later enrollment changes do not erase
          // students who still need an end-of-class report. Empty drafts stay private.
          const roster = await tx.enrollment.findMany({
            where: { courseId: current.courseId, ...entitled(), ...(current.individualStudentId ? { studentId: current.individualStudentId } : {}) },
            select: { studentId: true },
          });
          await tx.sessionReport.createMany({
            data: roster.map(({ studentId }) => ({ sessionId, studentId, version: 0 })),
            skipDuplicates: true,
          });
          // Keep older shared materials in the library, but never carry an ad hoc
          // document from a previous class into this session's admin plan.
          await tx.classroomState.updateMany({
            where: { courseId: current.courseId },
            data: { sharedDoc: Prisma.DbNull, pdfPage: 1, revision: { increment: 1 } },
          });
          return tx.classSession.update({
            where: { id: sessionId },
            data: { status: 'LIVE', liveKitRoomId, startedAt: new Date() },
          });
        },
        { timeout: 20_000, maxWait: 20_000 }
      );

      return reply.send({ data: updated });
    }
  );
  app.post('/end', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { roomName } = createSessionSchema.parse(request.body);
    if (request.user.role !== 'TEACHER' || !(await canAccessCourse(request.user, roomName)))
      return reply.status(403).send({ error: 'Only the course teacher can end this class' });
    const service =
      config.LIVEKIT_URL && config.LIVEKIT_API_KEY && config.LIVEKIT_API_SECRET
        ? new RoomServiceClient(
            toHttpUrl(config.LIVEKIT_URL),
            config.LIVEKIT_API_KEY,
            config.LIVEKIT_API_SECRET
          )
        : null;
    const ended = await prisma.$transaction(
      async (tx) => {
        await lockCourse(tx, roomName);
        const sessions = await tx.classSession.findMany({
          where: { courseId: roomName, status: 'LIVE' },
        });
        await completeClassroom(
          tx,
          roomName,
          sessions.map((s) => s.id)
        );
        if (sessions.length) return sessions;
        return tx.classSession.findMany({ where: { courseId: roomName, status: 'COMPLETED', endedAt: { gte: new Date(Date.now() - 5 * 60_000) } }, orderBy: { endedAt: 'desc' }, take: 1 });
      },
      { timeout: 20_000, maxWait: 20_000 }
    );
    for (const session of ended) {
      if (!service || !session.liveKitRoomId || !(await service.listRooms([session.liveKitRoomId])).length) continue;
      const participants = await service.listParticipants(session.liveKitRoomId);
      const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000) + 1);
      for (const participant of participants)
        await service.removeParticipant(session.liveKitRoomId, participant.identity, { revokeTokenTs });
      await service.deleteRoom(session.liveKitRoomId).catch(async error => {
        if ((await service.listRooms([session.liveKitRoomId!])).length) throw error;
      });
    }
    revokeParentObserver(roomName);
    return { message: 'Class ended' };
  });
  app.post('/drawing-permission', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { roomName, studentId, canDraw } = z
      .object({ roomName: z.string(), studentId: z.string(), canDraw: z.boolean() })
      .parse(request.body);
    if (request.user.role !== 'TEACHER' || !(await canAccessCourse(request.user, roomName)))
      return reply.status(403).send({ error: 'Only the course teacher can manage drawing access' });
    if (!(await canAccessCourse({ id: studentId, role: 'STUDENT' }, roomName)))
      return reply.status(404).send({ error: 'Student not enrolled' });
    await prisma.$transaction(async (tx) => {
      await lockCourse(tx, roomName);
      if (canDraw)
        await tx.drawingPermission.upsert({
          where: { courseId_userId: { courseId: roomName, userId: studentId } },
          create: { courseId: roomName, userId: studentId },
          update: {},
        });
      else
        await tx.drawingPermission.deleteMany({ where: { courseId: roomName, userId: studentId } });
      setDrawingPermission(roomName, studentId, canDraw);
    });
    return { message: 'Drawing permission updated' };
  });
  app.get<{ Params: { courseId: string } }>(
    '/state/:courseId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { courseId } = request.params;
      if (!(await canReadClassroom(request.user, courseId)))
        return reply.status(403).send({ error: 'Course access required' });
      const state = await prisma.classroomState.findUnique({ where: { courseId } });
      const grants = await prisma.drawingPermission.findMany({
        where: { courseId },
        select: { userId: true },
      });
      return {
        data: {
          sharedDoc: state?.sharedDoc ?? null,
          pdfPage: state?.pdfPage ?? 1,
          revision: state?.revision ?? 0,
          canDraw:
            request.user.role === 'TEACHER' ||
            (request.user.role === 'STUDENT' && grants.some((g) => g.userId === request.user.id)),
          permittedStudents: request.user.role === 'TEACHER' ? grants.map((g) => g.userId) : [],
        },
      };
    }
  );
  app.patch<{ Params: { courseId: string } }>(
    '/state/:courseId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { courseId } = request.params;
      if (request.user.role !== 'TEACHER' || !(await canAccessCourse(request.user, courseId)))
        return reply
          .status(403)
          .send({ error: 'Only the course teacher can change shared material' });
      const doc = z
        .object({
          url: z.string().max(2000),
          name: z.string().min(1).max(200),
          docType: z.enum(['pdf', 'image', 'youtube', 'video']),
        })
        .superRefine((v, ctx) => {
          try {
            if (!['http:', 'https:'].includes(new URL(v.url).protocol)) throw new Error();
          } catch {
            ctx.addIssue({ code: 'custom', path: ['url'], message: 'اختر رابط مادة صالحًا' });
          }
        });
      const body = z
        .object({
          sharedDoc: doc.nullable().optional(),
          pdfPage: z.number().int().min(1).max(5000).optional(),
        })
        .parse(request.body);
      const live = await prisma.classSession.findFirst({
        where: { courseId, status: 'LIVE' },
        select: { id: true, liveKitRoomId: true },
      });
      if (body.sharedDoc) {
        if (!live) throw httpError(409, 'يمكن مشاركة مواد الحصة أثناء بثها فقط');
        const assigned = await prisma.sessionMaterial.findFirst({
          where: {
            sessionId: live.id,
            contentUrl: body.sharedDoc.url,
            title: body.sharedDoc.name,
          },
          select: { id: true },
        });
        if (!assigned)
          throw httpError(403, 'اختر مادة خصصتها الإدارة لهذه الحصة');
      }
      const data = {
        ...(body.sharedDoc !== undefined
          ? { sharedDoc: body.sharedDoc === null ? Prisma.DbNull : body.sharedDoc }
          : {}),
        ...(body.pdfPage !== undefined ? { pdfPage: body.pdfPage } : {}),
        revision: { increment: 1 },
      };
      const state = await prisma.classroomState.upsert({
        where: { courseId },
        create: {
          courseId,
          sharedDoc: body.sharedDoc ?? Prisma.DbNull,
          pdfPage: body.pdfPage ?? 1,
        },
        update: data,
      });
      if (live?.liveKitRoomId && config.LIVEKIT_URL) {
        try {
          await new RoomServiceClient(
            toHttpUrl(config.LIVEKIT_URL),
            config.LIVEKIT_API_KEY,
            config.LIVEKIT_API_SECRET
          ).updateRoomMetadata(live.liveKitRoomId, JSON.stringify({ revision: state.revision }));
        } catch (error) {
          request.log.warn({ error }, 'Classroom state saved; room notification unavailable');
        }
      }
      return { data: state };
    }
  );
  await app.register(async (webhooks) => {
    webhooks.addContentTypeParser(
      'application/webhook+json',
      { parseAs: 'string' },
      (_req, body, done) => done(null, body)
    );
    webhooks.post('/webhook', { config: { rateLimit: false } }, async (request, reply) => {
      if (!config.LIVEKIT_API_KEY || !config.LIVEKIT_API_SECRET)
        return reply.status(503).send({ error: 'LiveKit webhook is not configured' });
      let event;
      try {
        event = await new WebhookReceiver(
          config.LIVEKIT_API_KEY,
          config.LIVEKIT_API_SECRET
        ).receive(request.body as string, request.headers.authorization);
      } catch {
        return reply.status(401).send({ error: 'Invalid webhook signature' });
      }
      const roomName = event.room?.name;
      if (!roomName) return { received: true };
      // A previously issued provider token must not keep an ended classroom
      // available if LiveKit accepts a direct reconnect before its expiry.
      if (event.event === 'participant_joined' && event.participant?.identity) {
        const active = await prisma.classSession.findFirst({
          where: { liveKitRoomId: roomName, status: 'LIVE' },
          select: { courseId: true, teacher: { select: { userId: true } }, individualStudentId: true, individualStudent: { select: { userId: true, parent: { select: { userId: true } } } } },
        });
        if (!active) {
          if (config.LIVEKIT_URL)
            await new RoomServiceClient(
              toHttpUrl(config.LIVEKIT_URL), config.LIVEKIT_API_KEY, config.LIVEKIT_API_SECRET
            ).deleteRoom(roomName).catch(() => {});
          return { received: true };
        }
        const identity = event.participant.identity;
        const user = await prisma.user.findUnique({ where: { id: identity }, select: { role: true } });
        const allowed = user?.role === 'ADMIN' || identity === active.teacher.userId ||
          (user?.role === 'STUDENT' && (!active.individualStudentId || identity === active.individualStudent?.userId) &&
            !!(await prisma.enrollment.findFirst({ where: { courseId: active.courseId, ...entitled(), student: { userId: identity } }, select: { id: true } }))) ||
          (user?.role === 'PARENT' && !!active.individualStudentId && identity === active.individualStudent?.parent?.userId &&
            !!(await prisma.enrollment.findFirst({ where: { courseId: active.courseId, studentId: active.individualStudentId, ...entitled() }, select: { id: true } })));
        if (!allowed) {
          await new RoomServiceClient(toHttpUrl(config.LIVEKIT_URL), config.LIVEKIT_API_KEY, config.LIVEKIT_API_SECRET)
            .removeParticipant(roomName, identity, { revokeTokenTs: BigInt(Math.floor(Date.now() / 1000) + 1) }).catch(() => {});
          return { received: true };
        }
      }
      if (
        ['participant_joined', 'participant_left'].includes(event.event) &&
        event.participant?.identity
      ) {
        const session = await prisma.classSession.findFirst({
          where: { liveKitRoomId: roomName, status: { in: ['LIVE', 'COMPLETED'] } },
        });
        const occurredAt = providerTime(event.createdAt, new Date())!;
        if (
          session &&
          (session.status === 'LIVE' || (session.endedAt && occurredAt <= session.endedAt))
        ) {
          await prisma.$transaction(async (tx) => {
            await lockCourse(tx, session.courseId);
            const current = await tx.classSession.findUniqueOrThrow({ where: { id: session.id } });
            await recordPresence(
              tx,
              current,
              event.participant!,
              event.event === 'participant_left' ? 'LEAVE' : 'JOIN',
              occurredAt
            );
          });
          if (event.event === 'participant_joined' && session.status === 'LIVE') {
            try {
              await applySpeakingState(session.courseId, session.id, event.participant.identity);
            } catch {
              request.log.warn(
                'Participant permission synchronization will retry from the classroom'
              );
            }
          }
          if (session.status === 'LIVE') {
            if (event.event === 'participant_left')
              revokeParentObserver(session.courseId, event.participant.identity);
            const removed = await removeParentsWithoutChild(
              session.courseId,
              roomName,
              event.event === 'participant_left' ? event.participant.identity : undefined,
              event.event === 'participant_joined' ? event.participant.identity : undefined
            );
            for (const parentId of removed) revokeParentObserver(session.courseId, parentId);
          }
        }
      }
      if (event.event === 'room_finished') {
        const session = await prisma.classSession.findFirst({
          where: { liveKitRoomId: roomName, status: 'LIVE' },
        });
        if (session) {
          await prisma.$transaction(async (tx) => {
            await lockCourse(tx, session.courseId);
            await completeClassroom(tx, session.courseId, [session.id]);
          });
          revokeParentObserver(session.courseId);
        }
      }
      return { received: true };
    });
  });
}
