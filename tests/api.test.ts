import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { WebSocket } from 'ws';
import * as Y from 'yjs';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import * as sync from 'y-protocols/sync';
import { once } from 'node:events';
import type { FastifyInstance } from 'fastify';

process.env.NODE_ENV = 'test';
process.env.STAFF_MFA_ENCRYPTION_KEY = Buffer.alloc(32, 0x5a).toString('base64');
process.env.STRIPE_SECRET_KEY = 'sk_test_preview';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_preview';
process.env.LIVEKIT_URL = 'ws://127.0.0.1:7880';
// Provider-independent API tests; real media is covered by the separate classroom test.
let createdRoomCapacity = 0;
let createdRooms: string[] = [];
let deletedRooms: string[] = [];
const activeRooms = new Set<string>();
RoomServiceClient.prototype.createRoom = async (options) => {
  createdRoomCapacity = options?.maxParticipants ?? 0;
  createdRooms.push(options?.name ?? '');
  activeRooms.add(options?.name ?? '');
  return {} as any;
};
RoomServiceClient.prototype.listRooms = async (names) =>
  (names ?? []).filter((name) => activeRooms.has(name)).map((name) => ({ name }) as any);
RoomServiceClient.prototype.deleteRoom = async (name) => {
  deletedRooms.push(name);
  activeRooms.delete(name);
};
RoomServiceClient.prototype.listParticipants = async () => [];
RoomServiceClient.prototype.mutePublishedTrack = async () => ({}) as any;
RoomServiceClient.prototype.updateParticipant = async () => ({}) as any;
RoomServiceClient.prototype.updateRoomMetadata = async () => ({}) as any;
process.env.LIVEKIT_API_KEY = 'preview-key';
process.env.LIVEKIT_API_SECRET = 'preview-secret-at-least-32-characters';
let app: FastifyInstance;
let prisma: any;
let local: any;
let whiteboard: any;
const actors: Record<string, { id: string; token: string; email: string }> = {};
let freeId: string;
let paidId: string;
let quizId: string;
let questionId: string;
let writtenId: string;
let resultId: string;
let sessionId: string;
// Independent scenarios represent different client IPs; keep production rate limiting enabled.
let scenario = 0;
let remoteAddress = '10.0.0.1';
beforeEach(() => {
  remoteAddress = `10.0.1.${++scenario}`;
});
const call = (method: any, url: string, role?: string, payload?: any) =>
  app.inject({
    method,
    url,
    remoteAddress,
    headers: role ? { authorization: `Bearer ${actors[role].token}` } : {},
    ...(payload ? { payload } : {}),
  });

async function reviewGame(gameId:string,version=1,actor='admin'){
 const row=await prisma.gameStudioRevision.findUniqueOrThrow({where:{family_revision:{family:gameId,revision:version}}})
 for(const status of ['REVIEW','APPROVED']){
 const res=await call('POST','/api/game-city/studio/review',actor,{id:row.id,status,feedback:'Isolated fixture review'})
 assert.equal(res.statusCode,200,res.body)
 }
}

async function enroll(courseId: string, actor: string) {
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors[actor].id },
  });
  return call('POST', `/api/admin/courses/${courseId}/enrollments`, 'admin', {
    studentId: student.id,
  });
}
async function createCourse(body: any) {
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  return call('POST', '/api/admin/courses', 'admin', {
    ...body,
    ageGroup: '8–10',
    teacherId: teacher.id,
    month: new Date(Date.now() + 86400000).toISOString().slice(0, 7),
    maxStudents: body.maxStudents ?? 10,
  });
}
// Lifecycle fixtures intentionally contain overlapping legacy appointments to test start locking.
async function fixtureSession(courseId: string, title: string, durationMinutes = 60) {
  const course = await prisma.course.findUniqueOrThrow({ where: { id: courseId } });
  return prisma.classSession.create({
    data: {
      courseId,
      teacherId: course.teacherId,
      title,
      scheduledAt: new Date(),
      durationMinutes,
    },
  });
}

before(
  async () => {
    if (process.env.MIDAD_LOCAL_PG_TEST==='socket-55476') {
      assert.equal(process.env.DATABASE_URL,'postgresql://midad@localhost:55476/postgres?host=/tmp/e756pg/socket&connection_limit=12');
    } else local = await import('../scripts/dev-db.mjs');
    prisma = (await import('../apps/api/src/lib/prisma')).prisma;
    app = await (await import('../apps/api/src/index')).buildApp();
    if(process.env.MIDAD_LOCAL_PG_TEST){
      const sessions=await Promise.all(Array.from({length:4},()=>prisma.$queryRawUnsafe('SELECT pg_backend_pid() as pid FROM pg_sleep(0.2)')));
      assert.equal(new Set(sessions.map(x=>x[0].pid)).size,4);
    }
    for (const [key, role] of [
      ['teacher', 'TEACHER'],
      ['otherTeacher', 'TEACHER'],
      ['student', 'STUDENT'],
      ['outsider', 'STUDENT'],
      ['parent', 'PARENT'],
      ['otherParent', 'PARENT'],
      ['admin', 'ADMIN'],
      ['financeAdmin', 'ADMIN'],
    ] as const) {
      const email = `${key}${process.env.MIDAD_LOCAL_PG_TEST?randomUUID():""}@midad.test`.toLowerCase();
      const passwordHash = await (await import('bcryptjs')).default.hash('TestingPassword2026!', 4);
      const user = await prisma.user.create({
        data: {
          name: key,
          email,
          role,
          passwordHash,
          ...(role === 'TEACHER'
            ? { teacherProfile: { create: { bio: '', qualifications: [], hourlyRate: 0 } } }
            : role === 'STUDENT'
              ? { studentProfile: { create: { age: 10 } } }
              : role === 'PARENT'
                ? { parentProfile: { create: {} } }
                : {}),
        },
      });
      if (role === 'TEACHER' || role === 'ADMIN') {
        const { encryptSecret, newSecret } = await import('../apps/api/src/lib/staff-mfa');
        await prisma.staffMfa.create({ data: { userId: user.id, encryptedSecret: encryptSecret(newSecret()), enabledAt: new Date() } });
      }
      const login = await call('POST', '/api/auth/login', undefined, {
        email: email.toUpperCase(),
        password: 'TestingPassword2026!',
      });
      assert.equal(login.statusCode, 200, login.body);
      actors[key] = role === 'TEACHER' || role === 'ADMIN' ? { id: user.id, token: app.jwt.sign({ id: user.id, email, role, version: 0, mfa: true }), email } : { id: login.json().data.user.id, token: login.json().data.token, email };
    }
  },
  { timeout: 30000 }
);

after(async () => {
  await whiteboard?.close();
  await app?.close();
  await prisma?.$disconnect();
  if (local) {
    await local.server.stop();
    await local.db.close();
  }
});

test('application tables require server access rather than direct Data API grants', async () => {
  const rows = await prisma.$queryRawUnsafe<Array<{ relname: string; relrowsecurity: boolean }>>(
    `SELECT c.relname, c.relrowsecurity
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'
        AND c.relname NOT IN ('_prisma_migrations', '_local_migrations')`
  );
  assert.ok(rows.length >= 40);
  assert.deepEqual(rows.filter((row) => !row.relrowsecurity).map((row) => row.relname), []);
});

test('anonymous requests and uninvited teachers are rejected', async () => {
  assert.equal((await call('GET', '/api/courses')).statusCode, 401);
  assert.equal(
    (
      await call('POST', '/api/auth/register', undefined, {
        name: 'Uninvited',
        email: 'uninvited@midad.test',
        password: 'TestingPassword2026!',
        role: 'TEACHER',
      })
    ).statusCode,
    403
  );
  assert.equal(
    (
      await app.inject({
        method: 'OPTIONS',
        url: '/api/courses',
        headers: { origin: 'https://untrusted.example', 'access-control-request-method': 'GET' },
      })
    ).headers['access-control-allow-origin'],
    undefined
  );
});

test('administration creates monthly courses and controls enrollment', async () => {
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  await prisma.studentProfile.updateMany({
    where: { userId: actors.student.id },
    data: { parentId: parent.id },
  });
  const body = {
    title: 'Arabic foundations',
    description: 'An Arabic learning course for children.',
    ageGroup: '8–10',
    price: 0,
    maxStudents: 10,
    teacherId: teacher.id,
    month: new Date(Date.now() + 86400000).toISOString().slice(0, 7),
  };
  assert.equal((await call('POST', '/api/courses', 'student', body)).statusCode, 403);
  assert.equal((await call('POST', '/api/courses', 'teacher', body)).statusCode, 403);
  freeId = (await call('POST', '/api/admin/courses', 'admin', body)).json().data.id;
  paidId = (await call('POST', '/api/admin/courses', 'admin', { ...body, price: 19 })).json().data
    .id;
  assert.equal(
    (await call('POST', '/api/enrollments', 'student', { courseId: paidId })).statusCode,
    403
  );
  assert.equal((await call('GET', `/api/courses/${freeId}/lessons`, 'student')).statusCode, 403);
  assert.equal(
    (await call('POST', '/api/payments/create-checkout', 'student', { courseId: freeId }))
      .statusCode,
    403
  );
  assert.equal((await enroll(freeId, 'student')).statusCode, 201);
});

test('administration accepts flexible course ages and keeps existing ranges', async () => {
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const body = {
    title: 'Flexible ages',
    description: 'Course with a custom age range',
    teacherId: teacher.id,
    ageGroup: '6-9',
    month: new Date().toISOString().slice(0, 7),
    price: 0,
    maxStudents: 10,
  };
  const created = await call('POST', '/api/admin/courses', 'admin', body);
  assert.equal(created.statusCode, 201, created.body);
  const id = created.json().data.id;
  assert.equal(created.json().data.ageGroup, '6–9');
  assert.equal(
    (await call('POST', '/api/admin/courses', 'admin', { ...body, ageGroup: '12–7' })).statusCode,
    400
  );
  assert.equal(
    (await call('POST', '/api/admin/courses', 'admin', { ...body, ageGroup: '3–16' })).statusCode,
    400
  );
  assert.equal(
    (await call('PATCH', `/api/admin/courses/${id}`, 'admin', { ageGroup: '6–11' })).statusCode,
    200
  );
  assert.equal((await prisma.course.findUniqueOrThrow({ where: { id } })).ageGroup, '6–11');
  assert.equal((await prisma.course.findUniqueOrThrow({ where: { id: freeId } })).ageGroup, '8–10');
});

test('course material and quiz ownership are enforced and written answers reach teacher review', async () => {
  const content = await call('POST', `/api/courses/${freeId}/lessons`, 'admin', {
    title: 'Arabic words',
    description: 'Practice words',
    type: 'EXERCISE',
    contentUrl: 'https://example.com',
    duration: 10,
  });
  assert.equal(content.statusCode, 201, content.body);
  quizId = (
    await call('POST', `/api/content/${content.json().data.id}/quiz`, 'admin', {
      title: 'Words quiz',
    })
  ).json().data.id;
  questionId = (
    await call('POST', `/api/quiz/${quizId}/questions`, 'admin', {
      text: 'Meaning of مرحباً?',
      options: ['Hello', 'Goodbye'],
      correctAnswer: 'Hello',
      points: 1,
    })
  ).json().data.id;
  writtenId = (
    await call('POST', `/api/quiz/${quizId}/questions`, 'admin', {
      text: 'Write an Arabic word',
      questionType: 'WRITTEN',
      points: 1,
    })
  ).json().data.id;
  assert.equal((await call('GET', `/api/quiz/${quizId}`, 'outsider')).statusCode, 403);
  assert.equal((await call('GET', `/api/quiz/${quizId}`, 'otherTeacher')).statusCode, 403);
  const visible = (await call('GET', `/api/quiz/${quizId}`, 'student')).json().data;
  assert.equal(visible.questions[0].correctAnswer, undefined);
  const submitted = await call('POST', `/api/quiz/${quizId}/submit`, 'student', {
    answers: { [questionId]: 'Hello', [writtenId]: 'مرحباً' },
  });
  assert.equal(submitted.statusCode, 201, submitted.body);
  resultId = submitted.json().data.id;
  assert.equal(submitted.json().data.status, 'PENDING_REVIEW');
  const pending = (await call('GET', '/api/teacher/pending-reviews', 'teacher')).json().data;
  assert.equal(pending.length, 1);
  assert.equal(
    (
      await call('PATCH', `/api/teacher/answers/${pending[0].id}/grade`, 'otherTeacher', {
        pointsAwarded: 1,
      })
    ).statusCode,
    404
  );
  const graded = await call('PATCH', `/api/teacher/answers/${pending[0].id}/grade`, 'teacher', {
    pointsAwarded: 1,
    feedback: 'Well done',
  });
  assert.equal(graded.json().data.score, 100);
  assert.equal(graded.json().data.status, 'COMPLETE');
});

test('family association is controlled by administration', async () => {
  assert.equal(
    (
      await call('POST', '/api/parent/link-child', 'parent', {
        childEmail: actors.student.email,
        linkCode: 'wrong',
      })
    ).statusCode,
    403
  );
  assert.equal(
    (await call('POST', '/api/account/parent-link-code', 'student', {})).statusCode,
    403
  );
  assert.equal(
    (
      await call('DELETE', '/api/parent/unlink-child', 'parent', {
        childEmail: actors.student.email,
      })
    ).statusCode,
    403
  );
  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  assert.equal(
    (
      await call('PATCH', `/api/admin/students/${student.id}/parent`, 'admin', {
        parentId: parent.id,
      })
    ).statusCode,
    200
  );
  assert.ok(
    (await call('GET', '/api/parent/overview', 'parent'))
      .json()
      .data.children.some((c) => c.id === student.id)
  );
});

test('signed Stripe webhooks grant paid access once without a browser redirect', async () => {
  const student = await prisma.studentProfile.findUnique({ where: { userId: actors.student.id } });
  const payload = JSON.stringify({
    id: 'evt_preview',
    object: 'event',
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_test_preview',
        object: 'checkout.session',
        payment_status: 'paid',
        amount_total: 1900,
        currency: 'usd',
        client_reference_id: actors.student.id,
        metadata: { courseId: paidId, userId: actors.student.id, studentId: student.id },
      },
    },
  });
  const stripe = new Stripe('sk_test_preview');
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET!,
  });
  const send = (sig: string) =>
    app.inject({
      method: 'POST',
      url: '/api/payments/webhook',
      payload,
      headers: { 'content-type': 'application/json', 'stripe-signature': sig },
    });
  assert.equal((await send('invalid')).statusCode, 400);
  for (let i = 0; i < 2; i++) {
    const res = await send(signature);
    assert.equal(res.statusCode, 200, res.body);
  }
  assert.equal(await prisma.payment.count({ where: { providerPaymentId: 'cs_test_preview' } }), 1);
  assert.equal((await call('GET', `/api/courses/${paidId}/lessons`, 'student')).statusCode, 200);
});

test('classroom creation is restricted and actual signed attendance is recorded once', async () => {
  assert.equal(
    (await call('POST', '/api/sessions/create', 'student', { roomName: freeId })).statusCode,
    403
  );
  assert.equal(
    (await call('POST', '/api/sessions/create', 'otherTeacher', { roomName: freeId })).statusCode,
    403
  );
  sessionId = (await fixtureSession(freeId, 'First live class', 30)).id;
  assert.equal(
    (await call('PATCH', `/api/sessions/${sessionId}/start`, 'teacher', {})).statusCode,
    200
  );
  assert.equal(createdRoomCapacity, 22); // Ten students, ten family observers, the teacher and administration.
  const payload = JSON.stringify({
    event: 'participant_joined',
    room: { name: `class-${sessionId}` },
    participant: { identity: actors.student.id },
  });
  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET);
  token.sha256 = createHash('sha256').update(payload).digest('base64');
  const auth = await token.toJwt();
  const send = () =>
    app.inject({
      method: 'POST',
      url: '/api/sessions/webhook',
      payload,
      headers: { 'content-type': 'application/webhook+json', authorization: auth },
    });
  for (let i = 0; i < 2; i++) {
    const res = await send();
    assert.equal(res.statusCode, 200, res.body);
  }
  await prisma.classSession.update({ where: { id: sessionId }, data: { status: 'COMPLETED' } });
  const me = (await call('GET', '/api/students/me', 'student')).json().data;
  assert.equal(me.lessonsCompleted, 1);
  assert.ok(me.totalPoints >= 10);
  assert.equal((await call('GET', '/api/students/me', 'outsider')).json().data.lessonsCompleted, 0);
  assert.equal(await prisma.sessionAttendance.count(), 1);
});

test('password reset is single-use and revokes previous sessions', async () => {
  const token = 'a'.repeat(64);
  await prisma.passwordReset.create({
    data: {
      userId: actors.outsider.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  assert.equal(
    (
      await call('POST', '/api/auth/reset-password', undefined, {
        token,
        password: 'NewTestingPassword2026!',
      })
    ).statusCode,
    200
  );
  assert.equal((await call('GET', '/api/auth/me', 'outsider')).statusCode, 401);
  assert.equal(
    (
      await call('POST', '/api/auth/reset-password', undefined, {
        token,
        password: 'NewTestingPassword2026!',
      })
    ).statusCode,
    400
  );
  const refreshed = await prisma.user.findUniqueOrThrow({ where: { id: actors.outsider.id } });
  actors.outsider.token = app.jwt.sign({ id: refreshed.id, email: refreshed.email, role: refreshed.role, version: refreshed.tokenVersion });
});

test(
  'whiteboard rejects unauthorized viewers, blocks student edits and persists teacher drawings',
  { timeout: 15000 },
  async () => {
    const session = await fixtureSession(freeId, 'Whiteboard authorization');
    assert.equal((await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher', {})).statusCode, 200);
    await app.listen({ host: '127.0.0.1', port: 0 });
    whiteboard = (await import('../apps/api/src/ws-server')).startWhiteboardWebSocketServer(
      app.server,
      app
    );
    const address = app.server.address() as { port: number };
    const url = `ws://127.0.0.1:${address.port}/whiteboard-${freeId}`;
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.on('unexpected-response', (_req, res) => {
        try {
          assert.equal(res.statusCode, 401);
          res.destroy();
          ws.terminate();
          resolve();
        } catch (error) {
          reject(error);
        }
      });
      ws.on('open', () => {
        ws.terminate();
        reject(new Error('Anonymous whiteboard connection accepted'));
      });
      ws.on('error', () => {});
    });
    const connect = async (role: 'student' | 'teacher') => {
      const ticket = await call('POST', '/api/auth/whiteboard-ticket', role, { roomName: `whiteboard-${freeId}` });
      assert.equal(ticket.statusCode, 200);
      const token = ticket.json().data.token;
      const ws = new WebSocket(`${url}?token=${token}`);
      await once(ws, 'message'); // Server handshake means permissions and document are loaded.
      return ws;
    };
    const student = await connect('student');
    const teacher = await connect('teacher');
    const update = (key: string) => {
      const doc = new Y.Doc();
      doc.getMap('drawing').set(key, true);
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, 0);
      sync.writeUpdate(enc, Y.encodeStateAsUpdate(doc));
      doc.destroy();
      return encoding.toUint8Array(enc);
    };
    student.send(update('blocked'));
    const broadcast = once(teacher, 'message');
    teacher.send(update('allowed'));
    await broadcast;
    assert.equal(
      (
        await call('POST', '/api/sessions/drawing-permission', 'teacher', {
          roomName: freeId,
          studentId: actors.student.id,
          canDraw: true,
        })
      ).statusCode,
      200
    );
    const granted = once(teacher, 'message');
    student.send(update('studentAllowed'));
    await granted;
    assert.equal(
      (
        await call('POST', '/api/sessions/drawing-permission', 'teacher', {
          roomName: freeId,
          studentId: actors.student.id,
          canDraw: false,
        })
      ).statusCode,
      200
    );
    student.send(update('revokedWhileConnected'));
    const marker = once(teacher, 'message');
    teacher.send(update('afterRevocation'));
    await marker;
    const closedStudent = once(student, 'close');
    student.close();
    await closedStudent;
    const closedTeacher = once(teacher, 'close');
    teacher.close();
    await closedTeacher;
    await whiteboard.close();
    whiteboard = undefined;
    assert.equal((await call('POST', '/api/sessions/end', 'teacher', { roomName: freeId })).statusCode, 200);
    const saved = await prisma.whiteboardDocument.findUniqueOrThrow({
      where: { courseId: freeId },
    });
    const restored = new Y.Doc();
    Y.applyUpdate(restored, saved.state);
    assert.equal(restored.getMap('drawing').get('allowed'), true);
    assert.equal(restored.getMap('drawing').get('blocked'), undefined);
    assert.equal(restored.getMap('drawing').get('studentAllowed'), true);
    assert.equal(restored.getMap('drawing').get('revokedWhileConnected'), undefined);
    assert.equal(restored.getMap('drawing').get('afterRevocation'), true);
    restored.destroy();
  }
);

test('shared material and drawing grants survive re-entry and only the course teacher can change them', async () => {
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: actors.teacher.id } });
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const course = await prisma.course.create({ data: {
    title: 'مواد مخصصة', description: 'دورة تحقق مستقلة', teacherId: teacher.id,
    ageGroup: '8–10', level: 'beginner', price: 0,
    enrollments: { create: { studentId: student.id } },
  } });
  const path = `/api/sessions/state/${course.id}`;
  const material = await prisma.courseContent.create({
    data: {
      courseId: course.id, title: 'درس', description: 'مادة الحصة المخصصة', type: 'PDF',
      contentUrl: 'https://example.com/lesson.pdf', duration: 5, order: 99,
    },
  });
  const planned = await prisma.classSession.create({
    data: {
      courseId: course.id, teacherId: course.teacherId, title: 'حصة المواد',
      scheduledAt: new Date(), status: 'LIVE',
      materials: { create: { contentId: material.id, order: 0, title: material.title,
        type: material.type, contentUrl: material.contentUrl, description: material.description } },
    },
  });
  assert.equal((await call('GET', path, 'outsider')).statusCode, 403);
  assert.equal((await call('PATCH', path, 'student', { pdfPage: 2 })).statusCode, 403);
  assert.equal((await call('PATCH', path, 'otherTeacher', { pdfPage: 2 })).statusCode, 403);
  assert.equal((await call('POST', '/api/upload', 'teacher')).statusCode, 403);
  assert.equal(
    (
      await call('PATCH', path, 'teacher', {
        sharedDoc: { url: 'javascript:alert(1)', name: 'Invalid', docType: 'pdf' },
      })
    ).statusCode,
    400
  );
  assert.equal(
    (await call('PATCH', path, 'teacher', {
      sharedDoc: { url: 'https://example.com/unassigned.pdf', name: 'درس آخر', docType: 'pdf' },
    })).statusCode,
    403
  );
  assert.equal(
    (
      await call('PATCH', path, 'teacher', {
        sharedDoc: { url: 'https://example.com/lesson.pdf', name: 'درس', docType: 'pdf' },
        pdfPage: 3,
      })
    ).statusCode,
    200
  );
  const state = (await call('GET', path, 'student')).json().data;
  assert.equal(state.pdfPage, 3);
  assert.equal(state.sharedDoc.name, 'درس');
  assert.equal(state.canDraw, false);
  assert.equal(
    (
      await call('POST', '/api/sessions/drawing-permission', 'teacher', {
        roomName: course.id,
        studentId: actors.student.id,
        canDraw: true,
      })
    ).statusCode,
    200
  );
  assert.equal((await call('GET', path, 'student')).json().data.canDraw, true);
  assert.equal(
    (
      await call('POST', '/api/sessions/drawing-permission', 'teacher', {
        roomName: course.id,
        studentId: actors.student.id,
        canDraw: false,
      })
    ).statusCode,
    200
  );
  assert.equal((await call('GET', path, 'student')).json().data.canDraw, false);
  await prisma.classSession.update({ where: { id: planned.id }, data: { status: 'COMPLETED' } });
});

test('a delayed room-finished webhook cannot close a later class in the same course', async () => {
  const teacher = await prisma.teacherProfile.findUnique({ where: { userId: actors.teacher.id } });
  const later = await prisma.classSession.create({
    data: {
      courseId: freeId,
      teacherId: teacher.id,
      title: 'Later class',
      scheduledAt: new Date(),
      status: 'LIVE',
      liveKitRoomId: 'class-later',
    },
  });
  const payload = JSON.stringify({ event: 'room_finished', room: { name: `class-${sessionId}` } });
  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET);
  token.sha256 = createHash('sha256').update(payload).digest('base64');
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/sessions/webhook',
        headers: { 'content-type': 'application/webhook+json', authorization: await token.toJwt() },
        payload,
      })
    ).statusCode,
    200
  );
  assert.equal((await prisma.classSession.findUnique({ where: { id: later.id } })).status, 'LIVE');
});

test('learning completion and private notes persist without XP, leaking to reports or bypassing enrollment', async () => {
  const content = await prisma.courseContent.findFirstOrThrow({ where: { courseId: freeId } });
  const path = `/api/learning/lessons/${content.id}`;
  const list = `/api/learning/courses/${freeId}`;
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const beforePoints = student.totalPoints;
  assert.equal((await call('PATCH', path, undefined, { note: 'anonymous' })).statusCode, 401);
  assert.equal((await call('GET', list, 'teacher')).statusCode, 403);
  assert.equal((await call('GET', list, 'parent')).statusCode, 403);
  assert.equal((await call('PATCH', path, 'teacher', { completed: true })).statusCode, 403);
  assert.equal((await call('PATCH', path, 'student', { note: 'x'.repeat(5001) })).statusCode, 400);
  assert.equal(
    (await call('PATCH', path, 'student', { studentId: 'other', note: 'attempt' })).statusCode,
    400
  );
  assert.equal((await call('PATCH', path, 'student', {})).statusCode, 400);
  const note = 'ملاحظة خاصة لا تظهر للمعلم أو ولي الأمر';
  assert.equal((await call('PATCH', path, 'student', { note })).statusCode, 200);
  assert.equal((await call('PATCH', path, 'student', { completed: true })).statusCode, 200);
  assert.equal((await call('PATCH', path, 'student', { completed: true })).statusCode, 200);
  const saved = (await call('GET', list, 'student')).json().data;
  assert.equal(saved.length, 1);
  assert.equal(saved[0].note, note);
  assert.ok(saved[0].completedAt);
  const own = (await call('GET', '/api/students/me', 'student'))
    .json()
    .data.materialProgress.find((course) => course.courseId === freeId);
  assert.equal(own.completed, 1);
  assert.equal(own.total, 1);
  assert.equal(own.nextLesson, null);
  const teacher = await call('GET', '/api/teacher/students', 'teacher');
  assert.equal(
    teacher.json().data.find((row) => row.email === actors.student.email && row.courseId === freeId)
      .materialsCompleted,
    1
  );
  assert.ok(!teacher.body.includes(note));
  const parent = await call('GET', '/api/parent/overview', 'parent');
  assert.ok(!parent.body.includes(note));
  assert.equal(
    parent
      .json()
      .data.children.find((c) => c.email === actors.student.email)
      .materialProgress.find((course) => course.courseId === freeId).completed,
    1
  );
  assert.equal(
    (await prisma.studentProfile.findUniqueOrThrow({ where: { id: student.id } })).totalPoints,
    beforePoints
  );
  await prisma.enrollment.update({
    where: { courseId_studentId: { courseId: freeId, studentId: student.id } },
    data: { status: 'PAUSED' },
  });
  assert.equal((await call('GET', list, 'student')).statusCode, 403);
  assert.equal(
    (await call('PATCH', path, 'student', { note: 'should not change' })).statusCode,
    403
  );
  await prisma.enrollment.update({
    where: { courseId_studentId: { courseId: freeId, studentId: student.id } },
    data: { status: 'ACTIVE' },
  });
  assert.equal((await call('PATCH', path, 'student', { completed: false })).statusCode, 200);
  assert.equal((await call('GET', list, 'student')).json().data[0].note, note);
  const changed = (await call('GET', '/api/students/me', 'student'))
    .json()
    .data.materialProgress.find((course) => course.courseId === freeId);
  assert.equal(changed.completed, 0);
  assert.equal(changed.nextLesson.id, content.id);
  const familyParent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  const registered = await call('POST', '/api/admin/students', 'admin', {
    name: 'Another student',
    username: 'private-notes-other',
    password: 'TestingPassword2026!',
    parentId: familyParent.id,
    age: 11,
  });
  assert.equal(registered.statusCode, 201, registered.body);
  const login = (
    await call('POST', '/api/auth/login', undefined, {
      email: 'private-notes-other',
      password: 'TestingPassword2026!',
    })
  ).json().data;
  actors.noteStudent = { id: login.user.id, token: login.token, email: login.user.email };
  assert.equal((await call('GET', list, 'noteStudent')).statusCode, 403);
  assert.equal((await enroll(freeId, 'noteStudent')).statusCode, 201);
  assert.deepEqual((await call('GET', list, 'noteStudent')).json().data, []);
  assert.equal(
    (await call('PATCH', path, 'noteStudent', { note: 'other student note' })).statusCode,
    200
  );
  assert.equal((await call('GET', list, 'student')).json().data[0].note, note);
});

test('the last free seat cannot be oversold across the two enrollment endpoints', async () => {
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const course = await prisma.course.create({
    data: {
      teacherId: teacher.id,
      title: 'Single seat',
      description: 'Concurrency test',
      ageGroup: '8-10',
      level: 'beginner',
      price: 0,
      maxStudents: 1,
    },
  });
  const [one, two] = await Promise.all([
    enroll(course.id, 'student'),
    enroll(course.id, 'noteStudent'),
  ]);
  assert.equal([one, two].filter((r) => r.statusCode === 409).length, 1);
  assert.equal(
    await prisma.enrollment.count({ where: { courseId: course.id, status: 'ACTIVE' } }),
    1
  );
  const active = await prisma.enrollment.findFirstOrThrow({ where: { courseId: course.id } });
  await prisma.enrollment.update({ where: { id: active.id }, data: { status: 'CANCELLED' } });
  const actor = one.statusCode === 201 ? 'student' : 'noteStudent';
  assert.equal((await enroll(course.id, actor)).statusCode, 201);
  assert.equal(await prisma.enrollment.count({ where: { courseId: course.id } }), 1);
});

test('course counters include active students only and full courses expose zero available seats', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const other = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.noteStudent.id },
  });
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const course = await prisma.course.create({
    data: {
      teacherId: teacher.id,
      title: 'Counter fixture',
      month: new Date().toISOString().slice(0, 7),
      description: 'Counts test',
      ageGroup: '8-10',
      level: 'beginner',
      price: 0,
      maxStudents: 1,
    },
  });
  await prisma.enrollment.createMany({
    data: [
      { courseId: course.id, studentId: student.id, status: 'ACTIVE' },
      { courseId: course.id, studentId: other.id, status: 'PAUSED' },
    ],
  });
  const browse = (await call('GET', '/api/courses/browse', 'student'))
    .json()
    .data.find((c) => c.id === course.id);
  assert.equal(browse.studentCount, 1);
  assert.equal(browse.availableSeats, 0);
  assert.equal(
    (await call('GET', '/api/courses', 'teacher')).json().data.find((c) => c.id === course.id)
      ._count.enrollments,
    1
  );
  assert.equal((await enroll(course.id, 'noteStudent')).statusCode, 409);
  await prisma.enrollment.updateMany({
    where: { courseId: course.id, status: 'ACTIVE' },
    data: { status: 'COMPLETED' },
  });
  assert.equal(
    (await call('GET', '/api/courses/browse', 'parent')).json().data.find((c) => c.id === course.id)
      .studentCount,
    0
  );
  assert.equal((await enroll(course.id, 'noteStudent')).statusCode, 201);
});

test('only completed post-enrollment classes count toward attendance, consistently for student and parent', async () => {
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const course = await prisma.course.create({
    data: {
      teacherId: teacher.id,
      title: 'Attendance fixture',
      description: 'Attendance test',
      ageGroup: '8-10',
      level: 'beginner',
      price: 0,
    },
  });
  await prisma.enrollment.create({
    data: {
      courseId: course.id,
      studentId: student.id,
      enrolledAt: new Date(Date.now() - 86400000),
    },
  });
  for (const status of ['SCHEDULED', 'LIVE', 'CANCELLED', 'COMPLETED'] as const)
    await prisma.classSession.create({
      data: {
        courseId: course.id,
        teacherId: teacher.id,
        title: status,
        status,
        scheduledAt: new Date(Date.now() - 60000),
      },
    });
  await prisma.classSession.create({
    data: {
      courseId: course.id,
      teacherId: teacher.id,
      title: 'Before enrollment',
      status: 'COMPLETED',
      scheduledAt: new Date(Date.now() - 172800000),
    },
  });
  const own = (await call('GET', '/api/students/me', 'student')).json().data;
  const counts = own.courseProgress.find((c) => c.courseId === course.id);
  assert.equal(counts.total, 1);
  assert.equal(counts.completed, 0);
  assert.deepEqual(
    own.recentSessions.filter((s) => s.courseTitle === course.title).map((s) => s.title),
    ['COMPLETED']
  );
  const parent = (await call('GET', '/api/parent/overview', 'parent'))
    .json()
    .data.children.find((c) => c.email === actors.student.email)
    .courseProgress.find((c) => c.courseId === course.id);
  assert.equal(parent.total, 1);
  assert.equal(parent.completed, 0);
});

test('paid checkout holds the last seat, releases on signed expiry and never reactivates cancelled access on replay', async () => {
  const { startPaidCheckout, fulfillCheckout } = await import('../apps/api/src/routes/payments');
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const other = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.noteStudent.id },
  });
  const course = await prisma.course.create({
    data: {
      teacherId: teacher.id,
      title: 'Paid last seat',
      description: 'Paid capacity test',
      ageGroup: '8-10',
      level: 'beginner',
      price: 19,
      maxStudents: 1,
    },
  });
  let requested: any;
  await startPaidCheckout(
    course,
    student.id,
    actors.student.id,
    actors.student.email,
    async (params) => {
      requested = params;
      return { id: 'cs_seat_expire', url: 'https://checkout.stripe.test/seat' } as any;
    }
  );
  assert.ok(requested.expires_at > Date.now() / 1000 + 30 * 60);
  await assert.rejects(
    startPaidCheckout(
      course,
      other.id,
      actors.noteStudent.id,
      actors.noteStudent.email,
      async () => {
        throw new Error('Provider must not be called');
      }
    ),
    (e: any) => e.statusCode === 409
  );
  const payload = JSON.stringify({
    id: 'evt_expired',
    object: 'event',
    type: 'checkout.session.expired',
    data: { object: { id: 'cs_seat_expire', object: 'checkout.session' } },
  });
  const signature = new Stripe('sk_test_preview').webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET!,
  });
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/payments/webhook',
        payload,
        headers: { 'content-type': 'application/json', 'stripe-signature': 'invalid' },
      })
    ).statusCode,
    400
  );
  assert.equal(await prisma.seatReservation.count({ where: { courseId: course.id } }), 1);
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/payments/webhook',
        payload,
        headers: { 'content-type': 'application/json', 'stripe-signature': signature },
      })
    ).statusCode,
    200
  );
  await assert.rejects(
    startPaidCheckout(
      course,
      other.id,
      actors.noteStudent.id,
      actors.noteStudent.email,
      async () => {
        throw new Error('Provider unavailable');
      }
    )
  );
  assert.equal(await prisma.seatReservation.count({ where: { courseId: course.id } }), 0);
  await startPaidCheckout(
    course,
    other.id,
    actors.noteStudent.id,
    actors.noteStudent.email,
    async () => ({ id: 'cs_seat_paid', url: 'https://checkout.stripe.test/seat' }) as any
  );
  const paid = {
    id: 'cs_seat_paid',
    payment_status: 'paid',
    amount_total: 1900,
    currency: 'usd',
    client_reference_id: actors.noteStudent.id,
    metadata: { courseId: course.id, userId: actors.noteStudent.id, studentId: other.id },
  } as any;
  const result = await fulfillCheckout(paid);
  assert.equal(result.requiresReview, false);
  assert.equal(await prisma.seatReservation.count({ where: { courseId: course.id } }), 0);
  await prisma.enrollment.update({
    where: { id: result.enrollment!.id },
    data: { status: 'CANCELLED' },
  });
  await fulfillCheckout(paid);
  assert.equal(
    (await prisma.enrollment.findUniqueOrThrow({ where: { id: result.enrollment!.id } })).status,
    'CANCELLED'
  );
  assert.equal(await prisma.payment.count({ where: { providerPaymentId: paid.id } }), 1);
});

test('parent application checkout records payment once and confirms only after Stripe reports paid', async () => {
  const { startPaidCheckout, fulfillCheckout } = await import('../apps/api/src/routes/payments');
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: actors.teacher.id } });
  const child = await prisma.user.create({ data: { name: 'Phase 3 child', email: `phase3-${randomUUID()}@midad.test`, role: 'STUDENT', passwordHash: 'not-a-login-hash', studentProfile: { create: { age: 8, parentId: parent.id } } }, include: { studentProfile: true } });
  const course = await prisma.course.create({ data: { title: 'Phase 3 paid course', description: 'Checkout verification', teacherId: teacher.id, level: 'beginner', ageGroup: '8–10', price: 19, maxStudents: 1, month: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit' }).format(new Date()), onlinePaymentEnabled: true } });
  const application = await prisma.courseApplication.create({ data: { parentId: parent.id, studentId: child.studentProfile.id, courseId: course.id, status: 'PAYMENT_READY', quotedAmount: 19, currency: 'USD' } });
  await assert.rejects(startPaidCheckout(course, child.studentProfile.id, actors.otherParent.id, actors.otherParent.email, async () => { throw Error('Provider should not be called'); }, application.id), (e: any) => e.statusCode === 409);
  let requested: any;
  await startPaidCheckout(course, child.studentProfile.id, actors.parent.id, actors.parent.email, async params => { requested = params; return { id: 'cs_phase3_parent', url: 'https://checkout.stripe.test/parent' } as any; }, application.id);
  assert.equal(requested.metadata.applicationId, application.id);
  assert.equal((await prisma.courseApplication.findUniqueOrThrow({ where: { id: application.id } })).status, 'PAYMENT_READY');
  const session = { id: 'cs_phase3_parent', payment_status: 'paid', amount_total: 1900, currency: 'usd', client_reference_id: actors.parent.id, metadata: { courseId: course.id, studentId: child.studentProfile.id, userId: actors.parent.id, applicationId: application.id } } as any;
  const first = await fulfillCheckout(session);
  assert.equal(first.status, 'APPROVED');
  await fulfillCheckout(session);
  assert.equal(await prisma.payment.count({ where: { providerPaymentId: session.id } }), 1);
  assert.equal((await prisma.courseApplication.findUniqueOrThrow({ where: { id: application.id } })).paymentStatus, 'PAID');
  assert.equal((await prisma.enrollment.findUniqueOrThrow({ where: { courseId_studentId: { courseId: course.id, studentId: child.studentProfile.id } } })).status, 'ACTIVE');
});

test('a legacy paid checkout without a seat is recorded for review instead of overselling', async () => {
  const { fulfillCheckout } = await import('../apps/api/src/routes/payments');
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const other = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.noteStudent.id },
  });
  const course = await prisma.course.create({
    data: {
      teacherId: teacher.id,
      title: 'Legacy paid full',
      description: 'Legacy checkout test',
      ageGroup: '8-10',
      level: 'beginner',
      price: 19,
      maxStudents: 1,
    },
  });
  await prisma.enrollment.create({ data: { courseId: course.id, studentId: student.id } });
  const result = await fulfillCheckout({
    id: 'cs_legacy_full',
    payment_status: 'paid',
    amount_total: 1900,
    currency: 'usd',
    client_reference_id: actors.noteStudent.id,
    metadata: { courseId: course.id, userId: actors.noteStudent.id, studentId: other.id },
  } as any);
  assert.equal(result.requiresReview, true);
  assert.equal(result.enrollment, null);
  assert.equal(
    await prisma.enrollment.count({ where: { courseId: course.id, status: 'ACTIVE' } }),
    1
  );
  assert.equal(
    (await prisma.payment.findUniqueOrThrow({ where: { providerPaymentId: 'cs_legacy_full' } }))
      .requiresReview,
    true
  );
});

test('teachers can set capacity and payment review alerts remain scoped to the course owner', async () => {
  const body = {
    title: 'Configured capacity',
    description: 'Capacity through API',
    ageGroup: '8-10',
    price: 0,
    maxStudents: 2,
  };
  const created = await createCourse(body);
  assert.equal(created.statusCode, 201);
  assert.equal(created.json().data.maxStudents, 2);
  assert.equal((await createCourse({ ...body, maxStudents: 0 })).statusCode, 400);
  const reviews = (await call('GET', '/api/teacher/payment-reviews', 'teacher')).json().data;
  assert.equal(reviews.length, 1);
  assert.equal(reviews[0].providerPaymentId, 'cs_legacy_full');
  assert.deepEqual(
    (await call('GET', '/api/teacher/payment-reviews', 'otherTeacher')).json().data,
    []
  );
  assert.equal((await call('GET', '/api/teacher/payment-reviews', 'student')).statusCode, 403);
});

test('room completion clears grants once, keeps the saved board and ignores delayed events', async () => {
  const course = (
    await createCourse({
      title: 'Class lifecycle',
      description: 'Class lifecycle integration',
      price: 0,
    })
  ).json().data;
  assert.equal((await enroll(course.id, 'student')).statusCode, 201);
  const schedule = async () => await fixtureSession(course.id, 'Lifecycle session');
  const first = await schedule();
  const second = await schedule();
  const started = await Promise.all([
    call('PATCH', `/api/sessions/${first.id}/start`, 'teacher', {}),
    call('PATCH', `/api/sessions/${second.id}/start`, 'teacher', {}),
  ]);
  assert.deepEqual(started.map((r) => r.statusCode).sort(), [200, 409]);
  assert.equal(
    createdRooms.filter((name) => [first.id, second.id].some((id) => name === `class-${id}`))
      .length,
    1
  );
  const live = started.find((r) => r.statusCode === 200)!.json().data;
  const waiting = live.id === first.id ? second : first;
  assert.equal(
    (await call('PATCH', `/api/admin/sessions/${live.id}/cancel`, 'admin', {})).statusCode,
    409
  );
  assert.equal(
    (await call('PATCH', `/api/sessions/${live.id}/start`, 'teacher', {})).statusCode,
    200
  );
  assert.equal(createdRooms.filter((name) => name === live.liveKitRoomId).length, 1); // Re-entry never recreates a room.
  await call('POST', '/api/sessions/drawing-permission', 'teacher', {
    roomName: course.id,
    studentId: actors.student.id,
    canDraw: true,
  });
  await prisma.whiteboardDocument.create({
    data: { courseId: course.id, state: Buffer.from([0, 0]) },
  });
  const payload = JSON.stringify({ event: 'room_finished', room: { name: live.liveKitRoomId } });
  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET);
  token.sha256 = createHash('sha256').update(payload).digest('base64');
  const authorization = await token.toJwt();
  const notify = (auth: string) =>
    app.inject({
      method: 'POST',
      url: '/api/sessions/webhook',
      headers: { 'content-type': 'application/webhook+json', authorization: auth },
      payload,
    });
  assert.equal((await notify('invalid')).statusCode, 401);
  assert.equal(
    (await prisma.classSession.findUniqueOrThrow({ where: { id: live.id } })).status,
    'LIVE'
  );
  assert.equal((await notify(authorization)).statusCode, 200);
  assert.equal(
    (await prisma.classSession.findUniqueOrThrow({ where: { id: live.id } })).status,
    'COMPLETED'
  );
  {
    const res = await call('GET', `/api/sessions/state/${course.id}`, 'student');
    assert.equal(res.statusCode, 403, res.body);
  }
  assert.equal(await prisma.whiteboardDocument.count({ where: { courseId: course.id } }), 1);
  assert.equal(
    (await call('POST', '/api/sessions/join', 'student', { roomName: course.id })).statusCode,
    409
  );
  assert.equal(
    (await call('PATCH', `/api/sessions/${live.id}/start`, 'teacher', {})).statusCode,
    409
  );
  assert.equal(
    (await call('PATCH', `/api/sessions/${waiting.id}/start`, 'teacher', {})).statusCode,
    200
  );
  await call('POST', '/api/sessions/drawing-permission', 'teacher', {
    roomName: course.id,
    studentId: actors.student.id,
    canDraw: true,
  });
  assert.equal((await notify(authorization)).statusCode, 200);
  assert.equal(
    (await prisma.classSession.findUniqueOrThrow({ where: { id: waiting.id } })).status,
    'LIVE'
  );
  assert.equal(
    (await call('GET', `/api/sessions/state/${course.id}`, 'student')).json().data.canDraw,
    true
  );
  assert.equal(
    (await call('POST', '/api/sessions/end', 'otherTeacher', { roomName: course.id })).statusCode,
    403
  );
  assert.equal(
    (await call('POST', '/api/sessions/end', 'teacher', { roomName: course.id })).statusCode,
    200
  );
  assert.equal(deletedRooms.filter((name) => name === `class-${waiting.id}`).length, 1);
  {
    const res = await call('GET', `/api/sessions/state/${course.id}`, 'student');
    assert.equal(res.statusCode, 403, res.body);
  }
  await call('POST', '/api/sessions/end', 'teacher', { roomName: course.id });
  assert.equal(deletedRooms.filter((name) => name === `class-${waiting.id}`).length, 1);
});

test('provider failures do not mark a scheduled class live or recreate an expired live room', async () => {
  const course = (
    await createCourse({
      title: 'Provider failure',
      description: 'Provider failure integration',
      price: 0,
    })
  ).json().data;
  const session = await fixtureSession(course.id, 'Provider test');
  const create = RoomServiceClient.prototype.createRoom;
  try {
    RoomServiceClient.prototype.createRoom = async () => {
      throw new Error('Provider unavailable');
    };
    assert.equal(
      (await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher', {})).statusCode,
      500
    );
    assert.equal(
      (await prisma.classSession.findUniqueOrThrow({ where: { id: session.id } })).status,
      'SCHEDULED'
    );
  } finally {
    RoomServiceClient.prototype.createRoom = create;
  }
  assert.equal(
    (await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher', {})).statusCode,
    200
  );
  const before = createdRooms.length;
  const list = RoomServiceClient.prototype.listRooms;
  try {
    RoomServiceClient.prototype.listRooms = async () => [];
    assert.equal(
      (await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher', {})).statusCode,
      409
    );
    assert.equal(createdRooms.length, before);
    assert.equal(
      (await call('POST', '/api/sessions/join', 'student', { roomName: course.id })).statusCode,
      403
    );
  } finally {
    RoomServiceClient.prototype.listRooms = list;
  }
});

test('quiz submission validates every answer and snapshots survive teacher edits, concurrent grading and replay', async () => {
  const content = (
    await call('POST', `/api/courses/${freeId}/lessons`, 'admin', {
      title: 'Snapshot lesson',
      description: 'Quiz snapshot verification',
      type: 'EXERCISE',
      contentUrl: 'https://example.com/snapshot',
      duration: 10,
    })
  ).json().data;
  const quiz = (
    await call('POST', `/api/content/${content.id}/quiz`, 'admin', {
      title: 'Original quiz',
      passingScore: 70,
    })
  ).json().data;
  const create = async (body: any) =>
    (await call('POST', `/api/quiz/${quiz.id}/questions`, 'admin', body)).json().data;
  const mcq = await create({
    text: 'Original choice',
    options: ['A', 'B'],
    correctAnswer: 'A',
    points: 2,
  });
  const one = await create({ text: 'Original written one', questionType: 'WRITTEN', points: 2 });
  const two = await create({ text: 'Original written two', questionType: 'WRITTEN', points: 2 });
  const answers = { [mcq.id]: 'A', [one.id]: '  مرحباً  ', [two.id]: 'جواب ثان' };
  const initial = (await call('GET', `/api/quiz/${quiz.id}`, 'student')).json().data;
  for (const invalid of [
    {},
    { ...answers, [one.id]: '  ' },
    { ...answers, foreign: 'answer' },
    { ...answers, [mcq.id]: 'invented' },
    { ...answers, [one.id]: 'x'.repeat(10001) },
  ]) {
    assert.equal(
      (await call('POST', `/api/quiz/${quiz.id}/submit`, 'student', { answers: invalid }))
        .statusCode,
      400
    );
  }
  assert.equal(await prisma.studentQuizResult.count({ where: { quizId: quiz.id } }), 0);
  const submissionKey = randomUUID();
  const payload = { answers, submissionKey, quizRevision: initial.revision };
  const [first, repeat] = await Promise.all([
    call('POST', `/api/quiz/${quiz.id}/submit`, 'student', payload),
    call('POST', `/api/quiz/${quiz.id}/submit`, 'student', payload),
  ]);
  assert.equal(first.statusCode, 201, first.body);
  assert.equal(repeat.statusCode, 201, repeat.body);
  const result = first.json().data;
  assert.equal(result.id, repeat.json().data.id);
  assert.equal(await prisma.studentQuizResult.count({ where: { quizId: quiz.id } }), 1);
  assert.equal(
    (
      await call('POST', `/api/quiz/${quiz.id}/submit`, 'student', {
        ...payload,
        answers: { ...answers, [two.id]: 'different' },
      })
    ).statusCode,
    409
  );
  assert.equal(
    (
      await call('PATCH', `/api/quiz/${quiz.id}/questions/${one.id}`, 'admin', {
        text: 'Changed to choice',
        questionType: 'MCQ',
        options: ['X', 'Y'],
        correctAnswer: 'Y',
        points: 20,
      })
    ).statusCode,
    200
  );
  assert.equal(
    (
      await call('PATCH', `/api/quiz/${quiz.id}`, 'admin', {
        title: 'Changed quiz',
        passingScore: 90,
      })
    ).statusCode,
    200
  );
  assert.equal(
    (await call('DELETE', `/api/quiz/${quiz.id}/questions/${one.id}`, 'admin')).statusCode,
    409
  );
  assert.equal(
    (
      await call('POST', `/api/quiz/${quiz.id}/submit`, 'student', {
        ...payload,
        submissionKey: randomUUID(),
      })
    ).statusCode,
    409
  );
  const pending = (await call('GET', '/api/teacher/pending-reviews', 'teacher'))
    .json()
    .data.filter((a) => a.resultId === result.id);
  assert.equal(pending.length, 2);
  assert.equal(pending.find((a) => a.questionText === 'Original written one').points, 2);
  const beforePoints = (await call('GET', '/api/students/me', 'student')).json().data.totalPoints;
  const grades = await Promise.all(
    pending.map((a, i) =>
      call('PATCH', `/api/teacher/answers/${a.id}/grade`, 'teacher', {
        pointsAwarded: i + 1,
        feedback: 'ملاحظة محفوظة',
      })
    )
  );
  grades.forEach((r) => assert.equal(r.statusCode, 200, r.body));
  const saved = (await call('GET', '/api/students/results', 'student'))
    .json()
    .data.find((r) => r.id === result.id);
  assert.equal(saved.score, 83);
  assert.equal(saved.passed, true);
  assert.equal(saved.status, 'COMPLETE');
  assert.equal(saved.quizTitle, 'Original quiz');
  assert.equal(saved.passingScore, 70);
  const original = saved.answers.find((a) => a.questionId === one.id);
  assert.equal(original.text, 'Original written one');
  assert.equal(original.points, 2);
  assert.equal(original.questionType, 'WRITTEN');
  assert.equal(original.answerText, 'مرحباً');
  const replay = (await call('POST', `/api/quiz/${quiz.id}/submit`, 'student', payload)).json()
    .data;
  assert.equal(replay.score, 83);
  assert.equal(replay.status, 'COMPLETE');
  assert.equal(replay.id, result.id);
  assert.equal(
    (
      await call('PATCH', `/api/teacher/answers/${pending[0].id}/grade`, 'teacher', {
        pointsAwarded: 1,
        feedback: 'ملاحظة محفوظة',
      })
    ).statusCode,
    200
  );
  assert.equal(
    (
      await call('PATCH', `/api/teacher/answers/${pending[0].id}/grade`, 'teacher', {
        pointsAwarded: 2,
        feedback: 'changed',
      })
    ).statusCode,
    409
  );
  assert.equal(
    (await call('GET', '/api/students/me', 'student')).json().data.totalPoints,
    beforePoints + 20
  );
  const parent = (await call('GET', '/api/parent/overview', 'parent'))
    .json()
    .data.children.find((c) => c.email === actors.student.email)
    .quizResults.find((r) => r.id === result.id);
  assert.equal(parent.score, 83);
  assert.equal(parent.status, 'COMPLETE');
  assert.equal(parent.quizTitle, 'Original quiz');
  assert.equal(parent.answers, undefined);
  assert.ok(
    !(await call('GET', '/api/students/results', 'noteStudent'))
      .json()
      .data.some((r) => r.id === result.id)
  );
});

test('ambiguous answer choices and excessive question points are rejected; unanswered draft questions can be deleted', async () => {
  const content = (
    await call('POST', `/api/courses/${freeId}/lessons`, 'admin', {
      title: 'Validation lesson',
      description: 'Validation quiz',
      type: 'EXERCISE',
      contentUrl: 'https://example.com/validation',
      duration: 5,
    })
  ).json().data;
  const quiz = (
    await call('POST', `/api/content/${content.id}/quiz`, 'admin', { title: 'Validation quiz' })
  ).json().data;
  const body = { text: 'Choice', options: ['A', 'A'], correctAnswer: 'A' };
  assert.equal(
    (await call('POST', `/api/quiz/${quiz.id}/questions`, 'admin', body)).statusCode,
    400
  );
  assert.equal(
    (
      await call('POST', `/api/quiz/${quiz.id}/questions`, 'admin', {
        ...body,
        options: ['A', 'B'],
        points: 1001,
      })
    ).statusCode,
    400
  );
  const question = (
    await call('POST', `/api/quiz/${quiz.id}/questions`, 'admin', { ...body, options: ['A', 'B'] })
  ).json().data;
  assert.equal(
    (await call('DELETE', `/api/quiz/${quiz.id}/questions/${question.id}`, 'otherTeacher'))
      .statusCode,
    403
  );
  assert.equal(
    (await call('DELETE', `/api/quiz/${quiz.id}/questions/${question.id}`, 'admin')).statusCode,
    204
  );
});

test('verified users sharing one network have separate request limits; forged tokens and auth routes retain IP limits', async () => {
  const Fastify = (await import('fastify')).default;
  const jwt = (await import('@fastify/jwt')).default;
  const limiter = (await import('@fastify/rate-limit')).default;
  const { rateLimitKey } = await import('../apps/api/src/lib/rate-limit');
  const server = Fastify();
  await server.register(jwt, { secret: 'rate-limit-test-secret' });
  await server.register(limiter, {
    max: 2,
    timeWindow: '1 minute',
    keyGenerator: (req) => rateLimitKey(req, (token) => server.jwt.verify<{ id: string }>(token)),
  });
  server.get('/protected', async () => ({ ok: true }));
  server.get('/api/auth/check', async () => ({ ok: true }));
  const one = server.jwt.sign({ id: 'one' });
  const two = server.jwt.sign({ id: 'two' });
  const send = (token?: string, path = '/protected', remoteAddress = '10.5.5.1') =>
    server.inject({
      method: 'GET',
      url: path,
      remoteAddress,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  try {
    assert.equal((await send(one)).statusCode, 200);
    assert.equal((await send(one)).statusCode, 200);
    assert.equal((await send(one)).statusCode, 429);
    assert.equal((await send(two)).statusCode, 200);
    assert.equal((await send()).statusCode, 200);
    assert.equal((await send()).statusCode, 200);
    const forged = one.slice(0, one.lastIndexOf('.') + 1) + 'invalid';
    assert.equal((await send(forged)).statusCode, 429);
    assert.equal(
      (await send(server.jwt.sign({ id: 'expired' }, { expiresIn: -1 }))).statusCode,
      429
    );
    assert.equal((await send(one, '/api/auth/check', '10.5.5.2')).statusCode, 200);
    assert.equal((await send(one, '/api/auth/check', '10.5.5.2')).statusCode, 200);
    assert.equal((await send(two, '/api/auth/check', '10.5.5.2')).statusCode, 429);
  } finally {
    await server.close();
  }
});

test('browser login issues a protected cookie, enforces origin on writes, and scopes whiteboard tickets', async () => {
  const origin = 'http://localhost:3000';
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', remoteAddress,
    headers: { origin, 'x-midad-client': 'browser' },
    payload: { email: actors.parent.email, password: 'TestingPassword2026!' },
  });
  assert.equal(login.statusCode, 200);
  assert.equal(login.json().data.token, undefined);
  const cookie = String(login.headers['set-cookie']).split(';')[0];
  assert.match(String(login.headers['set-cookie']), /HttpOnly/);
  assert.equal((await app.inject({ method: 'GET', url: '/api/auth/me', remoteAddress,
    headers: { cookie } })).statusCode, 200);
  const ticketPath = '/api/auth/whiteboard-ticket';
  const badOrigin = await app.inject({ method: 'POST', url: ticketPath, remoteAddress,
    headers: { cookie, origin: 'https://attacker.example' }, payload: { roomName: 'whiteboard-preview-arabic' },
  });
  assert.equal(badOrigin.statusCode, 403);
  const ticket = await app.inject({ method: 'POST', url: ticketPath, remoteAddress,
    headers: { cookie, origin }, payload: { roomName: 'whiteboard-preview-arabic' },
  });
  // A parent cookie cannot obtain a whiteboard ticket for a group preview room.
  assert.equal(ticket.statusCode, 403);
  const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', remoteAddress,
    headers: { cookie, origin },
  });
  assert.match(String(logout.headers['set-cookie']), /Max-Age=0/);
});

test('new parent registration starts a browser session only for the allowed site', async () => {
  const payload = {
    name: 'New family', email: 'direct-parent@midad.test',
    password: 'TestingPassword2026!', role: 'parent', whatsappPhone: '+905001234567',
  };
  const denied = await app.inject({ method: 'POST', url: '/api/auth/register',
    headers: { origin: 'https://attacker.example', 'x-midad-client': 'browser' }, payload,
  });
  assert.equal(denied.statusCode, 403);
  assert.equal(await prisma.user.count({ where: { email: payload.email } }), 0);
  const created = await app.inject({ method: 'POST', url: '/api/auth/register',
    headers: { origin: 'http://localhost:3000', 'x-midad-client': 'browser' }, payload,
  });
  assert.equal(created.statusCode, 201, created.body);
  assert.equal(created.json().data.token, undefined);
  assert.equal(created.json().data.tokenVersion, undefined);
  assert.match(String(created.headers['set-cookie']), /HttpOnly/);
  const cookie = String(created.headers['set-cookie']).split(';')[0];
  const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
  assert.equal(me.statusCode, 200, me.body);
  assert.equal(me.json().data.email, payload.email);
});

test('public login and registration have tighter per-IP limits', async () => {
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await call('POST', '/api/auth/login', undefined, {
      email: 'missing@midad.test', password: 'incorrect-password',
    });
    assert.equal(response.statusCode, 401, response.body);
  }
  assert.equal((await call('POST', '/api/auth/login', undefined, {
    email: 'missing@midad.test', password: 'incorrect-password',
  })).statusCode, 429);
  assert.equal((await call('POST', '/api/auth/login', undefined, {
    email: 'another-missing@midad.test', password: 'incorrect-password',
  })).statusCode, 401);
  const deniedRole = {
    name: 'Public teacher', email: 'teacher-test@midad.test',
    password: 'TestingPassword2026!', role: 'teacher',
  };
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await call('POST', '/api/auth/register', undefined, deniedRole);
    assert.equal(response.statusCode, 403, response.body);
  }
  assert.equal((await call('POST', '/api/auth/register', undefined, deniedRole)).statusCode, 429);
  assert.equal((await call('POST', '/api/auth/register', undefined, {
    ...deniedRole, email: 'another-teacher-test@midad.test',
  })).statusCode, 403);
});

test('admin boundaries, parent registration and account creation cannot be bypassed', async () => {
  assert.equal((await call('GET', '/api/admin/overview')).statusCode, 401);
  for (const role of ['teacher', 'student', 'parent'])
    assert.equal((await call('GET', '/api/admin/overview', role)).statusCode, 403);
  assert.equal(
    (
      await call('POST', '/api/auth/register', undefined, {
        name: 'Public student',
        email: 'forbidden@midad.test',
        password: 'TestingPassword2026!',
        role: 'student',
      })
    ).statusCode,
    403
  );
  assert.equal(
    (
      await call('POST', '/api/auth/register', undefined, {
        name: 'Public parent',
        email: 'new-parent@midad.test',
        password: 'TestingPassword2026!',
        role: 'parent',
      })
    ).statusCode,
    400
  );
  const registered = await call('POST', '/api/auth/register', undefined, {
    name: 'Public parent',
    email: 'new-parent@midad.test',
    password: 'TestingPassword2026!',
    role: 'parent',
    whatsappPhone: '+905001234567',
  });
  assert.equal(registered.statusCode, 201, registered.body);
  assert.ok(!registered.body.includes('passwordHash'));
  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: registered.json().data.id },
  });
  assert.equal(
    (
      await call('POST', '/api/admin/students', 'teacher', {
        name: 'Child account',
        username: 'child.test',
        age: 8,
        parentId: parent.id,
        password: 'TestingPassword2026!',
      })
    ).statusCode,
    403
  );
  const created = await call('POST', '/api/admin/students', 'admin', {
    name: 'Child account',
    username: 'child.test',
    age: 8,
    parentId: parent.id,
    password: 'TestingPassword2026!',
  });
  assert.equal(created.statusCode, 201, created.body);
  const login = await call('POST', '/api/auth/login', undefined, {
    email: 'CHILD.TEST',
    password: 'TestingPassword2026!',
  });
  assert.equal(login.statusCode, 200, login.body);
  assert.equal(login.headers['cache-control'], 'no-store');
  assert.equal(login.json().data.user.role, 'STUDENT');
  const current = await app.inject({ method: 'GET', url: '/api/auth/me',
    headers: { authorization: `Bearer ${login.json().data.token}` }, remoteAddress });
  assert.equal(current.statusCode, 200);
  assert.equal(current.headers['cache-control'], 'no-store');
  assert.ok(!current.body.includes('parentLinkHash'));
  assert.equal(
    (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: created.json().data.id } }))
      .parentId,
    parent.id
  );
  assert.equal(
    (
      await call('POST', '/api/admin/students', 'admin', {
        name: 'Duplicate child',
        username: 'child.test',
        age: 8,
        parentId: parent.id,
        password: 'TestingPassword2026!',
      })
    ).statusCode,
    409
  );
  assert.equal(
    (
      await call('POST', '/api/courses/' + freeId + '/lessons', 'teacher', {
        title: 'Unauthorized material',
        description: 'Not permitted',
        type: 'PDF',
        contentUrl: 'https://example.com/file.pdf',
        duration: 10,
      })
    ).statusCode,
    403
  );
  const adminData = await call('GET', '/api/admin/overview', 'admin');
  assert.equal(adminData.statusCode, 200);
  assert.ok(!adminData.body.includes('passwordHash'));
});

test('monthly dates, teacher conflicts, capacity edits and reassignment are enforced', async () => {
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.otherTeacher.id },
  });
  const first = await call('POST', '/api/admin/courses', 'admin', {
    title: 'Monthly calendar',
    description: 'Schedule and assignment checks',
    teacherId: teacher.id,
    month: '2028-01',
    timeZone: 'Asia/Riyadh',
    ageGroup: '8–10',
    price: 30,
    maxStudents: 1,
  });
  assert.equal(first.statusCode, 201, first.body);
  const id = first.json().data.id;
  assert.equal(
    (
      await call('POST', '/api/sessions/schedule', 'teacher', {
        courseId: id,
        title: 'Teacher schedule',
        scheduledAt: '2028-01-10T10:00:00Z',
      })
    ).statusCode,
    403
  );
  assert.equal(
    (
      await call('POST', `/api/admin/courses/${id}/sessions`, 'admin', {
        title: 'Outside month',
        scheduledAt: '2028-02-01T10:00:00Z',
        durationMinutes: 50,
      })
    ).statusCode,
    400
  );
  // Jan 1 local time is still Dec 31 UTC: use the course timezone for the month.
  const session = await call('POST', `/api/admin/courses/${id}/sessions`, 'admin', {
    title: 'January local boundary',
    scheduledAt: '2027-12-31T22:00:00Z',
    durationMinutes: 50,
  });
  assert.equal(session.statusCode, 201, session.body);
  assert.equal(
    (
      await call('POST', `/api/admin/courses/${id}/sessions`, 'admin', {
        title: 'Overlapping',
        scheduledAt: '2027-12-31T22:30:00Z',
        durationMinutes: 50,
      })
    ).statusCode,
    409
  );
  assert.equal(
    (await call('PATCH', `/api/admin/courses/${id}`, 'admin', { month: '2028-02' })).statusCode,
    409
  );
  assert.equal((await enroll(id, 'student')).statusCode, 201);
  assert.equal((await enroll(id, 'student')).statusCode, 201);
  assert.equal((await enroll(id, 'noteStudent')).statusCode, 409);
  assert.equal(
    (await call('PATCH', `/api/admin/courses/${id}`, 'admin', { maxStudents: 0 })).statusCode,
    400
  );
  const assigned = (await call('GET', '/api/courses', 'otherTeacher')).json().data;
  assert.ok(assigned.some((c) => c.id === id));
  assert.ok(!(await call('GET', '/api/courses', 'teacher')).json().data.some((c) => c.id === id));
  const next = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  assert.equal(
    (await call('PATCH', `/api/admin/courses/${id}`, 'admin', { teacherId: next.id })).statusCode,
    200
  );
  assert.equal(
    (await prisma.classSession.findUniqueOrThrow({ where: { id: session.json().data.id } }))
      .teacherId,
    next.id
  );
  assert.equal(
    (await call('PATCH', `/api/admin/sessions/${session.json().data.id}/cancel`, 'admin', {}))
      .statusCode,
    200
  );
  assert.equal(
    (await call('PATCH', `/api/admin/sessions/${session.json().data.id}/cancel`, 'admin', {}))
      .statusCode,
    409
  );
});

test('family overview scopes children, upcoming classes and latest exercise grades to the parent', async () => {
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const parent = await prisma.user.create({
    data: {
      name: 'Isolated family',
      email: 'family-only@midad.test',
      passwordHash: 'fixture',
      role: 'PARENT',
      parentProfile: { create: {} },
    },
    include: { parentProfile: true },
  });
  const child = await prisma.user.create({
    data: {
      name: 'Family child',
      email: 'family-child@midad.test',
      passwordHash: 'fixture',
      role: 'STUDENT',
      studentProfile: { create: { age: 8, parentId: parent.parentProfile.id } },
    },
    include: { studentProfile: true },
  });
  const course = await prisma.course.create({
    data: {
      title: 'Family monthly course',
      description: 'Family test',
      level: 'BEGINNER',
      ageGroup: '8–10',
      teacherId: teacher.id,
      price: 10,
      month: '2099-01',
      timeZone: 'Africa/Cairo',
    },
  });
  await prisma.enrollment.create({
    data: {
      courseId: course.id,
      studentId: child.studentProfile.id,
      enrolledAt: new Date('2020-01-01'),
    },
  });
  const completed = await prisma.classSession.create({
    data: {
      courseId: course.id,
      teacherId: teacher.id,
      title: 'Attended',
      status: 'COMPLETED',
      scheduledAt: new Date('2025-01-01'),
    },
  });
  await prisma.sessionAttendance.create({
    data: { sessionId: completed.id, studentId: child.studentProfile.id },
  });
  await prisma.classSession.create({
    data: {
      courseId: course.id,
      teacherId: teacher.id,
      title: 'Missed',
      status: 'COMPLETED',
      scheduledAt: new Date('2025-01-02'),
    },
  });
  const next = await prisma.classSession.create({
    data: {
      courseId: course.id,
      teacherId: teacher.id,
      title: 'Next class',
      scheduledAt: new Date('2099-01-01'),
    },
  });
  await prisma.classSession.create({
    data: {
      courseId: course.id,
      teacherId: teacher.id,
      title: 'Cancelled',
      status: 'CANCELLED',
      scheduledAt: new Date('2025-01-03'),
    },
  });
  const quiz = await prisma.courseContent.create({
    data: {
      courseId: course.id,
      title: 'Exercise',
      description: '',
      order: 0,
      type: 'EXERCISE',
      contentUrl: 'https://example.com',
      duration: 5,
      quiz: { create: { title: 'Family exercise' } },
    },
    include: { quiz: true },
  });
  await prisma.studentQuizResult.create({
    data: {
      studentId: child.studentProfile.id,
      quizId: quiz.quiz.id,
      score: 95,
      passed: true,
      answers: { private: 'must not leak' },
      completedAt: new Date('2025-01-01'),
    },
  });
  await prisma.studentQuizResult.create({
    data: {
      studentId: child.studentProfile.id,
      quizId: quiz.quiz.id,
      score: 30,
      passed: false,
      status: 'PENDING_REVIEW',
      answers: { private: 'must not leak' },
      completedAt: new Date('2025-01-02'),
    },
  });
  const token = app.jwt.sign({
    id: parent.id,
    email: parent.email,
    name: parent.name,
    role: parent.role,
    version: 0,
  });
  const res = await app.inject({
    method: 'GET',
    url: '/api/parent/overview',
    headers: { authorization: `Bearer ${token}` },
    remoteAddress,
  });
  assert.equal(res.statusCode, 200, res.body);
  const data = res.json().data.children;
  assert.equal(data.length, 1);
  assert.equal(data[0].id, child.studentProfile.id);
  assert.equal(data[0].totalLessons, 2);
  assert.equal(data[0].lessonsCompleted, 1);
  assert.equal(data[0].courses[0].upcomingSessions[0].id, next.id);
  assert.equal(data[0].courses[0].exercises[0].status, 'PENDING_REVIEW');
  assert.equal(data[0].courses[0].exercises[0].score, null);
  assert.equal(data[0].recentSessions[0].timeZone, 'Africa/Cairo');
  assert.ok(!res.body.includes('must not leak'));
  const other = (await call('GET', '/api/parent/overview', 'parent')).json().data.children;
  assert.ok(other.every((c) => c.id !== child.studentProfile.id));
  for (const role of ['teacher', 'student'])
    assert.equal((await call('GET', '/api/parent/overview', role)).statusCode, 403);
  const catalog = (await call('GET', '/api/courses/browse', 'parent'))
    .json()
    .data.find((c) => c.id === course.id);
  assert.equal(catalog.sessions[0].scheduledAt, next.scheduledAt.toISOString());
  assert.equal(catalog.timeZone, 'Africa/Cairo');
});

test('parents observe only while their own child participates, then lose media and whiteboard access', async (t) => {
  const listParticipants = RoomServiceClient.prototype.listParticipants;
  const removeParticipant = RoomServiceClient.prototype.removeParticipant;
  let present: string[] = [];
  const evicted: string[] = [];
  RoomServiceClient.prototype.listParticipants = async () => present.map((identity) => ({
    identity,
    metadata: JSON.stringify({ role: [actors.student.id, actors.outsider.id].includes(identity) ? 'student' : 'parent' }),
  }) as any);
  RoomServiceClient.prototype.removeParticipant = async (_room, identity) => { evicted.push(identity); };
  t.after(() => {
    RoomServiceClient.prototype.listParticipants = listParticipants;
    RoomServiceClient.prototype.removeParticipant = removeParticipant;
  });
  const courseId = (
    await createCourse({
      title: 'Observer security',
      description: 'Parent observation test',
      price: 0,
    })
  ).json().data.id;
  const enrolled = await enroll(courseId, 'student');
  assert.equal(enrolled.statusCode, 201, enrolled.body);
  const enrolledStudent = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  await prisma.enrollment.upsert({
    where: { courseId_studentId: { courseId, studentId: enrolledStudent.id } },
    create: { courseId, studentId: enrolledStudent.id, status: 'ACTIVE' },
    update: { status: 'ACTIVE' },
  });
  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  await prisma.studentProfile.update({
    where: { userId: actors.student.id },
    data: { parentId: parent.id },
  });
  const otherParent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.otherParent.id } });
  const outsider = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  t.after(async () => {
    await prisma.studentProfile.update({ where: { id: outsider.id }, data: { parentId: outsider.parentId } });
  });
  await prisma.studentProfile.update({ where: { userId: actors.outsider.id }, data: { parentId: otherParent.id } });
  assert.equal((await enroll(courseId, 'outsider')).statusCode, 201);
  const session = await fixtureSession(courseId, 'Watch only');
  const observedChild = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  await prisma.classSession.update({ where: { id: session.id }, data: { individualStudentId: observedChild.id } });
  const beforeLiveObserve = await call('POST', '/api/sessions/observe', 'parent', { roomName: courseId });
  assert.equal(beforeLiveObserve.statusCode, 409, beforeLiveObserve.body);
  await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  assert.equal((await call('POST', '/api/sessions/observe', 'parent', { roomName: courseId })).statusCode, 403);
  present = [actors.outsider.id];
  assert.equal((await call('POST', '/api/sessions/observe', 'parent', { roomName: courseId })).statusCode, 403);
  assert.equal((await call('POST', '/api/sessions/observe', 'otherParent', { roomName: courseId })).statusCode, 403);
  assert.equal((await call('GET', `/api/sessions/state/${courseId}`, 'otherParent')).statusCode, 403);
  present = [actors.student.id, actors.parent.id];
  const res = await call('POST', '/api/sessions/observe', 'parent', { roomName: courseId });
  assert.equal(res.statusCode, 200);
  assert.ok((await call('GET', '/api/parent/live-observation', 'parent')).json().data.some((item: any) => item.id === session.id));
  assert.equal(
    (await call('POST', '/api/sessions/observe', 'otherParent', { roomName: courseId })).statusCode,
    403
  );
  assert.equal((await call('GET', `/api/sessions/state/${courseId}`, 'otherParent')).statusCode, 403);
  const claims = JSON.parse(
    Buffer.from(res.json().data.token.split('.')[1], 'base64url').toString()
  );
  assert.equal(claims.sub, actors.parent.id);
  assert.equal(claims.video.room, `class-${session.id}`);
  assert.equal(claims.video.canSubscribe, true);
  assert.equal(claims.video.canPublish, false);
  assert.equal(claims.video.canPublishData, false);
  assert.equal(claims.video.canUpdateOwnMetadata, false);
  assert.equal(JSON.parse(claims.metadata).role, 'parent');
  assert.equal(
    (await call('GET', `/api/sessions/state/${courseId}`, 'parent')).json().data.canDraw,
    false
  );
  assert.equal(
    (await call('PATCH', `/api/sessions/state/${courseId}`, 'parent', { pdfPage: 2 })).statusCode,
    403
  );
  assert.equal(
    (await call('POST', '/api/sessions/end', 'parent', { roomName: courseId })).statusCode,
    403
  );
  assert.equal(
    (await call('POST', '/api/sessions/join', 'parent', { roomName: courseId })).statusCode,
    403
  );
  for (const role of ['teacher', 'student'])
    assert.equal(
      (await call('POST', '/api/sessions/observe', role, { roomName: courseId })).statusCode,
      403
    );
  const adminObserve = await call('POST', '/api/sessions/observe', 'admin', { roomName: courseId });
  assert.equal(adminObserve.statusCode, 200);
  const adminClaims = JSON.parse(
    Buffer.from(adminObserve.json().data.token.split('.')[1], 'base64url').toString()
  );
  assert.equal(adminClaims.video.hidden, true);
  assert.equal(adminClaims.video.canPublish, false);
  assert.equal(adminClaims.video.canPublishData, false);
  assert.equal(
    (await call('GET', `/api/sessions/state/${courseId}`, 'admin')).json().data.canDraw,
    false
  );
  assert.equal(
    (await call('PATCH', `/api/sessions/state/${courseId}`, 'admin', { pdfPage: 2 })).statusCode,
    403
  );
  assert.ok(
    (await call('GET', '/api/sessions/upcoming', 'parent'))
      .json()
      .data.some((s: any) => s.id === session.id)
  );
  assert.equal(await prisma.sessionAttendance.count({ where: { sessionId: session.id } }), 0);
  // Even a stale/manually inserted drawing grant cannot turn a parent into an editor.
  await prisma.drawingPermission.create({ data: { courseId, userId: actors.parent.id } });
  assert.equal(
    (await call('GET', `/api/sessions/state/${courseId}`, 'parent')).json().data.canDraw,
    false
  );
  if (!app.server.listening) await app.listen({ host: '127.0.0.1', port: 0 });
  whiteboard = (await import('../apps/api/src/ws-server')).startWhiteboardWebSocketServer(
    app.server,
    app
  );
  const port = (app.server.address() as { port: number }).port;
  const connect = async (role: string) => {
    const ticket = await call('POST', '/api/auth/whiteboard-ticket', role, { roomName: `whiteboard-${courseId}` });
    assert.equal(ticket.statusCode, 200);
    const ws = new WebSocket(
      `ws://127.0.0.1:${port}/whiteboard-${courseId}?token=${ticket.json().data.token}`
    );
    await once(ws, 'message');
    return ws;
  };
  const viewer = await connect('parent');
  const hiddenViewer = await connect('admin');
  const writer = await connect('teacher');
  const received = new Y.Doc();
  viewer.on('message', (bytes) => {
    const decoder = awaitDecoder(bytes);
    if (decoding.readVarUint(decoder) !== 0) return;
    sync.readSyncMessage(decoder, encoding.createEncoder(), received, null);
  });
  function awaitDecoder(bytes: any) {
    return decoding.createDecoder(new Uint8Array(bytes));
  }
  function update(key: string) {
    const doc = new Y.Doc();
    doc.getMap('drawing').set(key, true);
    const e = encoding.createEncoder();
    encoding.writeVarUint(e, 0);
    sync.writeUpdate(e, Y.encodeStateAsUpdate(doc));
    doc.destroy();
    return encoding.toUint8Array(e);
  }
  hiddenViewer.send(update('adminEdit'));
  viewer.send(update('parentEdit'));
  const delivered = once(viewer, 'message');
  writer.send(update('teacherEdit'));
  await delivered;
  assert.equal(received.getMap('drawing').get('teacherEdit'), true);
  assert.equal(received.getMap('drawing').get('parentEdit'), undefined);
  assert.equal(received.getMap('drawing').get('adminEdit'), undefined);
  const viewerClosed = once(viewer, 'close');
  const removed = await (await import('../apps/api/src/lib/classroom-control')).removeParentsWithoutChild(
    courseId, `class-${session.id}`, actors.student.id
  );
  for (const id of removed) (await import('../apps/api/src/ws-server')).revokeParentObserver(courseId, id);
  await viewerClosed;
  assert.deepEqual(removed, [actors.parent.id]);
  assert.deepEqual(evicted, [actors.parent.id]);
  present = [actors.parent.id];
  assert.equal((await call('POST', '/api/sessions/observe', 'parent', { roomName: courseId })).statusCode, 403);
  assert.equal((await call('GET', `/api/sessions/state/${courseId}`, 'parent')).statusCode, 403);
  await Promise.all(
    [hiddenViewer, writer].map(async (ws) => {
      const closed = once(ws, 'close');
      ws.close();
      await closed;
    })
  );
  await whiteboard.close();
  whiteboard = undefined;
  received.destroy();
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
  const groupSession = await fixtureSession(courseId, 'Private group lesson');
  await call('PATCH', `/api/sessions/${groupSession.id}/start`, 'teacher');
  present = [actors.student.id, actors.outsider.id];
  assert.equal((await call('POST', '/api/sessions/observe', 'parent', { roomName: courseId })).statusCode, 403);
  assert.ok(!(await call('GET', '/api/parent/live-observation', 'parent')).json().data.some((item: any) => item.id === groupSession.id));
  assert.equal((await call('GET', `/api/sessions/state/${courseId}`, 'parent')).statusCode, 403);
  assert.equal((await call('POST', '/api/auth/whiteboard-ticket', 'parent', { roomName: `whiteboard-${courseId}` })).statusCode, 403);
  await prisma.enrollment.updateMany({ where: { courseId }, data: { status: 'CANCELLED' } });
  assert.equal(
    (await call('POST', '/api/sessions/observe', 'parent', { roomName: courseId })).statusCode,
    403
  );
  assert.equal((await call('GET', `/api/sessions/state/${courseId}`, 'parent')).statusCode, 403);
  assert.ok(
    !(await call('GET', '/api/sessions/upcoming', 'parent'))
      .json()
      .data.some((s: any) => s.id === session.id)
  );
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
});

test('student waiting readiness is scoped and follows the real session lifecycle', async () => {
  const courseId = (await createCourse({ title: 'Waiting room', description: 'Scoped readiness', price: 0 })).json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  await prisma.enrollment.create({ data: { courseId, studentId: student.id, status: 'ACTIVE' } });
  assert.equal((await call('GET', `/api/sessions/readiness/${courseId}`, 'outsider')).statusCode, 403);
  assert.equal((await call('GET', `/api/sessions/readiness/${courseId}`, 'parent')).statusCode, 403);
  assert.equal((await call('GET', `/api/sessions/readiness/${courseId}`, 'student')).json().data.status, 'UNAVAILABLE');
  const session = await fixtureSession(courseId, 'Actual lesson');
  assert.equal((await call('GET', `/api/sessions/readiness/${courseId}`, 'student')).json().data.status, 'SCHEDULED');
  await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  assert.equal((await call('GET', `/api/sessions/readiness/${courseId}`, 'student')).json().data.status, 'LIVE');
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
  assert.equal((await call('GET', `/api/sessions/readiness/${courseId}`, 'student')).json().data.status, 'UNAVAILABLE');
  assert.equal((await call('POST', '/api/sessions/join', 'student', { roomName: courseId })).statusCode, 409);
});

test('Phase 9 Batch B launches only approved games in assigned live classrooms', async () => {
  const courseId = (await createCourse({ title: 'Classroom game controls', description: 'Approved classroom game', price: 0 })).json().data.id;
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  await prisma.studentProfile.update({ where: { userId: actors.student.id }, data: { parentId: parent.id } });
  const enrolled = await enroll(courseId, 'student');
  assert.equal(enrolled.statusCode, 201, enrolled.body);
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const world = await prisma.educationalGameWorld.create({ data: {
    slug: `classroom-${randomUUID()}`, title: 'Approved world', description: 'Classroom lesson',
    allowedLevels: [student.level], publishedAt: new Date(),
    courses: { create: { courseId } },
  } });
  const game = await prisma.educationalGame.create({ data: {
    worldId: world.id, createdById: actors.admin.id, type: 'LETTER_RECOGNITION',
    title: 'Approved letter game', description: 'Letters', instructions: 'Choose',
    versions: { create: { version: 1, content: { type: 'LETTER_RECOGNITION', items: [{ id: 'letter', prompt: 'اختر الجيم', points: 1, options: [{ id: 'a', label: 'أ' }, { id: 'j', label: 'ج' }], answerId: 'j' }] }, publishedAt: new Date() } },
  } });
  const draft = await prisma.educationalGame.create({ data: { worldId: world.id, createdById: actors.admin.id, type: 'LETTER_RECOGNITION', title: 'Draft', description: 'Draft', instructions: 'Choose' } });
  const session = await fixtureSession(courseId, 'Live approved game');
  assert.equal((await call('POST', '/api/sessions/games/launch', 'teacher', { courseId, gameId: game.id })).statusCode, 403);
  await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  assert.equal((await call('POST', '/api/sessions/games/launch', 'student', { courseId, gameId: game.id })).statusCode, 403);
  assert.equal((await call('POST', '/api/sessions/games/launch', 'otherTeacher', { courseId, gameId: game.id })).statusCode, 403);
  assert.equal((await call('POST', '/api/sessions/games/launch', 'teacher', { courseId, gameId: draft.id })).statusCode, 400);
  const launched = await Promise.all([0, 1].map(() => call('POST', '/api/sessions/games/launch', 'teacher', { courseId, gameId: game.id })));
  const roster = await prisma.enrollment.findMany({ where: { courseId }, select: { status: true, student: { select: { level: true } } } });
  assert.deepEqual(launched.map(result => result.statusCode), [200, 200], JSON.stringify({ replies: launched.map(result => result.json()), roster, allowedLevels: [student.level] }));
  assert.equal(await prisma.teacherGameAssignment.count({ where: { sessionId: session.id, gameId: game.id } }), 1);
  assert.equal((await call('GET', `/api/sessions/games/live/${courseId}`, 'student')).json().data.game.id, game.id);
  assert.equal((await call('GET', `/api/sessions/games/live/${courseId}`, 'outsider')).statusCode, 403);
  assert.equal((await call('POST', '/api/sessions/games/stop', 'student', { courseId })).statusCode, 403);
  assert.equal((await call('POST', '/api/sessions/games/stop', 'teacher', { courseId })).json().data.stopped, 1);
  assert.equal((await call('GET', `/api/sessions/games/live/${courseId}`, 'student')).json().data, null);
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
  assert.equal((await call('POST', '/api/sessions/games/launch', 'teacher', { courseId, gameId: game.id })).statusCode, 403);
});

test('Phase 9 Batch C synchronizes classroom answers, controls and verified results', async () => {
  const courseId = (await createCourse({ title: 'Synchronized game', description: 'Live questions', price: 0 })).json().data.id;
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  await prisma.studentProfile.updateMany({ where: { userId: { in: [actors.student.id, actors.outsider.id] } }, data: { parentId: parent.id } });
  assert.equal((await enroll(courseId, 'student')).statusCode, 201);
  assert.equal((await enroll(courseId, 'outsider')).statusCode, 201);
  const first = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const second = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  const world = await prisma.educationalGameWorld.create({ data: { slug: `live-${randomUUID()}`, title: 'Live', description: 'Shared', allowedLevels: [...new Set([first.level, second.level])], publishedAt: new Date(), courses: { create: { courseId } } } });
  const game = await prisma.educationalGame.create({ data: { worldId: world.id, createdById: actors.admin.id, type: 'LETTER_RECOGNITION', title: 'Two letters', description: 'Letters', instructions: 'Choose', versions: { create: { version: 1, publishedAt: new Date(), content: { type: 'LETTER_RECOGNITION', items: [{ id: 'one', prompt: 'اختر الجيم', points: 1, options: [{ id: 'j', label: 'ج' }, { id: 'b', label: 'ب' }], answerId: 'j' }, { id: 'two', prompt: 'اختر الباء', points: 1, options: [{ id: 'j', label: 'ج' }, { id: 'b', label: 'ب' }], answerId: 'b' }] } } } } });
  const session = await fixtureSession(courseId, 'Live group game');
  await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  const launched = await call('POST', '/api/sessions/games/launch', 'teacher', { courseId, gameId: game.id, mode: 'GROUP' });
  assert.equal(launched.statusCode, 200, launched.body);
  const id = launched.json().data.id;
  assert.equal((await call('GET', `/api/sessions/games/run/${id}`, 'parent')).statusCode, 403);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/control`, 'otherTeacher', { action: 'REVEAL' })).statusCode, 403);
  const joined = await Promise.all([0, 1].map(() => call('POST', `/api/sessions/games/run/${id}/join`, 'student', {})));
  assert.deepEqual(joined.map(row => row.statusCode), [200, 200]);
  assert.equal(joined[0].json().data.attemptId, joined[1].json().data.attemptId);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/join`, 'outsider', {})).statusCode, 200);
  const studentView = (await call('GET', `/api/sessions/games/run/${id}`, 'student')).json().data;
  assert.equal(studentView.correctToken, null);
  assert.equal(studentView.item.id, 'one');
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/answers`, 'student', { itemId: 'one', response: randomUUID(), score: 9999 })).statusCode, 400);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/answers`, 'student', { itemId: 'one', response: randomUUID() })).statusCode, 400);
  const token = studentView.item.options.find((option: any) => option.label === 'ج').token;
  const replies = await Promise.all([0, 1].map(() => call('POST', `/api/sessions/games/run/${id}/answers`, 'student', { itemId: 'one', response: token })));
  assert.deepEqual(replies.map(row => row.statusCode), [200, 200], replies.map(row => row.body).join('\n'));
  assert.equal(replies[0].json().data.correct, null);
  assert.equal((await call('GET', `/api/sessions/games/run/${id}`, 'student')).json().data.score, 0);
  assert.equal(await prisma.educationalGameAnswer.count({ where: { attemptId: joined[0].json().data.attemptId } }), 1);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/answers`, 'outsider', { itemId: 'one', response: token })).statusCode, 200);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/message`, 'otherTeacher', { studentId: first.id, message: 'أحسنت' })).statusCode, 403);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/message`, 'teacher', { studentId: first.id, message: 'أحسنت' })).statusCode, 200);
  assert.equal((await call('GET', `/api/sessions/games/run/${id}`, 'student')).json().data.message.body, 'أحسنت');
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/control`, 'teacher', { action: 'REVEAL', questionIndex: 0 })).statusCode, 200);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/answers`, 'student', { itemId: 'two', response: token })).statusCode, 409);
  assert.ok((await call('GET', `/api/sessions/games/run/${id}`, 'student')).json().data.correctToken);
  await call('POST', `/api/sessions/games/run/${id}/control`, 'teacher', { action: 'NEXT', questionIndex: 0 });
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/control`, 'teacher', { action: 'NEXT', questionIndex: 0 })).statusCode, 409);
  const next = (await call('GET', `/api/sessions/games/run/${id}`, 'student')).json().data;
  assert.equal(next.item.id, 'two');
  const secondToken = next.item.options.find((option: any) => option.label === 'ب').token;
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/answers`, 'student', { itemId: 'two', response: secondToken })).statusCode, 200);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/answers`, 'outsider', { itemId: 'two', response: secondToken })).statusCode, 200);
  await call('POST', `/api/sessions/games/run/${id}/control`, 'teacher', { action: 'NEXT', questionIndex: 1 });
  const completed = (await call('GET', `/api/sessions/games/run/${id}`, 'student')).json().data;
  assert.equal(completed.status, 'COMPLETE');
  assert.equal(completed.score, 2);
  assert.equal((await call('POST', `/api/sessions/games/run/${id}/control`, 'teacher', { action: 'END' })).statusCode, 409);
  assert.equal((await call('GET', `/api/game-city/attempts/${joined[0].json().data.attemptId}`, 'student')).statusCode, 404);
  const individual = await call('POST', '/api/sessions/games/launch', 'teacher', { courseId, gameId: game.id, mode: 'INDIVIDUAL' });
  assert.equal(individual.statusCode, 200, individual.body);
  const individualId = individual.json().data.id;
  await call('POST', `/api/sessions/games/run/${individualId}/join`, 'student', {});
  for (const [itemId, label] of [['one', 'ج'], ['two', 'ب']]) {
    const view = (await call('GET', `/api/sessions/games/run/${individualId}`, 'student')).json().data;
    const choice = view.item.options.find((option: any) => option.label === label).token;
    assert.equal((await call('POST', `/api/sessions/games/run/${individualId}/answers`, 'student', { itemId, response: choice })).statusCode, 200);
  }
  assert.equal((await call('GET', `/api/sessions/games/run/${individualId}`, 'student')).json().data.status, 'COMPLETE');
  const events = await prisma.studentRewardEvent.count({ where: { studentId: first.id, sourceKey: `game_complete:${first.id}:${game.id}` } });
  assert.ok(events <= 1);
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
  assert.equal((await call('POST', `/api/sessions/games/run/${individualId}/join`, 'student', {})).statusCode, 403);
});

test('session reports keep drafts private, enforce roster and teacher ownership, and publish once with version checks', async () => {
  const courseId = (
    await createCourse({ title: 'Teacher reports', description: 'Report security', price: 0 })
  ).json().data.id;
  await enroll(courseId, 'student');
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const outsider = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.outsider.id },
  });
  const session = await fixtureSession(courseId, 'Report lesson');
  const path = '/api/teacher/reports/' + session.id;
  const draft = {
    performance: 'GOOD',
    participationCount: 3,
    homework: 'COMPLETED',
    note: 'مسودة خاصة للمعلم',
    version: 0,
    publish: false,
  };
  assert.equal((await call('GET', path, 'teacher')).statusCode, 404);
  assert.equal((await call('PUT', path + '/' + student.id, 'teacher', draft)).statusCode, 404);
  await prisma.classSession.update({ where: { id: session.id }, data: { status: 'COMPLETED' } });
  await prisma.sessionAttendance.create({ data: { sessionId: session.id, studentId: student.id } });
  for (const role of ['student', 'parent', 'admin']) {
    assert.equal((await call('GET', '/api/teacher/reports', role)).statusCode, 403);
    assert.equal((await call('PUT', path + '/' + student.id, role, draft)).statusCode, 403);
  }
  assert.equal((await call('GET', path, 'otherTeacher')).statusCode, 404);
  assert.equal((await call('PUT', path + '/' + student.id, 'otherTeacher', draft)).statusCode, 404);
  assert.equal((await call('PUT', path + '/' + outsider.id, 'teacher', draft)).statusCode, 404);
  const first = await call('PUT', path + '/' + student.id, 'teacher', draft);
  assert.equal(first.statusCode, 200, first.body);
  assert.equal(first.json().data.version, 1);
  assert.equal(first.json().data.publishedAt, null);
  assert.ok(
    !(await call('GET', '/api/parent/overview', 'parent')).body.includes('مسودة خاصة للمعلم')
  );
  assert.equal((await call('PUT', path + '/' + student.id, 'teacher', draft)).statusCode, 409);
  const race = await Promise.all(
    ['نسخة أولى', 'نسخة ثانية'].map((note) =>
      call('PUT', path + '/' + student.id, 'teacher', { ...draft, version: 1, note })
    )
  );
  assert.deepEqual(race.map((r) => r.statusCode).sort(), [200, 409]);
  const current = (await call('GET', path, 'teacher')).json().data.students[0].report;
  assert.equal(current.version, 2);
  assert.equal(
    (
      await call('PUT', path + '/' + student.id, 'teacher', {
        ...draft,
        version: 2,
        publish: true,
        note: '',
      })
    ).statusCode,
    400
  );
  const published = await call('PUT', path + '/' + student.id, 'teacher', {
    ...draft,
    version: 2,
    publish: true,
    note: 'أتقن الحروف وشارك ثلاث مرات. يراجع الكلمات في البيت.',
  });
  assert.equal(published.statusCode, 200, published.body);
  const parentData = (await call('GET', '/api/parent/overview', 'parent')).json().data;
  const report = parentData.children
    .find((c: any) => c.id === student.id)
    .reports.find((r: any) => r.id === published.json().data.id);
  assert.equal(report.performance, 'GOOD');
  assert.equal(report.participationCount, 3);
  assert.equal(report.attended, true);
  assert.equal(report.courseTitle, 'Teacher reports');
  assert.ok(!(await call('GET', '/api/parent/overview', 'otherParent')).body.includes(report.note));
  assert.equal(
    (await call('PUT', path + '/' + student.id, 'teacher', { ...draft, version: 3 })).statusCode,
    409
  );
  const listing = (await call('GET', '/api/teacher/reports', 'teacher'))
    .json()
    .data.find((s: any) => s.id === session.id);
  assert.equal(listing.total, 1);
  assert.equal(listing.published, 1);
  assert.equal(listing.pending, 0);
  await prisma.enrollment.create({
    data: {
      courseId,
      studentId: outsider.id,
      enrolledAt: new Date(session.scheduledAt.getTime() - 1000),
    },
  });
  assert.equal((await call('PUT', path + '/' + outsider.id, 'teacher', draft)).statusCode, 400);
  assert.equal(
    (
      await call('PUT', path + '/' + outsider.id, 'teacher', {
        ...draft,
        performance: 'NOT_ASSESSED',
        participationCount: 0,
        note: 'لم يحضر الحصة، يرجى متابعة الموعد القادم.',
        publish: true,
      })
    ).statusCode,
    200
  );
  await prisma.enrollment.updateMany({
    where: { courseId, studentId: outsider.id },
    data: { status: 'CANCELLED' },
  });
  assert.ok(
    (await call('GET', path, 'teacher')).json().data.students.some((s: any) => s.id === outsider.id)
  );
});

test('starting roster survives later cancellation so every original student can receive a report', async () => {
  const courseId = (
    await createCourse({
      title: 'Roster snapshot',
      description: 'Retain reporting roster',
      price: 0,
    })
  ).json().data.id;
  await enroll(courseId, 'student');
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const session = await fixtureSession(courseId, 'Original roster');
  assert.equal(
    (await call('PATCH', '/api/sessions/' + session.id + '/start', 'teacher')).statusCode,
    200
  );
  assert.equal(
    (
      await prisma.sessionReport.findUniqueOrThrow({
        where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
      })
    ).version,
    0
  );
  await prisma.enrollment.updateMany({
    where: { courseId, studentId: student.id },
    data: { status: 'CANCELLED' },
  });
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
  const students = (await call('GET', '/api/teacher/reports/' + session.id, 'teacher')).json().data
    .students;
  assert.equal(students.length, 1);
  assert.equal(students[0].id, student.id);
  assert.equal(
    (
      await call('PUT', '/api/teacher/reports/' + session.id + '/' + student.id, 'teacher', {
        performance: 'NOT_ASSESSED',
        participationCount: 0,
        homework: 'NOT_ASSIGNED',
        note: 'لم يحضر هذه الحصة.',
        version: 0,
        publish: true,
      })
    ).statusCode,
    200
  );
});

test('session curriculum is admin-assigned, ordered, versioned, private to its teacher and frozen at start', async () => {
  const courseId = (
    await createCourse({
      title: 'Session curriculum',
      description: 'Prepared classroom plan',
      price: 0,
    })
  ).json().data.id;
  const session = await fixtureSession(courseId, 'Materials test');
  const pdf = (
    await call('POST', `/api/courses/${courseId}/lessons`, 'admin', {
      title: 'First PDF',
      description: 'Review letters',
      type: 'PDF',
      contentUrl: 'https://example.com/letters.pdf',
      duration: 5,
    })
  ).json().data;
  const video = (
    await call('POST', `/api/courses/${courseId}/lessons`, 'admin', {
      title: 'Video lesson',
      description: 'Explain letters',
      type: 'VIDEO',
      contentUrl: 'https://example.com/video',
      duration: 5,
    })
  ).json().data;
  const foreign = await prisma.courseContent.findFirstOrThrow({ where: { courseId: freeId } });
  const adminPath = `/api/admin/sessions/${session.id}/materials`;
  const teacherPath = `/api/sessions/${session.id}/materials`;
  assert.equal((await call('GET', adminPath)).statusCode, 401);
  for (const role of ['teacher', 'student', 'parent'])
    assert.equal(
      (await call('PUT', adminPath, role, { version: 0, contentIds: [pdf.id] })).statusCode,
      403
    );
  assert.equal((await call('GET', teacherPath, 'otherTeacher')).statusCode, 404);
  for (const role of ['student', 'parent'])
    assert.equal((await call('GET', teacherPath, role)).statusCode, 403);
  assert.equal(
    (await call('PUT', adminPath, 'admin', { version: 0, contentIds: [foreign.id] })).statusCode,
    400
  );
  assert.equal(
    (await call('PUT', adminPath, 'admin', { version: 0, contentIds: [pdf.id, pdf.id] }))
      .statusCode,
    400
  );
  const saved = await call('PUT', adminPath, 'admin', {
    version: 0,
    contentIds: [video.id, pdf.id],
  });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.equal(saved.json().data.materialsVersion, 1);
  assert.deepEqual(
    saved.json().data.materials.map((m: any) => m.contentId),
    [video.id, pdf.id]
  );
  assert.equal(
    (await call('PUT', adminPath, 'admin', { version: 0, contentIds: [] })).statusCode,
    409
  );
  assert.equal((await call('DELETE', `/api/lessons/${pdf.id}`, 'admin')).statusCode, 409);
  const parallel = await Promise.all([
    call('PUT', adminPath, 'admin', { version: 1, contentIds: [pdf.id, video.id] }),
    call('PUT', adminPath, 'admin', { version: 1, contentIds: [video.id, pdf.id] }),
  ]);
  assert.deepEqual(parallel.map((r) => r.statusCode).sort(), [200, 409]);
  const plan = (await call('GET', teacherPath, 'teacher')).json().data;
  assert.equal(plan.materials.length, 2);
  assert.equal(
    (await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher')).statusCode,
    200
  );
  const live = await call('GET', `/api/sessions/materials/live/${courseId}`, 'teacher');
  assert.equal(live.statusCode, 200, live.body);
  assert.deepEqual(live.json().data.materials, plan.materials);
  assert.equal(
    (await call('GET', `/api/sessions/materials/live/${courseId}`, 'otherTeacher')).statusCode,
    404
  );
  assert.equal(
    (await call('PUT', adminPath, 'admin', { version: 2, contentIds: [] })).statusCode,
    409
  );
  // Course library order is independent of this session's saved order.
  await call('PATCH', `/api/lessons/${pdf.id}`, 'admin', { order: 99 });
  assert.deepEqual(
    (await call('GET', teacherPath, 'teacher')).json().data.materials,
    plan.materials
  );
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
  assert.equal(
    (await call('PUT', adminPath, 'admin', { version: 2, contentIds: [] })).statusCode,
    409
  );
  assert.equal((await call('GET', teacherPath, 'teacher')).json().data.materials.length, 2);
  const scheduled = await fixtureSession(courseId, 'Clear plan');
  const path = `/api/admin/sessions/${scheduled.id}/materials`;
  assert.equal(
    (await call('PUT', path, 'admin', { version: 0, contentIds: [pdf.id] })).statusCode,
    200
  );
  assert.equal((await call('PUT', path, 'admin', { version: 1, contentIds: [] })).statusCode, 200);
  assert.equal((await call('GET', path, 'admin')).json().data.session.materials.length, 0);
});

test('class homework freezes before start, hides answer keys, saves once and publishes teacher-reviewed grades only to the linked family', async () => {
  await freshStudentExperienceActors();
  // Earlier password-reset coverage revoked this pupil's old session.
  const outsiderUser = await prisma.user.findUniqueOrThrow({ where: { id: actors.outsider.id } });
  actors.outsider.token = app.jwt.sign({
    id: outsiderUser.id,
    role: outsiderUser.role,
    version: outsiderUser.tokenVersion,
  });
  const courseId = (
    await createCourse({
      title: 'Homework class',
      description: 'Homework curriculum test',
      price: 0,
    })
  ).json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  await prisma.studentProfile.update({ where: { id: student.id }, data: { parentId: parent.id } });
  await enroll(courseId, 'student');
  const session = await fixtureSession(courseId, 'Homework');
  const path = `/api/homework/${session.id}`;
  const questions = [
    {
      id: randomUUID(),
      text: 'First letter',
      type: 'MCQ',
      options: ['Alif', 'Ba'],
      correctAnswer: 'Alif',
      points: 2,
    },
    {
      id: randomUUID(),
      text: 'Alif is a letter',
      type: 'TRUE_FALSE',
      correctAnswer: 'true',
      points: 1,
    },
    {
      id: randomUUID(),
      text: 'Match letters',
      type: 'MATCHING',
      pairs: [
        { left: 'Alif', right: 'أ' },
        { left: 'Ba', right: 'ب' },
      ],
      points: 3,
    },
  ];
  const body = { title: 'Letters homework', version: 0, questions };
  const imageUrl = 'https://res.cloudinary.com/demo/image/upload/sample.jpg';
  const picturedBody = { ...body, questions: questions.map((q, index) => index === 2
    ? { ...q, pairs: [{ left: 'Alif', right: 'أ', rightImageUrl: imageUrl }, { left: 'Ba', right: 'ب' }] }
    : q) };
  assert.equal((await call('GET', path)).statusCode, 401);
  assert.equal((await call('PUT', path, 'teacher', body)).statusCode, 403);
  assert.equal(
    (
      await call('PUT', path, 'admin', {
        ...body,
        questions: [{ ...questions[0], correctAnswer: 'invalid' }],
      })
    ).statusCode,
    400
  );
  assert.equal((await call('PUT', path, 'admin', picturedBody)).statusCode, 400);
  const image = await prisma.courseContent.create({ data: {
    courseId, title: 'Lion picture', description: 'Matching image', order: 0,
    type: 'IMAGE', contentUrl: imageUrl, duration: 0,
  } });
  await prisma.sessionMaterial.create({ data: {
    sessionId: session.id, contentId: image.id, order: 0, title: image.title,
    type: 'IMAGE', contentUrl: imageUrl, description: image.description,
  } });
  assert.equal((await call('PUT', path, 'admin', picturedBody)).statusCode, 200);
  assert.equal((await call('PUT', path, 'admin', body)).statusCode, 409);
  assert.equal((await call('GET', path, 'student')).statusCode, 409);
  assert.equal((await call('GET', path, 'outsider')).statusCode, 403);
  await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  assert.equal((await call('PUT', path, 'admin', { ...body, version: 1 })).statusCode, 409);
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
  // Roster snapshot grants the original pupil access even if enrollment ends later.
  await prisma.enrollment.update({
    where: { courseId_studentId: { courseId, studentId: student.id } },
    data: { status: 'CANCELLED' },
  });
  const assignment = await call('GET', path, 'student');
  assert.equal(assignment.statusCode, 200, assignment.body);
  assert.ok(!assignment.body.includes('correctAnswer'));
  assert.ok(!assignment.body.includes('pairs'));
  assert.equal(assignment.json().data.homework.questions[2].optionImages['أ'], imageUrl);
  assert.ok(!assignment.json().data.session.homework);
  assert.ok(
    (await call('GET', '/api/homework', 'parent'))
      .json()
      .data.some((r: any) => r.sessionTitle === 'Homework' && r.status === 'NOT_SUBMITTED')
  );
  const answers = {
    [questions[0].id]: 'Alif',
    [questions[1].id]: 'false',
    [questions[2].id]: ['أ', 'ب'],
  };
  assert.equal(
    (await call('POST', path + '/submit', 'outsider', { version: 1, answers })).statusCode,
    403
  );
  assert.equal(
    (await call('POST', path + '/submit', 'student', { version: 99, answers })).statusCode,
    409
  );
  assert.equal(
    (
      await call('POST', path + '/submit', 'student', {
        version: 1,
        answers: { ...answers, [questions[2].id]: ['أ', 'أ'] },
      })
    ).statusCode,
    400
  );
  const attempts = await Promise.all([
    call('POST', path + '/submit', 'student', { version: 1, answers }),
    call('POST', path + '/submit', 'student', { version: 1, answers }),
  ]);
  assert.deepEqual(
    attempts.map((r) => r.statusCode),
    [200, 200]
  );
  assert.equal(attempts[0].json().data.id, attempts[1].json().data.id);
  assert.ok(!attempts[0].json().data.grades);
  const id = attempts[0].json().data.id;
  assert.equal(
    (
      await call('POST', path + '/submit', 'student', {
        version: 1,
        answers: { ...answers, [questions[0].id]: 'Ba' },
      })
    ).statusCode,
    409
  );
  const family = (await call('GET', '/api/homework', 'parent')).json().data;
  assert.ok(family.some((r: any) => r.id === id && !r.grades));
  assert.ok(
    !(await call('GET', '/api/homework', 'otherParent')).json().data.some((r: any) => r.id === id)
  );
  const review = (await call('GET', path, 'teacher')).json().data.submissions[0];
  assert.equal(review.grades[questions[0].id], 2);
  assert.equal(review.grades[questions[1].id], 0);
  assert.equal(review.grades[questions[2].id], 3);
  const gradePath = `/api/homework/submissions/${id}/grade`;
  const grade = { version: 1, grades: review.grades, feedback: 'Review Alif', publish: false };
  assert.equal((await call('PUT', gradePath, 'otherTeacher', grade)).statusCode, 404);
  assert.equal((await call('PUT', gradePath, 'parent', grade)).statusCode, 403);
  assert.equal(
    (
      await call('PUT', gradePath, 'teacher', {
        ...grade,
        grades: { ...grade.grades, [questions[0].id]: 20 },
      })
    ).statusCode,
    400
  );
  assert.equal((await call('PUT', gradePath, 'teacher', grade)).statusCode, 200);
  assert.ok(!(await call('GET', path, 'student')).json().data.submission.grades);
  assert.equal(
    (await call('PUT', gradePath, 'teacher', { ...grade, publish: true })).statusCode,
    409
  );
  const published = await call('PUT', gradePath, 'teacher', {
    ...grade,
    version: 2,
    publish: true,
  });
  assert.equal(published.statusCode, 200, published.body);
  assert.equal((await call('GET', path, 'student')).json().data.submission.feedback, 'Review Alif');
  assert.equal(
    (await call('GET', '/api/homework', 'parent')).json().data.find((r: any) => r.id === id).grades[
      questions[0].id
    ],
    2
  );
  assert.equal(
    (await call('PUT', gradePath, 'teacher', { ...grade, version: 3, publish: true })).statusCode,
    409
  );
  assert.equal((await call('GET', path, 'otherTeacher')).statusCode, 404);
  assert.equal((await call('GET', path, 'parent')).statusCode, 403);
  assert.ok(
    (await call('GET', '/api/homework', 'student'))
      .json()
      .data.some((r: any) => r.id === session.id && r.status === 'GRADED')
  );
});

test('class phases use the actual start, preserve it on re-entry and reject stale or unauthorized plans', async () => {
  await freshStudentExperienceActors();
  const courseId = (
    await createCourse({ title: 'Clock', description: 'Clock checks', price: 0 })
  ).json().data.id;
  await prisma.enrollment.create({ data: { courseId, studentId: (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } })).id, status: 'ACTIVE' } });
  const session = await fixtureSession(courseId, 'Forty minutes', 40);
  const started = await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  assert.equal(started.statusCode, 200, started.body);
  const path = `/api/sessions/clock/${courseId}`;
  const clock = (await call('GET', path, 'teacher')).json().data;
  assert.deepEqual(clock.minutes, [8, 20, 8, 4]);
  assert.ok(clock.startedAt);
  assert.equal((await call('GET', path, 'student')).statusCode, 200);
  assert.equal(
    (await call('PUT', path, 'student', { version: 0, minutes: [5, 20, 10, 5] })).statusCode,
    403
  );
  assert.equal(
    (await call('PUT', path, 'teacher', { version: 0, minutes: [10, 25, 10, 5] })).statusCode,
    400
  );
  const saved = await call('PUT', path, 'teacher', { version: 0, minutes: [5, 20, 10, 5] });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.equal(saved.json().data.startedAt, clock.startedAt);
  assert.equal(
    (await call('PUT', path, 'teacher', { version: 0, minutes: [5, 20, 10, 5] })).statusCode,
    409
  );
  await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  assert.equal((await call('GET', path, 'teacher')).json().data.startedAt, clock.startedAt);
  await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
  assert.equal((await call('GET', path, 'admin')).statusCode, 403);
  const { phaseAt } = await import('../apps/web/src/lib/class-clock');
  const at = Date.parse(clock.startedAt);
  assert.equal(phaseAt(clock.startedAt, [5, 20, 10, 5], at + 300_000).index, 1);
  assert.equal(phaseAt(clock.startedAt, [5, 20, 10, 5], at + 2_400_000).ended, true);
});

test('audio answers are private, validated, immutable after submission and manually approved after listening', async () => {
  await freshStudentExperienceActors();
  const { v2: cloudinary } = await import('cloudinary');
  const { Writable } = await import('node:stream');
  const { config } = await import('../apps/api/src/config');
  const previous = { ...config };
  const uploader = cloudinary.uploader.upload_stream;
  const destroy = cloudinary.uploader.destroy;
  const download = cloudinary.utils.private_download_url;
  let duration = 12,
    width = 0;
  const discarded: string[] = [];
  Object.assign(config, {
    CLOUDINARY_CLOUD_NAME: 'mock',
    CLOUDINARY_API_KEY: 'mock',
    CLOUDINARY_API_SECRET: 'mock',
  });
  cloudinary.uploader.upload_stream = ((options: any, callback: any) =>
    new Writable({
      write(_chunk, _enc, done) {
        done();
      },
      final(done) {
        callback(null, {
          duration,
          width,
          height: 0,
          bytes: 1024,
          format: 'mp3',
          public_id: options.public_id,
        });
        done();
      },
    })) as any;
  cloudinary.uploader.destroy = (async (id: string) => {
    discarded.push(id);
    return {} as any;
  }) as any;
  cloudinary.utils.private_download_url = (() => 'https://example.test/private-audio') as any;
  try {
    const outsider = await prisma.user.findUniqueOrThrow({ where: { id: actors.outsider.id } });
    actors.outsider.token = app.jwt.sign({
      id: outsider.id,
      role: outsider.role,
      version: outsider.tokenVersion,
    });
    const courseId = (
      await createCourse({ title: 'Audio', description: 'Private recording', price: 0 })
    ).json().data.id;
    await prisma.enrollment.create({ data: { courseId, studentId: (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } })).id, status: 'ACTIVE' } });
    const session = await fixtureSession(courseId, 'Audio homework');
    const student = await prisma.studentProfile.findUniqueOrThrow({
      where: { userId: actors.student.id },
    });
    const parent = await prisma.parentProfile.findUniqueOrThrow({
      where: { userId: actors.parent.id },
    });
    await prisma.studentProfile.update({
      where: { id: student.id },
      data: { parentId: parent.id },
    });
    const question = {
      id: randomUUID(),
      text: 'اقرأ الحروف',
      type: 'AUDIO',
      points: 5,
      maxSeconds: 30,
    };
    const hwPath = `/api/homework/${session.id}`;
    const defined = await call('PUT', hwPath, 'admin', {
      title: 'واجب القراءة',
      questions: [question],
      version: 0,
    });
    assert.equal(defined.statusCode, 200, defined.body);
    await prisma.classSession.update({ where: { id: session.id }, data: { status: 'COMPLETED' } });
    const multipart = Buffer.from(
      '--audio-test\r\nContent-Disposition: form-data; name="file"; filename="voice.wav"\r\nContent-Type: audio/wav\r\n\r\nmock-audio\r\n--audio-test--\r\n'
    );
    const upload = (role: string) =>
      app.inject({
        method: 'POST',
        url: `/api/homework-audio/${session.id}/${question.id}`,
        remoteAddress,
        headers: {
          authorization: `Bearer ${actors[role].token}`,
          'content-type': 'multipart/form-data; boundary=audio-test',
        },
        payload: multipart,
      });
    assert.equal((await upload('outsider')).statusCode, 403);
    duration = 60;
    const tooLong = await upload('student');
    assert.equal(tooLong.statusCode, 400, tooLong.body);
    assert.equal(discarded.length, 1);
    duration = 12;
    width = 100;
    assert.equal((await upload('student')).statusCode, 400);
    width = 0;
    const first = await upload('student');
    assert.equal(first.statusCode, 201, first.body);
    const second = await upload('student');
    assert.equal(second.statusCode, 201, second.body);
    assert.notEqual(second.json().data.id, first.json().data.id);
    const audioId = second.json().data.id;
    const path = `/api/homework-audio/${audioId}`;
    assert.equal((await call('GET', path, 'student')).statusCode, 200);
    for (const role of ['outsider', 'teacher', 'parent', 'otherParent'])
      assert.equal((await call('GET', path, role)).statusCode, 404);
    assert.equal(
      (
        await call('POST', hwPath + '/submit', 'student', {
          version: 1,
          answers: { [question.id]: first.json().data.id },
        })
      ).statusCode,
      400
    );
    const submitted = await call('POST', hwPath + '/submit', 'student', {
      version: 1,
      answers: { [question.id]: audioId },
    });
    assert.equal(submitted.statusCode, 200, submitted.body);
    assert.equal((await upload('student')).statusCode, 409);
    assert.equal((await call('GET', path, 'teacher')).statusCode, 200);
    const gradePath = `/api/homework/submissions/${submitted.json().data.id}/grade`;
    const grade = {
      version: 1,
      grades: { [question.id]: 4 },
      feedback: 'قراءة جيدة',
      publish: true,
    };
    assert.equal((await call('PUT', gradePath, 'teacher', grade)).statusCode, 400);
    const approved = await call('PUT', gradePath, 'teacher', {
      ...grade,
      reviewedAudio: [question.id],
    });
    assert.equal(approved.statusCode, 200, approved.body);
    assert.equal((await call('GET', path, 'parent')).statusCode, 200);
    assert.equal((await call('GET', path, 'otherParent')).statusCode, 404);
    assert.ok(
      (await call('GET', '/api/homework', 'parent'))
        .json()
        .data.some((item: any) => item.audioAnswers?.includes(audioId))
    );
  } finally {
    Object.assign(config, previous);
    cloudinary.uploader.upload_stream = uploader;
    cloudinary.uploader.destroy = destroy;
    cloudinary.utils.private_download_url = download;
  }
});

test('WhatsApp consent, durable deduplication, reminders and ambiguous failures protect families from incorrect repeated sends', async () => {
  await freshStudentExperienceActors();
  const { config } = await import('../apps/api/src/config');
  const { queueFamilyNotification, enqueueReminders, dispatchNotifications } =
    await import('../apps/api/src/lib/notifications');
  const previous = { ...config };
  const originalFetch = globalThis.fetch;
  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  await prisma.studentProfile.update({ where: { id: student.id }, data: { parentId: parent.id } });
  await prisma.user.update({
    where: { id: actors.parent.id },
    data: { whatsappPhone: '201000000000', whatsappOptIn: true },
  });
  assert.equal((await call('GET', '/api/notifications/status', 'student')).statusCode, 403);
  assert.equal(
    (await call('PUT', '/api/notifications/preferences', 'student', { whatsappOptIn: true }))
      .statusCode,
    403
  );
  assert.equal(
    (await app.inject({ method: 'POST', url: '/api/notifications/dispatch' })).statusCode,
    401
  );
  const courseId = (
    await createCourse({ title: 'Notification course', description: 'Message checks', price: 0 })
  ).json().data.id;
  await enroll(courseId, 'student');
  const session = await fixtureSession(courseId, 'Reminder');
  await prisma.classSession.update({
    where: { id: session.id },
    data: { scheduledAt: new Date(Date.now() + 300_000) },
  });
  try {
    Object.assign(config, {
      WHATSAPP_ENABLED: true,
      WHATSAPP_ACCESS_TOKEN: 'mock',
      WHATSAPP_PHONE_NUMBER_ID: '1234',
      WHATSAPP_API_VERSION: 'v25.0',
      WHATSAPP_TEMPLATE_NAME: 'academy_update',
    });
    await enqueueReminders();
    await enqueueReminders();
    assert.equal(
      await prisma.whatsAppNotification.count({
        where: { referenceId: session.id, kind: 'REMINDER' },
      }),
      1
    );
    // Limit dispatch to this scenario; older publications were intentionally skipped without consent.
    let requests = 0;
    globalThis.fetch = (async (_url: any, options: any) => {
      requests++;
      const payload = JSON.parse(options.body);
      assert.equal(payload.to, '201000000000');
      assert.equal(payload.template.components[0].parameters.length, 4);
      return new Response(JSON.stringify({ messages: [{ id: 'provider-1' }] }), { status: 200 });
    }) as any;
    await dispatchNotifications();
    assert.equal(requests, 2, JSON.stringify(await prisma.whatsAppNotification.findMany({where:{referenceId:session.id},select:{status:true,lastError:true,availableAt:true,attempts:true}})));
    await dispatchNotifications();
    assert.equal(requests, 2);
    assert.equal(
      (await prisma.whatsAppNotification.findFirst({ where: { referenceId: session.id } })).status,
      'ACCEPTED'
    );
    const reportSession = await fixtureSession(courseId, 'Report');
    await prisma.classSession.update({
      where: { id: reportSession.id },
      data: { status: 'COMPLETED' },
    });
    const report = await prisma.sessionReport.create({
      data: {
        sessionId: reportSession.id,
        studentId: student.id,
        note: 'قدم الطالب أداء جيدًا',
        publishedAt: new Date(),
      },
    });
    await prisma.$transaction((tx: any) =>
      queueFamilyNotification(tx, 'REPORT', report.id, student.id)
    );
    await prisma.$transaction((tx: any) =>
      queueFamilyNotification(tx, 'REPORT', report.id, student.id)
    );
    assert.equal(await prisma.whatsAppNotification.count({ where: { referenceId: report.id } }), 1);
    globalThis.fetch = (async () => {
      requests++;
      throw Error('transport timeout');
    }) as any;
    await dispatchNotifications();
    assert.equal(
      (await prisma.whatsAppNotification.findFirst({ where: { referenceId: report.id } })).status,
      'UNKNOWN'
    );
    const before = requests;
    await dispatchNotifications();
    assert.equal(requests, before);
    const pending = await fixtureSession(courseId, 'Cancelled reminder');
    await prisma.classSession.update({
      where: { id: pending.id },
      data: { scheduledAt: new Date(Date.now() + 240_000) },
    });
    await enqueueReminders();
    await prisma.classSession.update({ where: { id: pending.id }, data: { status: 'CANCELLED' } });
    await dispatchNotifications();
    assert.equal(
      (await prisma.whatsAppNotification.findFirst({ where: { referenceId: pending.id } })).status,
      'SKIPPED'
    );
    assert.equal(requests, before);
    assert.equal(
      (await call('PUT', '/api/notifications/preferences', 'parent', { whatsappOptIn: false }))
        .statusCode,
      200
    );
    assert.equal(
      (await call('GET', '/api/notifications/preferences', 'parent')).json().data.whatsappOptIn,
      false
    );
  } finally {
    Object.assign(config, previous);
    globalThis.fetch = originalFetch;
  }
});

async function isolatedControlActors() {
  const originalTeacher = actors.teacher,
    originalAdmin = actors.admin;
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  await prisma.studentProfile.updateMany({ where: { userId: actors.student.id, parentId: null }, data: { parentId: parent.id } });
  for (const role of ['teacher', 'admin']) {
    const email = `control-${role}-${randomUUID()}@midad.test`;
    const user = await prisma.user.create({
      data: {
        email,
        name: `Control ${role}`,
        passwordHash: 'isolated-test-account',
        role: role === 'teacher' ? 'TEACHER' : 'ADMIN',
        ...(role === 'teacher'
          ? { teacherProfile: { create: { bio: '', qualifications: [], hourlyRate: 0 } } }
          : {}),
      },
    });
    { const { encryptSecret, newSecret } = await import('../apps/api/src/lib/staff-mfa'); await prisma.staffMfa.create({ data: { userId: user.id, encryptedSecret: encryptSecret(newSecret()), enabledAt: new Date() } }); }
    actors[role] = {
      id: user.id,
      email,
      token: app.jwt.sign({ id: user.id, role: user.role, version: user.tokenVersion, mfa: true }),
    };
  }
  return () => {
    actors.teacher = originalTeacher;
    actors.admin = originalAdmin;
  };
}

test('Phase 9 Batch D scopes camera controls and verified completion', async () => {
  const restoreActors = await isolatedControlActors();
  try {
  const course = (await createCourse({ title: 'Batch D classroom', description: 'Privacy and completion', price: 0 })).json().data;
  assert.equal((await enroll(course.id, 'student')).statusCode, 201);
  const session = await fixtureSession(course.id, 'Verified lesson');
  assert.equal((await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher')).statusCode, 200);
  const path = `/api/sessions/cameras/${course.id}`;
  const body = { sessionId: session.id, version: 0, userId: actors.student.id, allowed: false };
  assert.equal((await call('PUT', path, 'student', body)).statusCode, 403);
  assert.equal((await call('PUT', path, 'otherTeacher', body)).statusCode, 409);
  assert.equal((await call('PUT', path, 'teacher', { ...body, userId: actors.outsider.id })).statusCode, 404);
  assert.equal((await call('PUT', path, 'teacher', body)).statusCode, 200);
  assert.equal((await call('PUT', path, 'teacher', body)).statusCode, 409);
  const providerList = RoomServiceClient.prototype.listParticipants;
  const providerUpdate = RoomServiceClient.prototype.updateParticipant;
  const providerMute = RoomServiceClient.prototype.mutePublishedTrack;
  const cameraTrack: any = { sid: 'TR_camera_batch_d', source: 1, muted: false };
  const liveParticipant: any = { identity: actors.student.id, tracks: [cameraTrack] };
  RoomServiceClient.prototype.listParticipants = async () => [liveParticipant];
  RoomServiceClient.prototype.updateParticipant = (async (_room: string, _identity: string, options: any) => { liveParticipant.permission = options.permission; return liveParticipant; }) as any;
  RoomServiceClient.prototype.mutePublishedTrack = (async () => { cameraTrack.muted = true; return cameraTrack; }) as any;
  try {
    assert.equal((await call('PUT', path, 'teacher', { ...body, version: 1, allowed: true })).statusCode, 200);
    assert.equal((await call('PUT', path, 'teacher', { ...body, version: 2, allowed: false })).statusCode, 200);
    assert.equal(cameraTrack.muted, true);
    assert.ok(!liveParticipant.permission.canPublishSources.includes(1));
  } finally {
    RoomServiceClient.prototype.listParticipants = providerList;
    RoomServiceClient.prototype.updateParticipant = providerUpdate;
    RoomServiceClient.prototype.mutePublishedTrack = providerMute;
  }
  const join = await call('POST', '/api/sessions/join', 'student', { roomName: course.id });
  assert.equal(join.statusCode, 200, join.body);
  const jwt = JSON.parse(Buffer.from(join.json().data.token.split('.')[1], 'base64url').toString());
  assert.ok(!jwt.video.canPublishSources.includes('camera'));
  const studentId = (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } })).id;
  await prisma.sessionAttendance.create({ data: { sessionId: session.id, studentId } });
  assert.equal((await call('GET', `/api/sessions/end-preview/${course.id}`, 'student')).statusCode, 403);
  assert.equal((await call('GET', `/api/sessions/end-preview/${course.id}`, 'teacher')).json().data.participants, 1);
  const listParticipants = RoomServiceClient.prototype.listParticipants;
  const removeParticipant = RoomServiceClient.prototype.removeParticipant;
  const revoked: string[] = [];
  RoomServiceClient.prototype.listParticipants = async () => [{ identity: actors.student.id } as any];
  RoomServiceClient.prototype.removeParticipant = (async (_room: string, identity: string, options: any) => { if (options?.revokeTokenTs) revoked.push(identity); }) as any;
  try { assert.equal((await call('POST', '/api/sessions/end', 'teacher', { roomName: course.id })).statusCode, 200); }
  finally { RoomServiceClient.prototype.listParticipants = listParticipants; RoomServiceClient.prototype.removeParticipant = removeParticipant; }
  assert.deepEqual(revoked, [actors.student.id]);
  assert.equal((await call('POST', '/api/sessions/join', 'student', { roomName: course.id })).statusCode, 409);
  assert.equal((await call('GET', `/api/sessions/completion/${course.id}`, 'outsider')).statusCode, 403);
  const studentSummary = await call('GET', `/api/sessions/completion/${course.id}`, 'student');
  assert.equal(studentSummary.statusCode, 200, studentSummary.body);
  assert.equal(studentSummary.json().data.title, 'Verified lesson');
  assert.deepEqual(studentSummary.json().data.rewards, { xp: 0, coins: 0, coursePoints: 0 });
  assert.equal((await call('GET', `/api/sessions/completion/${course.id}`, 'teacher')).json().data.attendanceCount, 1);
  } finally { restoreActors(); }
});

test('Phase 9 Batch D replicates whiteboard edits across isolated server instances', { timeout: 15000 }, async () => {
  const course = (await createCourse({ title: 'Replicated whiteboard', description: 'Cross-instance Yjs test', price: 0 })).json().data;
  const first = await (await import('../apps/api/src/index')).buildApp();
  const second = await (await import('../apps/api/src/index')).buildApp();
  await first.listen({ host: '127.0.0.1', port: 0 });
  await second.listen({ host: '127.0.0.1', port: 0 });
  const a = (await import('../apps/api/src/ws-server.ts?replica=a')).startWhiteboardWebSocketServer(first.server, first);
  const b = (await import('../apps/api/src/ws-server.ts?replica=b')).startWhiteboardWebSocketServer(second.server, second);
  const sockets: WebSocket[] = [];
  try {
    const ticket = await call('POST', '/api/auth/whiteboard-ticket', 'teacher', { roomName: `whiteboard-${course.id}` });
    assert.equal(ticket.statusCode, 200, ticket.body);
    const connect = async (instance: FastifyInstance) => {
      const address = instance.server.address() as { port: number };
      const socket = new WebSocket(`ws://127.0.0.1:${address.port}/whiteboard-${course.id}?token=${ticket.json().data.token}`);
      sockets.push(socket);
      await once(socket, 'message');
      return socket;
    };
    const firstSocket = await connect(first);
    const secondSocket = await connect(second);
    const observed = new Y.Doc();
    secondSocket.on('message', raw => {
      const decoder = decoding.createDecoder(new Uint8Array(raw as Buffer));
      if (decoding.readVarUint(decoder) !== 0) return;
      sync.readSyncMessage(decoder, encoding.createEncoder(), observed, null);
    });
    const edit = new Y.Doc();
    edit.getMap('drawing').set('crossInstance', true);
    const encoded = encoding.createEncoder();
    encoding.writeVarUint(encoded, 0);
    sync.writeUpdate(encoded, Y.encodeStateAsUpdate(edit));
    firstSocket.send(encoding.toUint8Array(encoded));
    await new Promise<void>((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (observed.getMap('drawing').get('crossInstance') === true) { clearInterval(timer); resolve(); }
        else if (Date.now() - started > 5000) { clearInterval(timer); reject(new Error('Cross-instance whiteboard update missing')); }
      }, 50);
    });
    assert.ok(await prisma.whiteboardUpdate.count({ where: { courseId: course.id } }));
    const closed = once(secondSocket, 'close');
    secondSocket.close();
    await closed;
    const rejoined = new Y.Doc();
    const address = second.server.address() as { port: number };
    const reconnect = new WebSocket(`ws://127.0.0.1:${address.port}/whiteboard-${course.id}?token=${ticket.json().data.token}`);
    sockets.push(reconnect);
    reconnect.on('message', raw => {
      const decoder = decoding.createDecoder(new Uint8Array(raw as Buffer));
      if (decoding.readVarUint(decoder) !== 0) return;
      sync.readSyncMessage(decoder, encoding.createEncoder(), rejoined, null);
    });
    await once(reconnect, 'open');
    await new Promise<void>((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (rejoined.getMap('drawing').get('crossInstance') === true) { clearInterval(timer); resolve(); }
        else if (Date.now() - started > 5000) { clearInterval(timer); reject(new Error('Reconnected whiteboard did not restore persisted update')); }
      }, 50);
    });
    observed.destroy(); rejoined.destroy(); edit.destroy();
  } finally {
    sockets.forEach(socket => socket.terminate());
    await a.close(); await b.close(); await first.close(); await second.close();
  }
});

test('teacher-controlled microphones enforce locked fresh tokens, scoped grants, immediate muting and versioned re-entry', async () => {
  const restoreActors = await isolatedControlActors();
  const courseId = (
    await createCourse({
      title: 'Speaking control',
      description: 'Microphone permissions',
      price: 0,
    })
  ).json().data.id;
  const enrollment = await enroll(courseId, 'student');
  assert.equal(enrollment.statusCode, 201, enrollment.body);
  const session = await fixtureSession(courseId, 'Controlled speaking');
  const started = await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  assert.equal(started.statusCode, 200, started.body);
  const list = RoomServiceClient.prototype.listParticipants,
    update = RoomServiceClient.prototype.updateParticipant,
    mute = RoomServiceClient.prototype.mutePublishedTrack;
  let providerFail = false;
  const mutations: string[] = [];
  const participant: any = {
    identity: actors.student.id,
    sid: 'PA_control',
    joinedAt: BigInt(Math.floor(Date.now() / 1000)),
    tracks: [{ sid: 'TR_microphone', source: 2, muted: false }],
  };
  RoomServiceClient.prototype.listParticipants = async () => [participant];
  RoomServiceClient.prototype.updateParticipant = (async (
    _room: string,
    identity: string,
    options: any
  ) => {
    if (providerFail) throw Error('offline');
    mutations.push(identity);
    participant.permission = options.permission;
    return participant;
  }) as any;
  RoomServiceClient.prototype.mutePublishedTrack = (async (
    _room: string,
    _identity: string,
    _sid: string,
    muted: boolean
  ) => {
    participant.tracks[0].muted = muted;
    return participant.tracks[0];
  }) as any;
  try {
    const path = `/api/sessions/microphones/${courseId}`;
    for (const role of ['student', 'parent', 'admin'])
      assert.equal(
        (
          await call('PUT', path, role, {
            sessionId: session.id,
            version: 0,
            userId: actors.student.id,
            allowed: true,
          })
        ).statusCode,
        403
      );
    assert.equal((await call('GET', path, 'otherTeacher')).statusCode, 409);
    assert.equal((await call('GET', path, 'teacher')).json().data.students[0].allowed, false);
    const join = await call('POST', '/api/sessions/join', 'student', { roomName: courseId });
    assert.equal(join.statusCode, 200);
    const token = JSON.parse(
      Buffer.from(join.json().data.token.split('.')[1], 'base64url').toString()
    );
    assert.ok(!token.video.canPublishSources.includes('microphone'));
    assert.ok(!token.video.canPublishSources.includes('screen_share_audio'));
    const body = { sessionId: session.id, version: 0, userId: actors.student.id, allowed: true };
    assert.equal(
      (await call('PUT', path, 'teacher', { ...body, userId: actors.outsider.id })).statusCode,
      404
    );
    assert.equal((await call('PUT', path, 'teacher', body)).statusCode, 200);
    assert.ok(participant.permission.canPublishSources.includes(2));
    assert.equal((await call('PUT', path, 'teacher', body)).statusCode, 409);
    const rejoin = await call('POST', '/api/sessions/join', 'student', { roomName: courseId });
    assert.ok(
      !JSON.parse(
        Buffer.from(rejoin.json().data.token.split('.')[1], 'base64url').toString()
      ).video.canPublishSources.includes('microphone')
    );
    assert.equal(
      (
        await call('POST', `/api/sessions/presence/${courseId}`, 'student', {
          roomName: 'old-room',
        })
      ).statusCode,
      409
    );
    const pulse = await call('POST', `/api/sessions/presence/${courseId}`, 'student', {
      roomName: `class-${session.id}`,
    });
    assert.equal(pulse.statusCode, 200, pulse.body);
    assert.equal(
      (await call('PUT', path, 'teacher', { sessionId: session.id, version: 1, allowed: false }))
        .statusCode,
      200
    );
    assert.ok(!participant.permission.canPublishSources.includes(2));
    assert.equal(participant.tracks[0].muted, true);
    providerFail = true;
    const failed = await call('PUT', path, 'teacher', { ...body, version: 2 });
    assert.equal(failed.statusCode, 502);
    assert.ok(failed.json().error.includes('تعذر تأكيد'));
    assert.equal((await call('GET', path, 'teacher')).json().data.students[0].applied, false);
    providerFail = false;
    const resumed = await call('POST', `/api/sessions/presence/${courseId}`, 'student', {
      roomName: `class-${session.id}`,
    });
    assert.equal(resumed.statusCode, 200);
    assert.ok(participant.permission.canPublishSources.includes(2));
    await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
    assert.equal(
      await prisma.sessionSpeakingPermission.count({ where: { sessionId: session.id } }),
      0
    );
    const next = await fixtureSession(courseId, 'Next controlled class');
    await call('PATCH', `/api/sessions/${next.id}/start`, 'teacher');
    assert.equal((await call('PUT', path, 'teacher', { ...body, version: 3 })).statusCode, 409);
    assert.equal((await call('GET', path, 'teacher')).json().data.students[0].allowed, false);
    await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
    assert.ok(mutations.every((id) => id === actors.student.id));
  } finally {
    RoomServiceClient.prototype.listParticipants = list;
    RoomServiceClient.prototype.updateParticipant = update;
    RoomServiceClient.prototype.mutePublishedTrack = mute;
    restoreActors();
  }
});

test('administration sees provider-confirmed teacher/student presence, durable rejoins, delayed exits and honest outage states', async () => {
  const restoreActors = await isolatedControlActors();
  const courseId = (
    await createCourse({
      title: 'Attendance detail',
      description: 'Administration presence audit',
      price: 0,
    })
  ).json().data.id;
  const enrollment = await enroll(courseId, 'student');
  assert.equal(enrollment.statusCode, 201, enrollment.body);
  const session = await fixtureSession(courseId, 'Attendance detail');
  const path = `/api/admin/sessions/${session.id}/details`;
  for (const role of ['student', 'parent', 'teacher', 'otherTeacher'])
    assert.equal((await call('GET', path, role)).statusCode, 403);
  assert.equal((await call('GET', path, 'admin')).json().data.teacher.hasJoined, false);
  const started = await call('PATCH', `/api/sessions/${session.id}/start`, 'teacher');
  assert.equal(started.statusCode, 200, started.body);
  const original = RoomServiceClient.prototype.listParticipants;
  const now = Math.floor(Date.now() / 1000) - 4;
  let providerFailure = false;
  let participants: any[] = [
    { identity: actors.teacher.id, sid: 'PA_teacher_detail', joinedAt: BigInt(now), tracks: [] },
    { identity: actors.student.id, sid: 'PA_student_detail', joinedAt: BigInt(now), tracks: [] },
    { identity: actors.admin.id, sid: 'PA_hidden_detail', joinedAt: BigInt(now), tracks: [] },
  ];
  RoomServiceClient.prototype.listParticipants = async () => {
    if (providerFailure) throw Error('provider offline');
    return participants;
  };
  async function webhook(
    kind: string,
    identity: string,
    sid: string,
    createdAt = now,
    joinedAt = now
  ) {
    const payload = JSON.stringify({
      event: kind,
      createdAt,
      room: { name: `class-${session.id}` },
      participant: { identity, sid, joinedAt },
    });
    const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET);
    token.sha256 = createHash('sha256').update(payload).digest('base64');
    return app.inject({
      method: 'POST',
      url: '/api/sessions/webhook',
      payload,
      headers: { 'content-type': 'application/webhook+json', authorization: await token.toJwt() },
    });
  }
  try {
    let detail = (await call('GET', path, 'admin')).json().data;
    assert.equal(detail.teacher.present, true);
    assert.equal(detail.teacher.hasJoined, true);
    assert.equal(detail.summary.attended, 1);
    assert.equal(detail.students[0].present, true);
    assert.equal(
      await prisma.classroomVisit.count({
        where: { sessionId: session.id, userId: actors.admin.id },
      }),
      0
    );
    await call('GET', path, 'admin');
    assert.equal(await prisma.classroomVisit.count({ where: { sessionId: session.id } }), 2);
    participants = participants.filter((p) => p.identity !== actors.student.id);
    detail = (await call('GET', path, 'admin')).json().data;
    assert.equal(detail.students[0].present, false);
    assert.equal(detail.students[0].visits[0].exitSource, 'OBSERVED');
    assert.equal(
      (await webhook('participant_left', actors.student.id, 'PA_student_detail', now + 1))
        .statusCode,
      200
    );
    participants.push({
      identity: actors.student.id,
      sid: 'PA_student_return',
      joinedAt: BigInt(now + 2),
      tracks: [],
    });
    detail = (await call('GET', path, 'admin')).json().data;
    assert.equal(detail.students[0].entryCount, 2);
    await webhook('participant_left', actors.student.id, 'PA_student_detail', now + 1);
    detail = (await call('GET', path, 'admin')).json().data;
    assert.equal(detail.students[0].present, true);
    assert.equal(
      detail.students[0].visits.find((v: any) => v.id === detail.students[0].visits[1].id)?.leftAt,
      null
    );
    providerFailure = true;
    detail = (await call('GET', path, 'admin')).json().data;
    assert.equal(detail.livePresenceAvailable, false);
    assert.equal(detail.summary.present, null);
    assert.equal(detail.teacher.present, null);
    assert.equal(detail.teacher.hasJoined, true);
    providerFailure = false;
    await call('POST', '/api/sessions/end', 'teacher', { roomName: courseId });
    detail = (await call('GET', path, 'admin')).json().data;
    assert.equal(detail.status, 'COMPLETED');
    assert.ok(detail.endedAt);
    assert.ok(detail.students[0].visits.every((v: any) => v.leftAt));
    const student = await prisma.studentProfile.findUniqueOrThrow({
      where: { userId: actors.student.id },
    });
    await prisma.enrollment.updateMany({ where: { courseId }, data: { status: 'CANCELLED' } });
    detail = (await call('GET', path, 'admin')).json().data;
    assert.equal(detail.students.length, 1);
    assert.equal(detail.students[0].id, student.id);
    assert.equal(await prisma.sessionAttendance.count({ where: { sessionId: session.id } }), 1);
  } finally {
    RoomServiceClient.prototype.listParticipants = original;
    restoreActors();
  }
});

async function operationsFixture(capacity = 1, price = 0) {
  const suffix = randomUUID().slice(0, 8);
  const keys: Record<string, string> = {};
  const users: Record<string, any> = {};
  for (const [name, role] of [['admin','ADMIN'],['parent','PARENT'],['stranger','PARENT'],['teacher','TEACHER']] as const) {
    const key = `ops-${name}-${suffix}`;
    const user = await prisma.user.create({ data: { name: `عمليات ${name}`, email: `${key}@midad.test`, role, passwordHash: 'not-a-login-hash', ...(role === 'PARENT' ? { parentProfile: { create: {} } } : role === 'TEACHER' ? { teacherProfile: { create: { bio: '', qualifications: [], hourlyRate: 0 } } } : {}) }, include: { parentProfile: true, teacherProfile: true } });
    keys[name] = key; users[name] = user;
    if (role === 'TEACHER' || role === 'ADMIN') { const { encryptSecret, newSecret } = await import('../apps/api/src/lib/staff-mfa'); await prisma.staffMfa.create({ data: { userId: user.id, encryptedSecret: encryptSecret(newSecret()), enabledAt: new Date() } }); }
    actors[key] = { id: user.id, email: user.email, token: app.jwt.sign({ id: user.id, email: user.email, role, version: 0, ...(['TEACHER', 'ADMIN'].includes(role) ? { mfa: true } : {}) }) };
  }
  const course = await prisma.course.create({ data: { title: `دورة العمليات ${suffix}`, description: 'دورة لاختبار رحلة الأسرة كاملة', teacherId: users.teacher.teacherProfile.id, ageGroup: '8–10', level: 'beginner', price, maxStudents: capacity, month: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit' }).format(new Date()), timeZone: 'Europe/Istanbul' } });
  const childRes = await call('POST', '/api/academy/children', keys.parent, { name: 'طفل العمليات', age: 9 });
  assert.equal(childRes.statusCode, 201, childRes.body);
  return { keys, users, course, childId: childRes.json().data.id };
}

test('Phase 7 Batch A edits only linked child profiles and approved owned avatars', async () => {
  const { keys, childId } = await operationsFixture();
  const body = { name: 'طفل محدّث', age: 9, dateOfBirth: '2017-06-12', homeLanguage: 'ar', learningPreferences: ['stories'] };
  assert.equal((await call('GET', `/api/academy/children/${childId}`, keys.stranger)).statusCode, 404);
  assert.equal((await call('PATCH', `/api/academy/children/${childId}`, keys.stranger, body)).statusCode, 404);
  assert.equal((await call('PATCH', `/api/academy/children/${childId}`, 'student', body)).statusCode, 403);
  assert.equal((await call('PATCH', `/api/academy/children/${childId}`, keys.parent, { ...body, level: 'advanced' })).statusCode, 400);
  assert.equal((await call('PATCH', `/api/academy/children/${childId}`, keys.parent, { ...body, age: 7 })).statusCode, 400);
  assert.equal((await call('PATCH', `/api/academy/children/${childId}`, keys.parent, { ...body, avatarItemId: 'unowned' })).statusCode, 403);
  const item = await prisma.studentCosmeticItem.create({ data: { name: `Parent avatar ${randomUUID()}`, kind: 'AVATAR', approved: true, imageUrl: '/stitch/avatar_knight_3d.png' } });
  assert.equal((await call('PATCH', `/api/academy/children/${childId}`, keys.parent, { ...body, avatarItemId: item.id })).statusCode, 403);
  await prisma.studentCosmeticOwnership.create({ data: { studentId: childId, itemId: item.id } });
  const updated = await call('PATCH', `/api/academy/children/${childId}`, keys.parent, { ...body, avatarItemId: item.id });
  assert.equal(updated.statusCode, 200, updated.body);
  assert.equal(updated.json().data.user.name, body.name);
  assert.equal(updated.json().data.user.avatarUrl, item.imageUrl);
  assert.equal(updated.json().data.level, 'beginner');
  const own = (await call('GET', `/api/academy/children/${childId}`, keys.parent)).json().data;
  assert.deepEqual(own.learningPreferences, ['stories']);
  assert.equal(own.availableAvatars[0].id, item.id);
  assert.equal((await call('GET', '/api/parent/overview', keys.stranger)).json().data.children.some((child: { id: string }) => child.id === childId), false);
  assert.equal((await call('PATCH', `/api/academy/children/${childId}`, keys.parent, { ...body, avatarItemId: null })).statusCode, 200);
  assert.equal(await prisma.studentCosmeticSelection.count({ where: { studentId: childId, kind: 'AVATAR' } }), 0);
});

test('Phase 7 Batch B monitoring is parent-scoped and publishes only verified records', async () => {
  const { keys, course, childId, users } = await operationsFixture();
  const path = `/api/parent/children/${childId}/monitoring`;
  assert.equal((await call('GET', path, keys.stranger)).statusCode, 404);
  assert.equal((await call('GET', path, keys.teacher)).statusCode, 403);
  assert.equal((await call('GET', `${path}?courseId=another-course`, keys.parent)).statusCode, 404);
  await prisma.enrollment.create({ data: { courseId: course.id, studentId: childId, status: 'ACTIVE' } });
  const session = await prisma.classSession.create({ data: { courseId: course.id, teacherId: users.teacher.teacherProfile.id, title: 'حصة القراءة', scheduledAt: new Date(Date.now() + 3600_000), status: 'COMPLETED' } });
  await prisma.sessionAttendance.create({ data: { sessionId: session.id, studentId: childId } });
  await prisma.sessionReport.create({ data: { sessionId: session.id, studentId: childId, performance: 'GOOD', note: 'تحسن موثق', publishedAt: new Date() } });
  const questionId = randomUUID();
  await prisma.sessionHomework.create({ data: { sessionId: session.id, title: 'واجب القراءة', questions: [{ id: questionId, points: 20, text: 'اقرأ الجملة' }] } });
  await prisma.homeworkSubmission.create({ data: { sessionId: session.id, studentId: childId, answers: {}, grades: { [questionId]: 18 }, feedback: 'أحسنت', publishedAt: new Date() } });
  const privateSession = await prisma.classSession.create({ data: { courseId: course.id, teacherId: users.teacher.teacherProfile.id, title: 'حصة غير منشورة', scheduledAt: new Date(Date.now() + 7200_000), status: 'COMPLETED' } });
  await prisma.sessionReport.create({ data: { sessionId: privateSession.id, studentId: childId, note: 'مسودة خاصة' } });
  const response = await call('GET', `${path}?courseId=${course.id}`, keys.parent);
  assert.equal(response.statusCode, 200, response.body);
  const data = response.json().data;
  assert.equal(data.child.id, childId);
  assert.equal(data.reports.length, 1);
  assert.equal(data.reports[0].note, 'تحسن موثق');
  assert.equal(data.attendance.length, 2);
  assert.equal(data.attendance.filter((item: { attended: boolean }) => item.attended).length, 1);
  assert.equal(data.homework.length, 1);
  assert.equal(data.homework[0].gradePercent, 90);
  assert.equal(data.homework[0].feedback, 'أحسنت');
  assert.equal(data.games.length, 0);
  await prisma.enrollment.update({ where: { courseId_studentId: { courseId: course.id, studentId: childId } }, data: { status: 'COMPLETED' } });
  const history = await call('GET', path, keys.parent);
  assert.equal(history.statusCode, 200, history.body);
  assert.equal(history.json().data.reports.length, 1);
  assert.equal(history.json().data.progress.classes[0].completed, 1);
});

test('family intake is owned, idempotent, capacity-safe and preserves manual payment evidence', async () => {
  const { keys, course, childId } = await operationsFixture(1, 50);
  assert.equal((await call('POST','/api/academy/applications',keys.stranger,{studentId:childId,courseId:course.id})).statusCode,404);
  const apply = () => call('POST','/api/academy/applications',keys.parent,{studentId:childId,courseId:course.id,needsAssessment:true,levelNotes:'يعرف بعض الحروف',preferredTime:'المساء'});
  const [one,two] = await Promise.all([apply(),apply()]);
  assert.equal(one.statusCode,201,one.body);assert.equal(two.json().data.id,one.json().data.id);
  const a=one.json().data;
  assert.equal((await call('PATCH',`/api/academy/applications/${a.id}`,keys.parent,{version:a.version,action:'APPROVE'})).statusCode,403);
  assert.equal((await call('PATCH',`/api/academy/applications/${a.id}`,keys.admin,{version:a.version,action:'APPROVE'})).statusCode,400);
  const other=(await call('POST','/api/academy/children',keys.parent,{name:'طفل ثان',age:8})).json().data.id;
  const b=(await call('POST','/api/academy/applications',keys.parent,{studentId:other,courseId:course.id})).json().data;
  const results = await Promise.all([a,b].map(x=>call('PATCH',`/api/academy/applications/${x.id}`,keys.admin,{version:x.version,action:'APPROVE',paymentStatus:'PAID',paymentReference:'وصل نقدي 123'})));
  assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,409]);
  assert.equal(await prisma.enrollment.count({where:{courseId:course.id,status:'ACTIVE'}}),1);
  const approved=results.find(r=>r.statusCode===200)!.json().data;
  assert.equal(approved.paymentStatus,'PAID');assert.equal(approved.paymentReference,'وصل نقدي 123');
  assert.equal((await call('PATCH',`/api/academy/applications/${approved.id}`,keys.admin,{version:1,action:'APPROVE'})).statusCode,409);
  const c=(await call('POST','/api/academy/children',keys.stranger,{name:'طفل الانتظار',age:9})).json().data.id;
  const waiting=await call('POST','/api/academy/applications',keys.stranger,{studentId:c,courseId:course.id});
  assert.equal(waiting.json().data.status,'WAITLIST');
  const strangerList=(await call('GET','/api/academy/applications',keys.stranger)).json().data;
  assert.equal(strangerList.length,1);assert.equal(strangerList[0].student.id,c);
  const refund=await call('PATCH',`/api/academy/applications/${approved.id}`,keys.admin,{version:approved.version,action:'PAYMENT',paymentStatus:'REFUNDED',paymentReference:'تحويل استرجاع 456'});
  assert.equal(refund.statusCode,200,refund.body);
  assert.equal((await call('GET','/api/academy/audit',keys.parent)).statusCode,403);
  const log=(await call('GET','/api/academy/audit',keys.admin)).json().data;
  assert.ok(log.some((x:any)=>x.action==='APPLICATION_PAYMENT'&&x.details.reference==='تحويل استرجاع 456'));
});

test('parent child password recovery revokes old sessions without granting access to another family', async () => {
  const {keys,childId}=await operationsFixture();
  const oldChild=await prisma.studentProfile.findUniqueOrThrow({where:{id:childId},include:{user:true}});
  const oldToken=app.jwt.sign({id:oldChild.user.id,email:oldChild.user.email,role:'STUDENT',version:0});
  assert.equal((await call('POST',`/api/academy/children/${childId}/password`,keys.stranger,{password:'TestingNewPassword2026!'})).statusCode,404);
  assert.equal((await call('POST',`/api/academy/children/${childId}/password`,keys.parent,{password:'short'})).statusCode,400);
  const reset=await call('POST',`/api/academy/children/${childId}/password`,keys.parent,{password:'TestingNewPassword2026!'});
  assert.equal(reset.statusCode,200,reset.body);
  assert.equal((await app.inject({method:'GET',url:'/api/auth/me',headers:{authorization:`Bearer ${oldToken}`}})).statusCode,401);
  const login=await call('POST','/api/auth/login',undefined,{email:oldChild.user.username,password:'TestingNewPassword2026!'});
  assert.equal(login.statusCode,200,login.body);
  const log=(await call('GET','/api/academy/audit',keys.admin)).body;
  assert.ok(!log.includes('TestingNewPassword'));assert.ok(!log.includes('passwordHash'));
});

test('rescheduling is conflict-safe, durable, acknowledged per user and links one live makeup', async () => {
  const {keys,users,course,childId}=await operationsFixture();
  await prisma.enrollment.create({data:{courseId:course.id,studentId:childId,enrolledAt:new Date(Date.now()-86400000)}});
  const scheduledAt=new Date(Date.now()+2*86400000);
  const session=await prisma.classSession.create({data:{courseId:course.id,teacherId:users.teacher.teacherProfile.id,title:'حصة اختبار',scheduledAt,durationMinutes:45}});
  assert.equal((await call('GET',`/api/academy/sessions/${session.id}`,keys.stranger)).statusCode,404);
  const conflict=await prisma.classSession.create({data:{courseId:course.id,teacherId:users.teacher.teacherProfile.id,title:'موعد محجوز',scheduledAt:new Date(scheduledAt.getTime()+3600000)}});
  const bad=await call('PATCH',`/api/academy/sessions/${session.id}/schedule`,keys.admin,{action:'RESCHEDULE',updatedAt:session.updatedAt.toISOString(),reason:'تغيير الموعد',scheduledAt:conflict.scheduledAt.toISOString()});
  assert.equal(bad.statusCode,409,bad.body);
  assert.equal(await prisma.academyNotice.count({where:{href:`/sessions/${session.id}`}}),0);
  const change=await call('PATCH',`/api/academy/sessions/${session.id}/schedule`,keys.admin,{action:'RESCHEDULE',updatedAt:session.updatedAt.toISOString(),reason:'موعد يناسب الأسرة',scheduledAt:new Date(scheduledAt.getTime()+7200000).toISOString()});
  assert.equal(change.statusCode,200,change.body);
  const notices=(await call('GET','/api/academy/notices',keys.parent)).json().data;
  const n=notices.find((x:any)=>x.href===`/sessions/${session.id}`);assert.ok(n);
  await call('PATCH',`/api/academy/notices/${n.id}/read`,keys.stranger);
  assert.equal((await prisma.academyNotice.findUnique({where:{id:n.id}})).readAt,null);
  await call('PATCH',`/api/academy/notices/${n.id}/read`,keys.parent);
  assert.ok((await prisma.academyNotice.findUnique({where:{id:n.id}})).readAt);
  const adminDetails=(await call('GET',`/api/academy/sessions/${session.id}`,keys.admin)).json().data;
  assert.ok(adminDetails.notificationReceipts.find((x:any)=>x.id===n.id).readAt);
  assert.equal((await call('GET',`/api/academy/sessions/${session.id}`,keys.parent)).json().data.notificationReceipts,undefined);
  const cancelled=await call('PATCH',`/api/academy/sessions/${session.id}/schedule`,keys.admin,{action:'CANCEL',updatedAt:change.json().data.updatedAt,reason:'تعذر حضور المعلم'});
  assert.equal(cancelled.statusCode,200,cancelled.body);
  const makeupBody={action:'MAKEUP',updatedAt:cancelled.json().data.updatedAt,reason:'تعويض للأسرة',scheduledAt:new Date(scheduledAt.getTime()+86400000).toISOString()};
  const makeup=await call('PATCH',`/api/academy/sessions/${session.id}/schedule`,keys.admin,makeupBody);
  assert.equal(makeup.statusCode,200,makeup.body);assert.equal(makeup.json().data.makeupForId,session.id);
  assert.equal((await call('PATCH',`/api/academy/sessions/${session.id}/schedule`,keys.admin,makeupBody)).statusCode,409);
});

test('withdrawn families retain past classes but lose future schedule and class details', async () => {
  const { keys, users, course, childId } = await operationsFixture();
  const child = await prisma.studentProfile.findUniqueOrThrow({
    where: { id: childId }, include: { user: true },
  });
  const childKey = `withdrawn-child-${randomUUID()}`;
  actors[childKey] = {
    id: child.userId,
    email: child.user.email,
    token: app.jwt.sign({ id: child.userId, email: child.user.email, role: 'STUDENT', version: 0 }),
  };
  const past = await prisma.classSession.create({
    data: {
      courseId: course.id, teacherId: users.teacher.teacherProfile.id,
      title: 'حصة سابقة', scheduledAt: new Date(Date.now() - 86400000), durationMinutes: 45,
      status: 'COMPLETED',
    },
  });
  const future = await prisma.classSession.create({
    data: {
      courseId: course.id, teacherId: users.teacher.teacherProfile.id,
      title: 'حصة قادمة', scheduledAt: new Date(Date.now() + 86400000), durationMinutes: 45,
    },
  });
  await prisma.enrollment.create({
    data: { courseId: course.id, studentId: childId, enrolledAt: new Date(Date.now() - 2 * 86400000) },
  });
  for (const role of [keys.parent, childKey]) {
    assert.equal((await call('GET', `/api/academy/sessions/${future.id}`, role)).statusCode, 200);
    assert.ok((await call('GET', '/api/academy/schedule', role)).json().data.some((s: any) => s.id === future.id));
  }
  assert.equal((await call('GET', `/api/academy/sessions/${future.id}`, keys.stranger)).statusCode, 404);
  assert.equal((await call('GET', `/api/academy/sessions/${future.id}`, 'otherTeacher')).statusCode, 403);
  await prisma.enrollment.update({
    where: { courseId_studentId: { courseId: course.id, studentId: childId } },
    data: { status: 'CANCELLED' },
  });
  for (const role of [keys.parent, childKey]) {
    assert.equal((await call('GET', `/api/academy/sessions/${future.id}`, role)).statusCode, 404);
    assert.equal((await call('GET', `/api/academy/sessions/${past.id}`, role)).statusCode, 200);
    const schedule = (await call('GET', '/api/academy/schedule', role)).json().data;
    assert.ok(schedule.some((s: any) => s.id === past.id));
    assert.ok(!schedule.some((s: any) => s.id === future.id));
  }
  assert.equal((await call('GET', `/api/academy/sessions/${future.id}`, keys.teacher)).statusCode, 200);
  assert.equal((await call('GET', `/api/academy/sessions/${future.id}`, keys.admin)).statusCode, 200);
});

test('unified class respects report drafts, child isolation, reviewed skills and withdrawal history', async () => {
  const {keys,users,course,childId}=await operationsFixture(3);
  await prisma.enrollment.create({data:{courseId:course.id,studentId:childId,enrolledAt:new Date(Date.now()-86400000)}});
  const session=await fixtureSession(course.id,'تعلم الباء');await prisma.classSession.update({where:{id:session.id},data:{status:'COMPLETED'}});
  const report=await prisma.sessionReport.create({data:{sessionId:session.id,studentId:childId,note:'تقرير خاص حتى النشر'}});
  const first=await call('GET',`/api/academy/sessions/${session.id}`,keys.parent);
  assert.equal(first.statusCode,200,first.body);assert.equal(first.json().data.students[0].report,null);
  await prisma.sessionReport.update({where:{id:report.id},data:{publishedAt:new Date()}});
  assert.equal((await call('GET',`/api/academy/sessions/${session.id}`,keys.parent)).json().data.students[0].report.note,'تقرير خاص حتى النشر');
  const skill=await call('POST',`/api/academy/courses/${course.id}/skills`,keys.teacher,{title:'يميّز صوت حرف الباء'});
  assert.equal(skill.statusCode,201,skill.body);
  const assessment=await call('PUT',`/api/academy/skills/${skill.json().data.id}/progress`,keys.teacher,{studentId:childId,status:'MASTERED',note:'أتقن التمييز؛ نراجع الكتابة',version:0});
  assert.equal(assessment.statusCode,200,assessment.body);
  assert.equal((await call('PUT',`/api/academy/skills/${skill.json().data.id}/progress`,keys.parent,{studentId:childId,status:'MASTERED',note:'',version:1})).statusCode,403);
  assert.equal((await call('GET',`/api/academy/courses/${course.id}/skills`,keys.stranger)).statusCode,404);
  const request=await call('POST','/api/academy/requests',keys.parent,{studentId:childId,courseId:course.id,kind:'WITHDRAWAL',reason:'ظروف الأسرة'});
  assert.equal(request.statusCode,201,request.body);
  const decision=await call('PATCH',`/api/academy/requests/${request.json().data.id}`,keys.admin,{version:1,status:'RESOLVED',response:'أُلغي التسجيل مع حفظ التقرير والواجب'});
  assert.equal(decision.statusCode,200,decision.body);
  assert.equal((await prisma.enrollment.findUnique({where:{courseId_studentId:{courseId:course.id,studentId:childId}}})).status,'CANCELLED');
  assert.ok(await prisma.sessionReport.findUnique({where:{id:report.id}}));
  assert.equal((await call('GET',`/api/academy/sessions/${session.id}`,keys.parent)).statusCode,200);
  const privateChild=await prisma.studentProfile.findUniqueOrThrow({where:{id:childId}});
  await prisma.studentProfile.update({where:{id:childId},data:{parentId:users.stranger.parentProfile.id}});
  assert.equal((await call('GET',`/api/academy/sessions/${session.id}`,keys.parent)).statusCode,404);
  await prisma.studentProfile.update({where:{id:childId},data:{parentId:privateChild.parentId}});
});

test('policy drafts remain private and updates use optimistic concurrency', async () => {
  const {keys}=await operationsFixture();
  const current=await prisma.academyPolicy.findUnique({where:{id:'academy'}});
  const saved=await call('PUT','/api/academy/policy',keys.admin,{version:current?.version??0,published:false,content:'نص سياسات تجريبي غير منشور للأسرة'});
  assert.equal(saved.statusCode,200,saved.body);
  assert.equal((await call('GET','/api/academy/policy',keys.parent)).json().data,null);
  assert.equal((await call('PUT','/api/academy/policy',keys.admin,{version:0,published:true,content:'نص قديم يحاول الكتابة'})).statusCode,409);
  assert.equal((await call('PUT','/api/academy/policy',keys.parent,{version:saved.json().data.version,published:true,content:'محاولة تعديل الأسرة'})).statusCode,403);
});

test('a complete isolated database snapshot restores academy records and relations', async () => {
  const before=await prisma.courseApplication.count();
  assert.ok(before>0);
  const snapshot=await local.db.dumpDataDir();
  const {PGlite}=await import('@electric-sql/pglite');
  const restored=new PGlite({loadDataDir:snapshot});await restored.waitReady;
  try {
    const result=await restored.query('SELECT count(*)::int AS n FROM "CourseApplication"');
    assert.equal((result.rows[0] as {n:number}).n,before);
    const relations=await restored.query('SELECT count(*)::int AS n FROM "CourseApplication" a JOIN "StudentProfile" s ON s.id=a."studentId" JOIN "Course" c ON c.id=a."courseId"');
    assert.equal((relations.rows[0] as {n:number}).n,before);
    assert.equal((await restored.query('SELECT count(*)::int AS n FROM "AuditEvent"')).rows[0].n,await prisma.auditEvent.count());
  } finally {await restored.close();}
});


test('approving an intake request preserves an existing active enrollment history', async () => {
  const { keys, course, childId } = await operationsFixture();
  const application = (await call('POST', '/api/academy/applications', keys.parent, { studentId: childId, courseId: course.id })).json().data;
  const enrolledAt = new Date(Date.now() - 7 * 86400000);
  await prisma.enrollment.create({ data: { studentId: childId, courseId: course.id, enrolledAt } });
  const result = await call('PATCH', `/api/academy/applications/${application.id}`, keys.admin, { version: application.version, action: 'APPROVE', paymentStatus: 'PAID' });
  assert.equal(result.statusCode, 200, result.body);
  assert.equal(result.json().data.paymentStatus, 'WAIVED');
  assert.equal(result.json().data.paidAt, null);
  const enrollment = await prisma.enrollment.findUniqueOrThrow({ where: { courseId_studentId: { courseId: course.id, studentId: childId } } });
  assert.equal(enrollment.enrolledAt.toISOString(), enrolledAt.toISOString());
});

test('writing library, immutable assignments and private submissions form one teacher-reviewed journey', async () => {
  const {keys,users,course,childId}=await operationsFixture(3);
  const child=await prisma.studentProfile.findUniqueOrThrow({where:{id:childId}});
  const childKey='writing-child-'+childId;
  actors[childKey]={id:child.userId,email:'',token:app.jwt.sign({id:child.userId,role:'STUDENT',version:0})};
  await prisma.enrollment.create({data:{courseId:course.id,studentId:childId,enrolledAt:new Date(Date.now()-86400000)}});
  const session=await prisma.classSession.create({data:{courseId:course.id,teacherId:users.teacher.teacherProfile.id,title:'كتابة الباء',scheduledAt:new Date()}});
  const sessionPath='/api/writing/sessions/'+session.id;
  const guides=[[{x:800,y:240},{x:600,y:240},{x:450,y:240}],[{x:620,y:300}]];
  const definition={word:'بَاب',fontSize:150,mode:'GUIDED',guides,pathsReviewed:true};
  assert.equal((await call('POST','/api/writing/library',keys.parent,definition)).statusCode,403);
  assert.equal((await call('POST','/api/writing/library',keys.teacher,{...definition,pathsReviewed:false})).statusCode,400);
  assert.equal((await call('POST','/api/writing/library',keys.teacher,{...definition,word:'<script>'})).statusCode,400);
  const made=await call('POST','/api/writing/library',keys.teacher,definition);
  assert.equal(made.statusCode,200,made.body);const template=made.json().data;
  assert.equal((await call('GET','/api/writing/library','teacher')).json().data.some((t:any)=>t.id===template.id),false);
  const assignment={templateId:template.id,useAs:'ACTIVITY',title:'كتابة الباب'};
  assert.equal((await call('POST',sessionPath,'teacher',assignment)).statusCode,404);
  const assigned=await call('POST',sessionPath,keys.teacher,assignment);
  assert.equal(assigned.statusCode,201,assigned.body);const task=assigned.json().data;
  const path='/api/writing/tasks/'+task.id;
  assert.equal((await call('POST',sessionPath,keys.teacher,assignment)).json().data.id,task.id);
  await prisma.writingTemplate.update({where:{id:template.id},data:{word:'كلمة أخرى',fontSize:80,guides:[]}});
  const saved=await prisma.writingTask.findUniqueOrThrow({where:{id:task.id}});
  assert.equal(saved.word,'بَاب');assert.deepEqual(saved.guides,guides);
  assert.equal((await call('GET',path,childKey)).statusCode,404);
  await prisma.classSession.update({where:{id:session.id},data:{status:'LIVE'}});
  assert.equal((await call('GET','/api/writing/live/'+course.id,childKey)).json().data.sessionId,session.id);
  assert.equal((await call('GET','/api/writing/live/'+course.id,keys.stranger)).statusCode,404);
  const studentList=await call('GET',sessionPath,childKey);
  assert.equal(studentList.statusCode,200,studentList.body);
  assert.equal(studentList.json().data.tasks[0].attempt,null);
  assert.equal('attempt' in (await call('GET',sessionPath,keys.parent)).json().data.tasks[0],false);
  assert.equal((await call('GET',sessionPath,keys.stranger)).statusCode,404);
  assert.equal((await call('POST',path+'/submit',keys.parent,{strokes:guides})).statusCode,403);
  const check=await call('POST',path+'/check',childKey,{strokes:guides});
  assert.equal(check.statusCode,200,check.body);assert.equal(check.json().data.status,'ON_TRACK');
  const [a,b]=await Promise.all([call('POST',path+'/submit',childKey,{strokes:guides}),call('POST',path+'/submit',childKey,{strokes:[[...guides[0]].reverse()]})]);
  assert.equal(a.statusCode,200,a.body);assert.equal(b.statusCode,200,b.body);assert.equal(a.json().data.id,b.json().data.id);
  const attempt=a.json().data;assert.equal(attempt.verdict,'PENDING');
  assert.equal((await call('GET',sessionPath,childKey)).json().data.tasks[0].attempt.verdict,'PENDING');
  assert.equal((await call('GET','/api/writing/parent-progress',keys.parent)).json().data.length,0);
  await prisma.classSession.update({where:{id:session.id},data:{status:'COMPLETED'}});
  const parentProgress=await call('GET','/api/writing/parent-progress',keys.parent);
  assert.equal(parentProgress.statusCode,200,parentProgress.body);
  assert.deepEqual(parentProgress.json().data.map((p:any)=>[p.studentId,p.taskId,p.verdict,p.useAs]),[[childId,task.id,'PENDING','ACTIVITY']]);
  assert.equal((await call('GET',`/api/writing/parent-progress?studentId=${childId}`,keys.parent)).json().data[0].taskId,task.id);
  assert.equal((await call('GET',`/api/writing/parent-progress?studentId=${childId}`,keys.stranger)).json().data.length,0);
  assert.equal((await call('GET','/api/writing/parent-progress?studentId=not-an-id',keys.parent)).statusCode,400);
  assert.equal((await call('GET','/api/writing/parent-progress',keys.stranger)).json().data.length,0);
  assert.equal((await call('GET','/api/writing/parent-progress',childKey)).statusCode,403);
  const reviewPath='/api/writing/attempts/'+attempt.id+'/review';
  const family=(await call('GET',path,keys.parent)).json().data;
  assert.equal(family.attempts.length,1);assert.equal(family.canSubmit,false);assert.equal(family.attempts[0].feedback,'');
  assert.equal((await call('GET',path,keys.stranger)).statusCode,404);
  assert.equal((await call('PATCH',reviewPath,keys.stranger,{version:1,verdict:'ACHIEVED',feedback:'محاولة جيدة'})).statusCode,404);
  assert.equal((await call('PATCH',reviewPath,'teacher',{version:1,verdict:'ACHIEVED',feedback:'محاولة جيدة'})).statusCode,404);
  const review=await call('PATCH',reviewPath,keys.teacher,{version:1,verdict:'ACHIEVED',feedback:'أحسنت؛ راجع موضع النقطة'});
  assert.equal(review.statusCode,200,review.body);
  assert.equal((await call('GET',sessionPath,childKey)).json().data.tasks[0].attempt.verdict,'ACHIEVED');
  assert.equal((await call('GET','/api/writing/parent-progress',keys.parent)).json().data[0].verdict,'ACHIEVED');
  assert.equal((await call('PATCH',reviewPath,keys.teacher,{version:1,verdict:'PRACTICE',feedback:'تغيير قديم'})).statusCode,409);
  assert.equal((await call('DELETE',path,keys.teacher)).statusCode,409);
  await prisma.enrollment.updateMany({where:{courseId:course.id},data:{status:'CANCELLED'}});
  const history=await call('GET',path,childKey);assert.equal(history.statusCode,200,history.body);
  assert.equal(history.json().data.canSubmit,false);assert.equal(history.json().data.attempts[0].feedback,'أحسنت؛ راجع موضع النقطة');
  assert.equal((await call('POST',path+'/submit',childKey,{strokes:guides})).statusCode,403);
  await prisma.studentProfile.update({where:{id:childId},data:{parentId:users.stranger.parentProfile.id}});
  assert.equal((await call('GET',path,keys.parent)).statusCode,404);
  assert.equal((await call('GET','/api/writing/parent-progress',keys.parent)).json().data.length,0);
  assert.equal((await call('GET',`/api/writing/parent-progress?studentId=${childId}`,keys.parent)).json().data.length,0);
  assert.equal((await call('GET','/api/writing/parent-progress',keys.stranger)).json().data[0].taskId,task.id);
  assert.equal((await call('GET',`/api/writing/parent-progress?studentId=${childId}`,keys.stranger)).json().data[0].taskId,task.id);
  assert.equal((await call('GET',path,keys.stranger)).json().data.attempts.length,1);
});

test('parent writing progress limits each child separately and protects both siblings', async () => {
  const {keys,users,course,childId}=await operationsFixture(2);
  const sibling=(await call('POST','/api/academy/children',keys.parent,{name:'طفل كتابة ثان',age:8})).json().data.id;
  const session=await prisma.classSession.create({data:{courseId:course.id,teacherId:users.teacher.teacherProfile.id,title:'كتابة الأشقاء',scheduledAt:new Date(),status:'COMPLETED'}});
  const attempts=[
    ...Array.from({length:101},(_,index)=>({studentId:childId,index,submittedAt:new Date(Date.UTC(2026,0,2,0,0,index))})),
    ...Array.from({length:2},(_,index)=>({studentId:sibling,index,submittedAt:new Date(Date.UTC(2026,0,1,0,0,index))})),
  ].map((item)=>({...item,taskId:randomUUID()}));
  await prisma.writingTask.createMany({data:attempts.map(({taskId})=>({id:taskId,sessionId:session.id,title:'تدريب الكتابة',word:'بَاب',fontSize:140,mode:'SIMPLE',guides:[],useAs:'ACTIVITY'}))});
  await prisma.writingAttempt.createMany({data:attempts.map(({taskId,studentId,submittedAt})=>({taskId,studentId,submittedAt,strokes:[]}))});

  const progress=async (role:string,studentId?:string)=>{
    const query=studentId?`?studentId=${studentId}`:'';
    const response=await call('GET',`/api/writing/parent-progress${query}`,role);
    assert.equal(response.statusCode,200,response.body);
    return response.json().data;
  };
  const unfiltered=await progress(keys.parent);
  assert.equal(unfiltered.length,100);
  assert.ok(unfiltered.every((item:any)=>item.studentId===childId));
  const first=await progress(keys.parent,childId);
  assert.equal(first.length,100);
  assert.ok(first.every((item:any)=>item.studentId===childId));
  const second=await progress(keys.parent,sibling);
  assert.equal(second.length,2);
  assert.deepEqual(new Set(second.map((item:any)=>item.taskId)),new Set(attempts.filter((item)=>item.studentId===sibling).map((item)=>item.taskId)));
  assert.ok(second.every((item:any)=>item.studentId===sibling));
  assert.deepEqual(await progress(keys.stranger,childId),[]);
  assert.deepEqual(await progress(keys.stranger,sibling),[]);
});

test('writing homework opens only after class end and preserves separate siblings and manual assessment', async () => {
  const {keys,users,course,childId}=await operationsFixture(3);
  const other=(await call('POST','/api/academy/children',keys.parent,{name:'طفل كتابة ثان',age:8})).json().data.id;
  const siblingKeys=[];
  for(const id of [childId,other]){
    const s=await prisma.studentProfile.findUniqueOrThrow({where:{id}});
    const key='writing-homework-'+id;siblingKeys.push(key);
    actors[key]={id:s.userId,email:'',token:app.jwt.sign({id:s.userId,role:'STUDENT',version:0})};
    await prisma.enrollment.create({data:{courseId:course.id,studentId:id,enrolledAt:new Date('2020-01-01')}});
  }
  const session=await prisma.classSession.create({data:{courseId:course.id,teacherId:users.teacher.teacherProfile.id,title:'واجب كتابة خاص',scheduledAt:new Date(),status:'LIVE'}});
  const sessionPath='/api/writing/sessions/'+session.id;
  const template=(await call('POST','/api/writing/library',keys.teacher,{word:'مَدْرَسَة',fontSize:120,mode:'SIMPLE',guides:[]})).json().data;
  const task=(await call('POST',sessionPath,keys.teacher,{templateId:template.id,useAs:'HOMEWORK',title:'كلمة اختارها المعلم'})).json().data;
  const path='/api/writing/tasks/'+task.id;
  assert.equal((await call('GET',path,siblingKeys[0])).statusCode,404);
  assert.equal((await call('GET','/api/writing/homework',keys.parent)).json().data.length,0);
  await prisma.classSession.update({where:{id:session.id},data:{status:'COMPLETED'}});
  const strokes=[[{x:700,y:240},{x:500,y:250}]];
  assert.equal((await call('POST',path+'/check',siblingKeys[0],{strokes})).statusCode,400);
  assert.equal((await call('POST',path+'/submit',siblingKeys[0],{strokes:[[{x:1001,y:200}]]})).statusCode,400);
  assert.equal((await call('POST',path+'/submit',siblingKeys[0],{strokes})).statusCode,200);
  assert.equal((await call('GET',path,siblingKeys[1])).json().data.attempts.length,0);
  assert.equal((await call('POST',path+'/submit',siblingKeys[1],{strokes})).statusCode,200);
  const parent=(await call('GET',path,keys.parent)).json().data;
  assert.equal(parent.attempts.length,2);assert.ok(parent.attempts.every((a:any)=>a.guidance===null&&a.verdict==='PENDING'));
  assert.equal((await call('GET','/api/writing/homework',keys.parent)).json().data.length,2);
  assert.equal((await call('GET','/api/writing/homework',keys.stranger)).json().data.length,0);
  const activity=(await call('POST',sessionPath,keys.teacher,{templateId:template.id,useAs:'ACTIVITY',title:'نشاط قابل للإزالة'})).json().data;
  assert.equal((await call('DELETE','/api/writing/tasks/'+activity.id,keys.teacher)).statusCode,200);
  const latest=await prisma.auditEvent.findMany({where:{targetId:activity.id}});
  assert.deepEqual(latest.map((a:any)=>a.action).sort(),['WRITING_ASSIGNED','WRITING_UNASSIGNED']);
});


test('enrollment confirmations are transactional, deduplicated and recheck active enrollment before sending', async () => {
  const { keys, users, course, childId } = await operationsFixture(1);
  const { config } = await import('../apps/api/src/config');
  const { dispatchNotifications } = await import('../apps/api/src/lib/notifications');
  const previous = { ...config };
  const originalFetch = globalThis.fetch;
  await prisma.user.update({ where: { id: users.parent.id }, data: { whatsappOptIn: true, whatsappPhone: '201000000001' } });
  const application = (await call('POST', '/api/academy/applications', keys.parent, { studentId: childId, courseId: course.id })).json().data;
  assert.equal(await prisma.whatsAppNotification.count({ where: { studentId: childId } }), 0);
  const approved = await call('PATCH', `/api/academy/applications/${application.id}`, keys.admin, { version: application.version, action: 'APPROVE' });
  assert.equal(approved.statusCode, 200, approved.body);
  const enrollment = await prisma.enrollment.findFirstOrThrow({ where: { studentId: childId, courseId: course.id } });
  const notice = await prisma.whatsAppNotification.findFirstOrThrow({ where: { referenceId: enrollment.id } });
  assert.equal(notice.kind, 'ENROLLMENT');
  assert.equal(notice.recipientUserId, users.parent.id);
  assert.equal(notice.status, 'PENDING');
  assert.equal((await call('POST', `/api/admin/courses/${course.id}/enrollments`, keys.admin, { studentId: childId })).statusCode, 201);
  assert.equal((await call('PATCH', `/api/academy/applications/${application.id}`, keys.admin, { version: application.version, action: 'APPROVE' })).statusCode, 409);
  assert.equal(await prisma.whatsAppNotification.count({ where: { referenceId: enrollment.id } }), 1);
  let sent: any[] = [];
  try {
    Object.assign(config, { WHATSAPP_ENABLED: false, WHATSAPP_ACCESS_TOKEN: 'mock-only', WHATSAPP_PHONE_NUMBER_ID: '1234', WHATSAPP_API_VERSION: 'v25.0', WHATSAPP_TEMPLATE_NAME: 'academy_update' });
    assert.equal((await dispatchNotifications()).processed, 0);
    assert.equal((await prisma.whatsAppNotification.findUnique({ where: { id: notice.id } })).status, 'PENDING');
    // Other scenarios' records must not be sent by this isolated provider mock.
    await prisma.whatsAppNotification.updateMany({ where: { status: 'PENDING', studentId: { not: childId } }, data: { availableAt: new Date(Date.now() + 86400000) } });
    config.WHATSAPP_ENABLED = true;
    globalThis.fetch = (async (_url: any, options: any) => {
      sent.push(JSON.parse(options.body));
      return new Response(JSON.stringify({ messages: [{ id: 'mock-enrollment' }] }), { status: 200 });
    }) as any;
    await dispatchNotifications();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, '201000000001');
    const params = sent[0].template.components[0].parameters;
    assert.equal(params.length, 4);
    assert.equal(params[1].text, course.title);
    assert.match(params[2].text, /تم تأكيد التسجيل/);
    assert.match(params[3].text, /\/academy$/);
    await dispatchNotifications();
    assert.equal(sent.length, 1);
    const second = await operationsFixture();
    await prisma.user.update({ where: { id: second.users.parent.id }, data: { whatsappOptIn: true, whatsappPhone: '201000000002' } });
    const manual = await call('POST', `/api/admin/courses/${second.course.id}/enrollments`, second.keys.admin, { studentId: second.childId });
    assert.equal(manual.statusCode, 201, manual.body);
    await prisma.enrollment.update({ where: { id: manual.json().data.id }, data: { status: 'CANCELLED' } });
    await dispatchNotifications();
    assert.equal(sent.length, 1);
    assert.equal((await prisma.whatsAppNotification.findFirst({ where: { referenceId: manual.json().data.id } })).status, 'SKIPPED');
    const status = await call('GET', '/api/notifications/status', keys.admin);
    assert.equal(status.json().data.setupChecks.length, 5);
    assert.ok(!status.body.includes('mock-only'));
    const optedOut = await operationsFixture();
    const skipped = await call('POST', `/api/admin/courses/${optedOut.course.id}/enrollments`, optedOut.keys.admin, { studentId: optedOut.childId });
    assert.equal((await prisma.whatsAppNotification.findFirst({ where: { referenceId: skipped.json().data.id } })).status, 'SKIPPED');
  } finally {
    globalThis.fetch = originalFetch;
    Object.assign(config, previous);
  }
});

// Separate student-experience scenarios get distinct valid principals so the
// suite's production rate limit remains enabled across all integration tests.
async function freshStudentExperienceActors() {
  for (const [key, role] of Object.entries({ admin: 'ADMIN', teacher: 'TEACHER', otherTeacher: 'TEACHER', student: 'STUDENT', outsider: 'STUDENT', parent: 'PARENT' }) as [string, 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT'][]) {
    const email = `${key}-${randomUUID()}@midad.test`;
    const user = await prisma.user.create({ data: { name: key, email, role, passwordHash: 'integration-fixture', ...(role === 'TEACHER' ? { teacherProfile: { create: { bio: '', qualifications: [], hourlyRate: 0 } } } : role === 'STUDENT' ? { studentProfile: { create: { age: 10 } } } : role === 'PARENT' ? { parentProfile: { create: {} } } : {}) } });
    if (role === 'TEACHER' || role === 'ADMIN') { const { encryptSecret, newSecret } = await import('../apps/api/src/lib/staff-mfa'); await prisma.staffMfa.create({ data: { userId: user.id, encryptedSecret: encryptSecret(newSecret()), enabledAt: new Date() } }); }
    actors[key] = { id: user.id, email, token: app.jwt.sign({ id: user.id, email, role, version: user.tokenVersion, ...(['TEACHER', 'ADMIN'].includes(role) ? { mfa: true } : {}) }) };
  }
}

test('Batch A secures ordered lessons, configured rewards, and student notifications', async () => {
  await freshStudentExperienceActors();
  const created = await createCourse({ title: 'Batch A ordered learning', description: 'Student experience permission test', price: 0 });
  assert.equal(created.statusCode, 201, created.body);
  const courseId = created.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
  const outsider = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  const first = await prisma.courseContent.create({ data: { courseId, title: 'First', description: '', order: 0, type: 'PDF', contentUrl: 'https://example.com/first.pdf', duration: 10 } });
  const second = await prisma.courseContent.create({ data: { courseId, title: 'Second', description: '', order: 1, type: 'PDF', contentUrl: 'https://example.com/second.pdf', duration: 10 } });
  assert.equal((await call('PATCH', `/api/student-experience/courses/${courseId}/settings`, 'student', { sequentialLessons: true })).statusCode, 403);
  assert.equal((await call('PATCH', `/api/student-experience/courses/${courseId}/settings`, 'admin', { sequentialLessons: true })).statusCode, 200);
  assert.equal((await call('PATCH', `/api/student-experience/lessons/${second.id}/settings`, 'admin', { requiresApproval: true })).statusCode, 200);
  const before = await call('GET', `/api/courses/${courseId}/lessons`, 'student');
  assert.equal(before.statusCode, 200);
  assert.equal(before.json().data[1].unlocked, false);
  assert.equal(before.json().data[1].contentUrl, '');
  assert.equal((await call('PATCH', `/api/learning/lessons/${second.id}`, 'student', { completed: true })).statusCode, 403);
  assert.equal((await call('GET', `/api/student-experience/courses/${courseId}`, 'outsider')).statusCode, 403);
  assert.equal((await call('POST', `/api/student-experience/lessons/${second.id}/unlock`, 'otherTeacher', { studentId: student.id })).statusCode, 403);
  assert.equal((await call('POST', `/api/student-experience/lessons/${second.id}/unlock`, 'teacher', { studentId: student.id })).statusCode, 200);
  assert.equal((await call('GET', `/api/courses/${courseId}/lessons`, 'student')).json().data[1].unlocked, false);
  assert.equal((await call('PUT', '/api/student-experience/reward-rules/lesson_completed', 'student', { xp: 5, coins: 2, coursePoints: 3, enabled: true })).statusCode, 403);
  assert.equal((await call('PUT', '/api/student-experience/reward-rules/lesson_completed', 'admin', { xp: 5, coins: 2, coursePoints: 3, enabled: true })).statusCode, 200);
  const xpBefore = (await prisma.studentProfile.findUniqueOrThrow({ where: { id: student.id } })).totalPoints;
  assert.equal((await call('PATCH', `/api/learning/lessons/${first.id}`, 'student', { completed: true })).statusCode, 200);
  assert.equal((await call('PATCH', `/api/learning/lessons/${first.id}`, 'student', { completed: true })).statusCode, 200);
  assert.equal((await prisma.studentProfile.findUniqueOrThrow({ where: { id: student.id } })).totalPoints, xpBefore + 5);
  assert.equal((await call('PATCH', `/api/student-experience/lessons/${first.id}/settings`, 'admin', { requiresApproval: true })).statusCode, 200);
  assert.equal((await call('GET', `/api/courses/${courseId}/lessons`, 'student')).json().data[0].unlocked, true);
  assert.equal(await prisma.studentRewardEvent.count({ where: { studentId: student.id, event: 'lesson_completed', courseId } }), 1);
  assert.equal((await call('GET', `/api/courses/${courseId}/lessons`, 'student')).json().data[1].unlocked, true);
  assert.equal((await call('GET', '/api/student-experience/overview', 'outsider')).json().data.courses.some((item: { id: string }) => item.id === courseId), false);
  const notification = (await call('GET', '/api/student-experience/notifications', 'student')).json().data.find((item: { body: string }) => item.body === 'Second');
  assert.ok(notification);
  assert.equal((await call('PATCH', `/api/student-experience/notifications/${notification.id}/read`, 'outsider')).statusCode, 404);
  assert.equal((await call('PATCH', `/api/student-experience/notifications/${notification.id}/read`, 'student')).statusCode, 200);
  assert.equal((await prisma.studentNotification.findUniqueOrThrow({ where: { id: notification.id } })).readAt !== null, true);
  assert.equal((await call('POST', `/api/student-experience/students/${outsider.id}/level-approval`, 'teacher', { level: 'advanced' })).statusCode, 403);
  assert.equal((await call('POST', `/api/student-experience/students/${student.id}/level-approval`, 'teacher', { level: 'advanced' })).statusCode, 200);
  assert.equal((await prisma.studentProfile.findUniqueOrThrow({ where: { id: student.id } })).level, 'advanced');
});

test('Batch B schedule is student scoped and ordered homework grades on the server', async () => {
  await freshStudentExperienceActors();
  const response = await createCourse({ title: 'Batch B schedule and words', description: 'Scoped schedule fixture', price: 0 });
  assert.equal(response.statusCode, 201);
  const courseId = response.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
  const session = await fixtureSession(courseId, 'Word order');
  const question = { id: randomUUID(), text: 'رتب الكلمات', type: 'ORDERING', points: 5, options: ['الشمس', 'تشرق'], correctOrder: ['تشرق', 'الشمس'] };
  const foreignImage = { id: randomUUID(), text: 'اختر الصورة', type: 'MCQ', points: 5, options: ['شمس', 'قمر'], correctAnswer: 'شمس', optionImages: { 'شمس': 'https://example.com/unassigned.png' } };
  assert.equal((await call('PUT', `/api/homework/${session.id}`, 'admin', { title: 'Image choices', version: 0, questions: [foreignImage] })).statusCode, 400);
  assert.equal((await call('PUT', `/api/homework/${session.id}`, 'admin', { title: 'Word order', dueAt: new Date(Date.now() + 86400000).toISOString(), version: 0, questions: [question] })).statusCode, 200);
  const ownSchedule = (await call('GET', '/api/student-experience/schedule', 'student')).json().data;
  assert.ok(ownSchedule.some((item: { id: string }) => item.id === session.id));
  assert.ok(!(await call('GET', '/api/student-experience/schedule', 'outsider')).json().data.some((item: { id: string }) => item.id === session.id));
  assert.equal((await call('GET', '/api/student-experience/schedule', 'parent')).statusCode, 403);
  await prisma.classSession.update({ where: { id: session.id }, data: { status: 'COMPLETED' } });
  const assignment = await call('GET', `/api/homework/${session.id}`, 'student');
  assert.equal(assignment.statusCode, 200);
  assert.ok((await call('GET', '/api/homework', 'student')).json().data.some((item: { id: string; dueAt: string }) => item.id === session.id && item.dueAt));
  assert.equal(assignment.json().data.homework.questions[0].correctOrder, undefined);
  assert.equal((await call('GET', `/api/homework/${session.id}`, 'outsider')).statusCode, 403);
  const wrong = await call('POST', `/api/homework/${session.id}/submit`, 'student', { version: 1, answers: { [question.id]: ['الشمس', 'تشرق'] } });
  assert.equal(wrong.statusCode, 200);
  assert.equal(wrong.json().data.grades, undefined);
  const saved = await prisma.homeworkSubmission.findUniqueOrThrow({ where: { sessionId_studentId_attemptNo: { attemptNo:1,sessionId: session.id, studentId: (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } })).id } } });
  assert.equal((saved.grades as Record<string, number>)[question.id], 0);
  const content = await prisma.courseContent.create({ data: { courseId, title: 'Quiz gate', description: '', order: 0, type: 'EXERCISE', contentUrl: '', duration: 10 } });
  await prisma.quiz.create({ data: { courseContentId: content.id, title: 'Quiz gate' } });
  assert.equal((await call('GET', `/api/student-experience/lessons/${content.id}`, 'student')).statusCode, 200);
  assert.equal((await call('GET', `/api/student-experience/lessons/${content.id}`, 'outsider')).statusCode, 403);
  assert.equal((await call('PATCH', `/api/learning/lessons/${content.id}`, 'student', { completed: true })).statusCode, 409);
});

test('Batch C progress and badges are student scoped, and repeat quiz awards stay unique', async () => {
  await freshStudentExperienceActors();
  const response = await createCourse({ title: 'Batch C real progress', description: 'Scoped progress fixture', price: 0 });
  assert.equal(response.statusCode, 201);
  const courseId = response.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const outsider = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
  const content = await prisma.courseContent.create({ data: { courseId, title: 'Completed reading', description: '', order: 0, type: 'EXERCISE', contentUrl: '', duration: 10 } });
  await prisma.learningState.create({ data: { studentId: student.id, contentId: content.id, completedAt: new Date() } });
  const quiz = await prisma.quiz.create({ data: { courseContentId: content.id, title: 'Completed reading quiz' } });
  const result = await prisma.studentQuizResult.create({ data: { studentId: student.id, quizId: quiz.id, score: 100, passed: true, answers: {}, status: 'COMPLETE' } });
  const { awardQuiz } = await import('../apps/api/src/lib/rewards');
  await awardQuiz(result.id);
  await awardQuiz(result.id);
  assert.equal(await prisma.pointTransaction.count({ where: { studentId: student.id, eventKey: `quiz:${quiz.id}:${student.id}` } }), 1);
  const progress = await call('GET', '/api/student-experience/progress', 'student');
  assert.equal(progress.statusCode, 200, progress.body);
  assert.deepEqual(progress.json().data.lessons, { completed: 1, total: 1 });
  assert.deepEqual(progress.json().data.quizzes, { passed: 1, attempted: 1 });
  assert.equal(progress.json().data.rewards.lifetimeXp, 20);
  assert.equal(progress.json().data.rewards.coins, 0);
  assert.equal(progress.json().data.rewards.coursePoints, 0);
  const badges = await call('GET', '/api/student-experience/achievements', 'student');
  assert.equal(badges.statusCode, 200);
  assert.ok(badges.json().data.some((badge: { name: string; earnedAt: string | null }) => badge.name === 'Perfect Score' && badge.earnedAt));
  assert.equal((await call('GET', '/api/student-experience/progress', 'outsider')).json().data.lessons.completed, 0);
  assert.equal((await call('GET', '/api/student-experience/achievements', 'outsider')).json().data.some((badge: { earnedAt: string | null }) => badge.earnedAt), false);
  assert.equal((await call('GET', '/api/student-experience/progress', 'parent')).statusCode, 403);
  assert.equal((await call('GET', '/api/student-experience/achievements', 'teacher')).statusCode, 403);
  assert.equal(await prisma.achievement.count({ where: { studentId: student.id, badge: { name: 'Perfect Score' } } }), 1);
  assert.equal((await prisma.studentProfile.findUniqueOrThrow({ where: { id: student.id } })).totalPoints, 20);
});

test('Batch D scopes profile, cosmetics, notifications, and verified celebration rewards', async () => {
  await freshStudentExperienceActors();
  const courseResponse = await createCourse({ title: 'Batch D completion', description: 'Verified completion fixture', price: 0 });
  assert.equal(courseResponse.statusCode, 201, courseResponse.body);
  const courseId = courseResponse.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const outsider = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
  const lesson = await prisma.courseContent.create({ data: { courseId, title: 'Verified lesson', description: '', order: 0, type: 'PDF', contentUrl: 'https://example.com/lesson.pdf', duration: 10 } });
  assert.equal((await call('GET', `/api/student-experience/lessons/${lesson.id}/completion`, 'student')).statusCode, 403);
  assert.equal((await call('POST', '/api/student-experience/cosmetics', 'student', { kind: 'FRAME', name: 'Golden frame' })).statusCode, 403);
  const itemResponse = await call('POST', '/api/student-experience/cosmetics', 'admin', { kind: 'FRAME', name: 'Golden frame', imageUrl: '/stitch/frame.png' });
  assert.equal(itemResponse.statusCode, 201, itemResponse.body);
  const itemId = itemResponse.json().data.id;
  assert.equal((await call('PATCH', '/api/student-experience/profile/cosmetics/FRAME', 'student', { itemId })).statusCode, 403);
  assert.equal((await call('POST', `/api/student-experience/cosmetics/${itemId}/grants`, 'admin', { reason:'Local verification', studentId: student.id })).statusCode, 403);
  assert.equal((await call('PATCH', `/api/student-experience/cosmetics/${itemId}/approval`, 'admin', { approved: true })).statusCode, 200);
  assert.equal((await call('POST', `/api/student-experience/cosmetics/${itemId}/grants`, 'admin', { reason:'Local verification', studentId: student.id })).statusCode, 200);
  assert.equal((await call('POST', `/api/student-experience/cosmetics/${itemId}/grants`, 'admin', { reason:'Local verification', studentId: student.id })).statusCode, 200);
  assert.equal(await prisma.studentCosmeticOwnership.count({ where: { studentId: student.id, itemId } }), 1);
  assert.equal((await call('PATCH', '/api/student-experience/profile/cosmetics/FRAME', 'outsider', { itemId })).statusCode, 403);
  assert.equal((await call('PATCH', '/api/student-experience/profile/cosmetics/TITLE', 'student', { itemId })).statusCode, 403);
  assert.equal((await call('PATCH', '/api/student-experience/profile/cosmetics/FRAME', 'student', { itemId })).statusCode, 200);
  assert.equal((await call('GET', '/api/student-experience/profile', 'student')).json().data.selections.FRAME, itemId);
  assert.equal((await call('GET', '/api/student-experience/profile', 'outsider')).json().data.cosmetics.length, 0);
  assert.equal((await call('PATCH', '/api/student-experience/profile/preferences', 'student', { language: 'en', theme: 'dark', autoSpeak: true })).statusCode, 200);
  assert.equal((await call('GET', '/api/auth/me', 'student')).json().data.studentProfile.uiLanguage, 'en');
  assert.equal((await call('GET', '/api/auth/me', 'outsider')).json().data.studentProfile.uiLanguage, 'ar');
  assert.deepEqual((await call('GET', '/api/student-experience/profile', 'student')).json().data.preferences, { language: 'en', theme: 'dark', autoSpeak: true });
  assert.equal((await call('PATCH', '/api/student-experience/profile/preferences', 'parent', { language: 'en' })).statusCode, 403);
  await prisma.studentNotification.createMany({ data: [
    { studentId: student.id, title: 'Own', body: 'For student' },
    { studentId: outsider.id, title: 'Other', body: 'For outsider' },
  ] });
  assert.equal((await call('PATCH', '/api/student-experience/notifications/read-all', 'student')).statusCode, 200);
  assert.equal(await prisma.studentNotification.count({ where: { studentId: student.id, readAt: null } }), 0);
  assert.equal(await prisma.studentNotification.count({ where: { studentId: outsider.id, readAt: null } }), 1);
  assert.equal((await call('PUT', '/api/student-experience/reward-rules/lesson_completed', 'admin', { xp: 7, coins: 4, coursePoints: 2, enabled: true })).statusCode, 200);
  assert.equal((await call('PATCH', `/api/learning/lessons/${lesson.id}`, 'student', { completed: true })).statusCode, 200);
  const first = await call('GET', `/api/student-experience/lessons/${lesson.id}/completion`, 'student');
  assert.equal(first.statusCode, 200, first.body);
  assert.deepEqual({ xp: first.json().data.reward.xp, coins: first.json().data.reward.coins, coursePoints: first.json().data.reward.coursePoints }, { xp: 7, coins: 4, coursePoints: 2 });
  assert.equal((await call('GET', `/api/student-experience/lessons/${lesson.id}/completion`, 'outsider')).statusCode, 403);
  assert.equal((await call('PATCH', `/api/learning/lessons/${lesson.id}`, 'student', { completed: true })).statusCode, 200);
  assert.equal((await call('GET', `/api/student-experience/lessons/${lesson.id}/completion`, 'student')).json().data.completedAt, first.json().data.completedAt);
  assert.equal(await prisma.studentRewardEvent.count({ where: { studentId: student.id, sourceKey: `lesson_completed:${student.id}:${lesson.id}` } }), 1);
});

test('Phase 5 Batch A gates worlds, versions, assignments and leaderboard consent', async () => {
  await freshStudentExperienceActors();
  const { parseGameContent, scoreGameAnswer } = await import('../apps/api/src/lib/educational-games');
  const definition = parseGameContent({ type: 'LETTER_RECOGNITION', items: [{ id: 'letter-1', prompt: 'اختر حرف ب', points: 4, options: [{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }], answerId: 'b' }] }, 'LETTER_RECOGNITION');
  assert.deepEqual(scoreGameAnswer(definition, 'letter-1', 'b'), { correct: true, points: 4 });
  assert.deepEqual(scoreGameAnswer(definition, 'letter-1', 'a'), { correct: false, points: 0 });
  const course = await createCourse({ title: 'Game City course', description: 'Game course', price: 0 });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  const profile = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  await prisma.studentProfile.update({ where: { id: profile.id }, data: { parentId: parent.id } });
  const worldBody = { slug: `letters-${randomUUID()}`, title: 'مملكة الحروف', description: 'تمييز الحروف', imageUrl: '/stitch/game_world_letters.png', allowedLevels: ['beginner'], courseIds: [courseId] };
  assert.equal((await call('POST', '/api/game-city/worlds', 'teacher', worldBody)).statusCode, 403);
  const world = await call('POST', '/api/game-city/worlds', 'admin', worldBody);
  assert.equal(world.statusCode, 201, world.body);
  const worldId = world.json().data.id;
  assert.equal((await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'admin')).statusCode, 200);
  const game = await call('POST', '/api/game-city/games', 'admin', { worldId, type: 'LETTER_RECOGNITION', title: 'تمييز الحروف', description: 'اختر الحرف الصحيح', imageUrl: '/stitch/game_world_letters.png', instructions: 'انظر ثم اختر' });
  assert.equal(game.statusCode, 201, game.body);
  const gameId = game.json().data.id;
  const version = await call('POST', `/api/game-city/games/${gameId}/versions`, 'admin', { content: definition, reward: { xp: 12, coins: 3, coursePoints: 2 } });
  assert.equal(version.statusCode, 201, version.body);
  await reviewGame(gameId);
  assert.equal((await call('POST', `/api/game-city/games/${gameId}/versions/1/publish`, 'admin')).statusCode, 200);
  assert.equal((await call('POST', `/api/game-city/games/${gameId}/assignments/${courseId}`, 'otherTeacher')).statusCode, 403);
  assert.equal((await call('POST', `/api/game-city/games/${gameId}/assignments/${courseId}`, 'teacher')).statusCode, 200);
  const before = await call('GET', '/api/game-city/catalog', 'student');
  assert.equal(before.statusCode, 200, before.body);
  assert.equal(before.json().data.worlds.find((item: { id: string }) => item.id === worldId).unlocked, false);
  await prisma.enrollment.create({ data: { courseId, studentId: profile.id } });
  const after = await call('GET', '/api/game-city/catalog', 'student');
  assert.equal(after.statusCode, 200, after.body);
  assert.equal(after.json().data.worlds.find((item: { id: string }) => item.id === worldId).games[0].unlocked, true);
  assert.equal((await call('GET', `/api/game-city/games/${gameId}`, 'outsider')).json().data.unlocked, false);
  assert.equal((await call('GET', `/api/game-city/games/${gameId}`, 'student')).body.includes('answerId'), false);
  assert.deepEqual((await call('GET', `/api/game-city/games/${gameId}`, 'student')).json().data.configuredReward, { xp: 12, coins: 3, coursePoints: 2 });
  for (const url of ['https://127.0.0.1/test.mp3','https://foo.local/test.mp3','https://user@example.com/test.mp3']) {
    assert.equal((await call('POST','/api/game-city/audio','admin',{label:'Invalid',url})).statusCode,400);
  }
  const audio = await call('POST', '/api/game-city/audio', 'admin', { label: 'Verified pronunciation', url: 'https://example.com/phase5-pronunciation.mp3' });
  assert.equal(audio.statusCode, 201, audio.body);
  const listening = await call('POST', '/api/game-city/games', 'admin', { worldId, type: 'LISTENING_SOUND', title: 'استماع', description: 'اختر الصوت', instructions: 'استمع ثم اختر' });
  assert.equal(listening.statusCode, 201, listening.body);
  const listeningId = listening.json().data.id;
  assert.equal((await call('POST', `/api/game-city/games/${listeningId}/versions`, 'admin', { content: { type: 'LISTENING_SOUND', items: [{ id: 'sound-1', prompt: 'استمع', promptAudioUrl: 'https://example.com/phase5-pronunciation.mp3', points: 3, options: [{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }], answerId: 'b' }] } })).statusCode, 201);
  assert.equal((await call('POST', `/api/game-city/games/${listeningId}/versions/1/publish`, 'admin')).statusCode, 400);
  assert.equal((await call('POST', `/api/game-city/audio/${audio.json().data.id}/verify`, 'admin')).statusCode, 200);
  await reviewGame(listeningId);
  assert.equal((await call('POST', `/api/game-city/games/${listeningId}/versions/1/publish`, 'admin')).statusCode, 200);
  assert.equal((await call('PUT', `/api/game-city/leaderboard-consent/${profile.id}`, 'student', { consent: true })).statusCode, 403);
  assert.equal((await call('PUT', `/api/game-city/leaderboard-consent/${profile.id}`, 'otherParent', { consent: true })).statusCode, 404);
  const unconfigured = await call('GET', '/api/game-city/leaderboards?scope=ACADEMY', 'student');
  assert.equal(unconfigured.statusCode, 200, unconfigured.body);
  assert.equal(unconfigured.json().data.periodEndsAt, null);
  assert.equal(unconfigured.json().data.self.points, 0);
  assert.deepEqual(unconfigured.json().data.entries, []);
  assert.equal((await call('PUT', '/api/game-city/settings', 'admin', { timeZone: 'Asia/Riyadh' })).statusCode, 200);
  await prisma.studentRewardEvent.create({ data: { studentId: profile.id, event: 'test_game', sourceKey: `phase5:${randomUUID()}`, xp: 7 } });
  assert.equal((await call('GET', '/api/game-city/catalog', 'student')).json().data.leaderboard.entries.some((entry: { isSelf: boolean }) => entry.isSelf), false);
  assert.equal((await call('PUT', `/api/game-city/leaderboard-consent/${profile.id}`, 'parent', { consent: true })).statusCode, 200);
  assert.equal((await call('GET', '/api/game-city/catalog', 'student')).json().data.leaderboard.consented, true);
  assert.equal((await call('GET', '/api/game-city/catalog', 'student')).json().data.leaderboard.entries.find((entry: { isSelf: boolean }) => entry.isSelf).xp, 7);
  const board=async()=> (await call('GET','/api/game-city/catalog','student')).json().data.leaderboard;
  for(const entry of (await board()).entries)assert.deepEqual(Object.keys(entry).sort(),['firstName','isSelf','xp']);
  const prior=await prisma.studentProfile.findUniqueOrThrow({where:{id:profile.id}});
  const other=await prisma.parentProfile.findUniqueOrThrow({where:{userId:actors.otherParent.id}});
  for(const parentId of [other.id,prior.parentId]){
    await prisma.studentProfile.update({where:{id:profile.id},data:{parentId}});
    assert.equal((await board()).consented,false);
    assert.equal((await call('GET','/api/game-city/leaderboards?scope=ACADEMY','student')).json().data.self.shared,false);
  }
});

test('Phase 5 Batch B validates playable attempts, opaque answers, audio, and one-time rewards', async () => {
  await freshStudentExperienceActors();
  const course = await createCourse({ title: 'Playable Game Course', description: 'Game course', price: 0 });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  const profile = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const world = await call('POST', '/api/game-city/worlds', 'admin', { slug: `play-${randomUUID()}`, title: 'عالم', description: 'عالم الألعاب', allowedLevels: ['beginner'], courseIds: [courseId] });
  assert.equal(world.statusCode, 201, world.body);
  const worldId = world.json().data.id;
  assert.equal((await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'admin')).statusCode, 200);
  const makeGame = async (type: string, content: unknown, reward = { xp: 9, coins: 2, coursePoints: 3 }) => {
    const game = await call('POST', '/api/game-city/games', 'admin', { worldId, type, title: `Game ${type}`, description: 'Practice', instructions: 'Follow the prompt' });
    assert.equal(game.statusCode, 201, game.body);
    const gameId = game.json().data.id;
    assert.equal((await call('POST', `/api/game-city/games/${gameId}/versions`, 'admin', { content, reward })).statusCode, 201);
    await reviewGame(gameId);
    assert.equal((await call('POST', `/api/game-city/games/${gameId}/versions/1/publish`, 'admin')).statusCode, 200);
    assert.equal((await call('POST', `/api/game-city/games/${gameId}/assignments/${courseId}`, 'teacher')).statusCode, 200);
    return gameId;
  };
  const letterId = await makeGame('LETTER_RECOGNITION', { type: 'LETTER_RECOGNITION', items: [{ id: 'letter', prompt: 'ب', points: 4, options: [{ id: 'one', label: 'أ' }, { id: 'two', label: 'ب' }], answerId: 'two' }] });
  assert.equal((await call('POST', `/api/game-city/games/${letterId}/attempts`, 'outsider', {})).statusCode, 403);
  assert.equal((await call('POST', `/api/game-city/games/${letterId}/attempts`, 'student', {})).statusCode, 403);
  await prisma.enrollment.create({ data: { courseId, studentId: profile.id } });
  const start = await call('POST', `/api/game-city/games/${letterId}/attempts`, 'student', {});
  assert.equal(start.statusCode, 201, start.body);
  assert.equal(start.body.includes('answerId'), false);
  assert.equal(start.body.includes('optionId'), false);
  const attemptId = start.json().data.attemptId;
  const item = start.json().data.content.items[0];
  const correctToken = item.options.find((choice: { label: string }) => choice.label === 'ب').token;
  const wrongToken = item.options.find((choice: { label: string }) => choice.label === 'أ').token;
  assert.equal((await call('GET', `/api/game-city/attempts/${attemptId}`, 'outsider')).statusCode, 404);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/complete`, 'student', {})).statusCode, 409);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/answers`, 'student', { itemId: 'letter', response: correctToken, score: 9999 })).statusCode, 400);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/answers`, 'student', { itemId: 'letter', response: 'fake-token' })).statusCode, 400);
  const answer = await call('POST', `/api/game-city/attempts/${attemptId}/answers`, 'student', { itemId: 'letter', response: correctToken });
  assert.equal(answer.statusCode, 200, answer.body);
  assert.equal(answer.json().data.score, 4);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/answers`, 'student', { itemId: 'letter', response: wrongToken })).json().data.score, 4);
  const complete = await call('POST', `/api/game-city/attempts/${attemptId}/complete`, 'student', {});
  assert.equal(complete.statusCode, 200, complete.body);
  assert.deepEqual(complete.json().data.earned, { xp: 9, coins: 2, coursePoints: 3 });
  assert.deepEqual((await call('POST', `/api/game-city/attempts/${attemptId}/complete`, 'student', {})).json().data.earned, { xp: 0, coins: 0, coursePoints: 0 });
  const retry = await call('POST', `/api/game-city/games/${letterId}/attempts`, 'student', {});
  const retryId = retry.json().data.attemptId;
  const retryToken = retry.json().data.content.items[0].options[0].token;
  assert.equal((await call('POST', `/api/game-city/attempts/${retryId}/answers`, 'student', { itemId: 'letter', response: retryToken })).statusCode, 200);
  assert.deepEqual((await call('POST', `/api/game-city/attempts/${retryId}/complete`, 'student', {})).json().data.earned, { xp: 0, coins: 0, coursePoints: 0 });
  assert.equal((await prisma.studentRewardEvent.count({ where: { studentId: profile.id, event: 'game_complete' } })), 1);
  const soundUrl = `https://example.com/${randomUUID()}.mp3`;
  const sound = await call('POST', '/api/game-city/audio', 'admin', { label: 'Arabic pronunciation', url: soundUrl });
  assert.equal(sound.statusCode, 201);
  assert.equal((await call('POST', `/api/game-city/audio/${sound.json().data.id}/verify`, 'admin')).statusCode, 200);
  const listeningId = await makeGame('LISTENING_SOUND', { type: 'LISTENING_SOUND', items: [{ id: 'sound', prompt: 'استمع ثم اختر', promptAudioUrl: soundUrl, points: 2, options: [{ id: 'cat', label: 'قطة' }, { id: 'book', label: 'كتاب' }], answerId: 'cat' }] });
  const listening = await call('POST', `/api/game-city/games/${listeningId}/attempts`, 'student', {});
  assert.equal(listening.statusCode, 201, listening.body);
  assert.equal(listening.json().data.content.items[0].promptAudioUrl, soundUrl);
  const matchingId = await makeGame('WORD_MATCHING', { type: 'WORD_MATCHING', items: [{ id: 'matching', prompt: 'صل الكلمة بالصورة', points: 3, pairs: [{ id: 'apple', word: 'تفاحة', imageUrl: '/stitch/placement_apple.png' }, { id: 'book', word: 'كتاب', imageUrl: '/stitch/placement_book.png' }] }] });
  const matching = await call('POST', `/api/game-city/games/${matchingId}/attempts`, 'student', {});
  assert.equal(matching.statusCode, 201, matching.body);
  assert.equal(matching.body.includes('pairId'), false);
  assert.equal(matching.json().data.content.items[0].images.every((image: { label?: string }) => image.label === undefined), true);
  const matchId = matching.json().data.attemptId;
  const savedPresentation = (await prisma.educationalGameAttempt.findUniqueOrThrow({ where: { id: matchId } })).presentation as { items: { matching: { pairs: { wordToken: string; imageToken: string }[] } } };
  for (const pair of savedPresentation.items.matching.pairs) {
    const res = await call('POST', `/api/game-city/attempts/${matchId}/answers`, 'student', { itemId: 'matching', response: { wordToken: pair.wordToken, imageToken: pair.imageToken } });
    assert.equal(res.statusCode, 200, res.body);
  }
  assert.equal((await call('POST', `/api/game-city/attempts/${matchId}/complete`, 'student', {})).json().data.score, 6);
});

test('Phase 5 Batch C validates sentence, vowel, and memory gameplay', async () => {
  await freshStudentExperienceActors();
  const course = await createCourse({ title: 'Batch C Game Course', description: 'Educational games', price: 0 });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const world = await call('POST', '/api/game-city/worlds', 'admin', { slug: `batch-c-${randomUUID()}`, title: 'قلعة القراءة', description: 'ألعاب تعليمية', allowedLevels: ['beginner'], courseIds: [courseId] });
  const worldId = world.json().data.id;
  assert.equal((await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'admin')).statusCode, 200);
  await prisma.enrollment.create({ data: { studentId: student.id, courseId } });
  const makeGame = async (type: string, content: unknown) => {
    const game = await call('POST', '/api/game-city/games', 'admin', { worldId, type, title: type, description: 'تدريب', instructions: 'اتبع التعليمات', difficulty: 'beginner' });
    assert.equal(game.statusCode, 201, game.body);
    const id = game.json().data.id;
    const version = await call('POST', `/api/game-city/games/${id}/versions`, 'admin', { content, reward: { xp: 5, coins: 1, coursePoints: 2 } });
    assert.equal(version.statusCode, 201, version.body);
    return id;
  };
  const sentenceId = await makeGame('SENTENCE_BUILDING', { type: 'SENTENCE_BUILDING', items: [{ id: 'sentence', prompt: 'رتّب الكلمات', points: 7, imageUrl: '/stitch/game_cat_3d.png', tokens: [{ id: 'the-cat', text: 'القِطَّةُ' }, { id: 'plays', text: 'تَلْعَبُ' }], correctOrder: ['the-cat', 'plays'] }] });
  await reviewGame(sentenceId);
  assert.equal((await call('POST', `/api/game-city/games/${sentenceId}/versions/1/publish`, 'admin')).statusCode, 200);
  assert.equal((await call('POST', `/api/game-city/games/${sentenceId}/assignments/${courseId}`, 'teacher')).statusCode, 200);
  const startSentence = await call('POST', `/api/game-city/games/${sentenceId}/attempts`, 'student', {});
  assert.equal(startSentence.statusCode, 201, startSentence.body);
  assert.equal(startSentence.body.includes('correctOrder'), false);
  assert.equal(startSentence.body.includes('sourceId'), false);
  const sentenceAttempt = startSentence.json().data.attemptId;
  const presented = startSentence.json().data.content.items[0].tokens as { token: string; text: string }[];
  const tokens = ['القِطَّةُ', 'تَلْعَبُ'].map((text) => presented.find((item) => item.text === text)!.token);
  assert.equal((await call('POST', `/api/game-city/attempts/${sentenceAttempt}/answers`, 'student', { itemId: 'sentence', response: ['the-cat', 'plays'] })).statusCode, 400);
  assert.equal((await call('POST', `/api/game-city/attempts/${sentenceAttempt}/answers`, 'student', { itemId: 'sentence', response: [tokens[0], tokens[0]] })).statusCode, 400);
  assert.equal((await call('POST', `/api/game-city/attempts/${sentenceAttempt}/answers`, 'student', { itemId: 'sentence', response: tokens })).json().data.score, 7);
  assert.equal((await call('POST', `/api/game-city/attempts/${sentenceAttempt}/complete`, 'student', {})).json().data.earned.xp, 5);
  const sentenceRetry = await call('POST', `/api/game-city/games/${sentenceId}/attempts`, 'student', {});
  const retryTokens = sentenceRetry.json().data.content.items[0].tokens as { token: string; text: string }[];
  await call('POST', `/api/game-city/attempts/${sentenceRetry.json().data.attemptId}/answers`, 'student', { itemId: 'sentence', response: ['القِطَّةُ', 'تَلْعَبُ'].map((text) => retryTokens.find((item) => item.text === text)!.token) });
  assert.equal((await call('POST', `/api/game-city/attempts/${sentenceRetry.json().data.attemptId}/complete`, 'student', {})).json().data.earned.xp, 0);
  const soundUrl = `https://example.com/${randomUUID()}.mp3`;
  const audio = await call('POST', '/api/game-city/audio', 'admin', { label: 'مد بالألف', url: soundUrl });
  const vowelId = await makeGame('VOWEL_MADD', { type: 'VOWEL_MADD', items: [{ id: 'vowel', prompt: 'استمع واختر المد', points: 4, promptAudioUrl: soundUrl, correctFeedback: 'مد طويل', replayLabel: 'استمع مرة أخرى', options: [{ id: 'short', label: 'بَ', description: 'فتحة' }, { id: 'long', label: 'بَا', description: 'مد بالألف' }], answerId: 'long' }] });
  assert.equal((await call('POST', `/api/game-city/games/${vowelId}/versions/1/publish`, 'admin')).statusCode, 400);
  await call('POST', `/api/game-city/audio/${audio.json().data.id}/verify`, 'admin');
  await reviewGame(vowelId);
  assert.equal((await call('POST', `/api/game-city/games/${vowelId}/versions/1/publish`, 'admin')).statusCode, 200);
  await call('POST', `/api/game-city/games/${vowelId}/assignments/${courseId}`, 'teacher');
  const vowel = await call('POST', `/api/game-city/games/${vowelId}/attempts`, 'student', {});
  assert.equal(vowel.body.includes('answerId'), false);
  assert.equal(vowel.body.includes('مد طويل'), false);
  const vowelAttempt = vowel.json().data.attemptId;
  const vowelToken = vowel.json().data.content.items[0].options.find((item: { label: string }) => item.label === 'بَا').token;
  const vowelAnswer = await call('POST', `/api/game-city/attempts/${vowelAttempt}/answers`, 'student', { itemId: 'vowel', response: vowelToken });
  assert.equal(vowelAnswer.json().data.score, 4);
  assert.equal(vowelAnswer.json().data.feedbackMessage, 'مد طويل');
  assert.equal((await call('POST', `/api/game-city/attempts/${vowelAttempt}/complete`, 'student', {})).statusCode, 200);
  const memoryId = await makeGame('MEMORY_MATCHING', { type: 'MEMORY_MATCHING', items: [{ id: 'memory', prompt: 'طابق الصور', points: 3, pairs: [{ id: 'sun', front: 'شَمْس', back: 'الشمس', imageUrl: '/stitch/lesson_sun_3d.png' }, { id: 'cat', front: 'قِطَّة', back: 'القطة', imageUrl: '/stitch/game_cat_3d.png' }] }] });
  await reviewGame(memoryId);
  await call('POST', `/api/game-city/games/${memoryId}/versions/1/publish`, 'admin');
  await call('POST', `/api/game-city/games/${memoryId}/assignments/${courseId}`, 'teacher');
  const memory = await call('POST', `/api/game-city/games/${memoryId}/attempts`, 'student', {});
  assert.equal(memory.statusCode, 201, memory.body);
  assert.equal(memory.body.includes('pairId'), false);
  assert.equal(memory.body.includes('شَمْس'), false);
  assert.equal(memory.body.includes('lesson_sun_3d'), false);
  const memoryAttempt = memory.json().data.attemptId;
  const recover = () => call('POST', `/api/game-city/games/${memoryId}/attempts`, 'student', {recover:true});
  for (const r of await Promise.all([recover(), recover()])) assert.equal(r.json().data.attemptId,memoryAttempt);
  assert.equal((await call('GET', `/api/game-city/attempts/${memoryAttempt}`, 'outsider')).statusCode, 404);
  const presentation = (await prisma.educationalGameAttempt.findUniqueOrThrow({ where: { id: memoryAttempt } })).presentation as { items: { memory: { pairs: { wordToken: string; imageToken: string }[] } } };
  const pairs = presentation.items.memory.pairs;
  assert.equal((await call('POST', `/api/game-city/attempts/${memoryAttempt}/flip`, 'outsider', { itemId: 'memory', token: pairs[0].wordToken })).statusCode, 404);
  assert.equal((await call('POST', `/api/game-city/attempts/${memoryAttempt}/answers`, 'student', { itemId: 'memory', response: { wordToken: pairs[0].wordToken, imageToken: pairs[1].imageToken } })).statusCode, 400);
  assert.equal((await call('POST', `/api/game-city/attempts/${memoryAttempt}/flip`, 'student', { itemId: 'memory', token: pairs[0].wordToken })).statusCode, 200);
  assert.equal((await call('POST', `/api/game-city/attempts/${memoryAttempt}/flip`, 'student', { itemId: 'memory', token: pairs[1].imageToken })).statusCode, 200);
  const wrong = await call('POST', `/api/game-city/attempts/${memoryAttempt}/answers`, 'student', { itemId: 'memory', response: { wordToken: pairs[0].wordToken, imageToken: pairs[1].imageToken } });
  assert.equal(wrong.json().data.correct, false);
  assert.equal(wrong.json().data.answered, 0);
  assert.equal((await call('POST', `/api/game-city/attempts/${memoryAttempt}/complete`, 'student', {})).statusCode, 409);
  for (const pair of pairs) {
    await call('POST', `/api/game-city/attempts/${memoryAttempt}/flip`, 'student', { itemId: 'memory', token: pair.wordToken });
    await call('POST', `/api/game-city/attempts/${memoryAttempt}/flip`, 'student', { itemId: 'memory', token: pair.imageToken });
    const result = await call('POST', `/api/game-city/attempts/${memoryAttempt}/answers`, 'student', { itemId: 'memory', response: { wordToken: pair.wordToken, imageToken: pair.imageToken } });
    assert.equal(result.json().data.correct, true);
  }
  assert.equal((await call('POST', `/api/game-city/attempts/${memoryAttempt}/complete`, 'student', {})).json().data.score, 6);
  const resultUrl = `/api/game-city/attempts/${memoryAttempt}/result`;
  for (const read of [1,2]) {
    const report=(await call('GET',resultUrl,'student')).json().data;
    assert.deepEqual([report.score,report.correct,report.incorrect,report.total,report.completedPairs,report.requiredPairs,report.accuracy],[6,2,1,3,2,2,67],String(read));
  }
  assert.equal((await call('GET',resultUrl,'outsider')).statusCode,404);
  assert.equal((await prisma.studentRewardEvent.count({ where: { studentId: student.id, event: 'game_complete' } })), 3);
});

test('Phase 5 Batch D persists pause and verified results, claims challenges once, and protects rankings', async () => {
  await freshStudentExperienceActors();
  const course = await createCourse({ title: 'Batch D Game Course', description: 'Game course', price: 0 });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const outsider = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  await prisma.studentProfile.update({ where: { id: student.id }, data: { parentId: parent.id } });
  const worldResponse = await call('POST', '/api/game-city/worlds', 'admin', { slug: `batch-d-${randomUUID()}`, title: 'عالم الحروف', description: 'الألعاب', allowedLevels: ['beginner'], courseIds: [courseId] });
  const worldId = worldResponse.json().data.id;
  await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'admin');
  const gameResponse = await call('POST', '/api/game-city/games', 'admin', { worldId, type: 'LETTER_RECOGNITION', title: 'لعبة الحروف', description: 'اختر الحرف', instructions: 'اختر الإجابة' });
  const gameId = gameResponse.json().data.id;
  await call('POST', `/api/game-city/games/${gameId}/versions`, 'admin', { content: { type: 'LETTER_RECOGNITION', items: [{ id: 'letter', prompt: 'ب', points: 4, options: [{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }], answerId: 'b' }] }, reward: { xp: 9, coins: 2, coursePoints: 3 } });
  await reviewGame(gameId);
  await call('POST', `/api/game-city/games/${gameId}/versions/1/publish`, 'admin');
  await call('POST', `/api/game-city/games/${gameId}/assignments/${courseId}`, 'teacher');
  assert.equal((await call('POST', `/api/game-city/games/${gameId}/attempts`, 'student', {})).statusCode, 403);
  await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
  const started = await call('POST', `/api/game-city/games/${gameId}/attempts`, 'student', {});
  assert.equal(started.statusCode, 201, started.body);
  const attemptId = started.json().data.attemptId;
  const token = started.json().data.content.items[0].options.find((option: { label: string }) => option.label === 'ب').token;
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/pause`, 'student', {})).statusCode, 200);
  assert.ok((await call('GET', `/api/game-city/attempts/${attemptId}`, 'student')).json().data.pausedAt);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/answers`, 'student', { itemId: 'letter', response: token })).statusCode, 409);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/resume`, 'outsider', {})).statusCode, 404);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/resume`, 'student', {})).statusCode, 200);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/answers`, 'student', { itemId: 'letter', response: token })).statusCode, 200);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/complete`, 'student', {})).json().data.earned.xp, 9);
  const result = await call('GET', `/api/game-city/attempts/${attemptId}/result`, 'student');
  assert.equal(result.statusCode, 200, result.body);
  assert.deepEqual(result.json().data.earned, { xp: 9, coins: 2, coursePoints: 3 });
  assert.equal((await call('GET', `/api/game-city/attempts/${attemptId}/result`, 'outsider')).statusCode, 404);
  assert.equal((await call('POST', `/api/game-city/attempts/${attemptId}/complete`, 'student', {})).json().data.earned.xp, 0);
  assert.equal((await call('GET', `/api/game-city/attempts/${attemptId}/result`, 'student')).json().data.earned.xp, 9);
  const replay = await call('POST', `/api/game-city/games/${gameId}/attempts`, 'student', {});
  const replayToken = replay.json().data.content.items[0].options.find((option: { label: string }) => option.label === 'ب').token;
  await call('POST', `/api/game-city/attempts/${replay.json().data.attemptId}/answers`, 'student', { itemId: 'letter', response: replayToken });
  assert.equal((await call('POST', `/api/game-city/attempts/${replay.json().data.attemptId}/complete`, 'student', {})).json().data.earned.xp, 0);
  assert.equal(await prisma.studentRewardEvent.count({ where: { studentId: student.id, event: 'game_complete', sourceKey: `game_complete:${student.id}:${gameId}` } }), 1);
  assert.equal((await call('PUT', '/api/game-city/settings', 'student', { timeZone: 'Asia/Riyadh' })).statusCode, 403);
  assert.equal((await call('PUT', '/api/game-city/settings', 'admin', { timeZone: 'Invalid/Zone' })).statusCode, 400);
  assert.equal((await call('PUT', '/api/game-city/settings', 'admin', { timeZone: 'Asia/Riyadh' })).statusCode, 200);
  const event = `challenge_${randomUUID().replaceAll('-', '')}`;
  await call('PUT', `/api/student-experience/reward-rules/${event}`, 'admin', { xp: 5, coins: 4, coursePoints: 0, enabled: true });
  const now = Date.now();
  const challengeResponse = await call('POST', '/api/game-city/challenges', 'admin', { title: 'أكمل لعبة', description: 'لعبة واحدة', cadence: 'DAILY', metric: 'GAMES_COMPLETED', target: 1, rewardRuleEvent: event, worldId, activeFrom: new Date(now - 3600000).toISOString(), activeUntil: new Date(now + 86400000).toISOString() });
  assert.equal(challengeResponse.statusCode, 201, challengeResponse.body);
  const challengeId = challengeResponse.json().data.id;
  const hasChallenge = (row: { id: string }) => row.id === challengeId;
  const activePath = '/api/game-city/challenges/active';
  assert.equal((await call('GET', activePath, 'student')).json().data.challenges.some(hasChallenge), false);
  await call('POST', `/api/game-city/challenges/${challengeId}/publish`, 'admin');
  assert.equal((await call('GET', activePath, 'parent')).statusCode, 403);
  assert.equal((await call('GET', activePath, 'outsider')).json().data.challenges.some(hasChallenge), false);
  const active = await call('GET', '/api/game-city/challenges/active', 'student');
  assert.equal(active.statusCode, 200, active.body);
  const card = active.json().data.challenges.find(hasChallenge);
  assert.equal(card.progress, 1);
  assert.equal(card.target, 1);
  assert.equal(card.title, 'أكمل لعبة');
  assert.deepEqual(card.eligibleCourseIds, [courseId]);
  assert.equal(card.claimable, true);
  assert.equal((await call('POST', `/api/game-city/challenges/${challengeId}/claim`, 'outsider', {})).statusCode, 403);
  assert.deepEqual((await call('POST', `/api/game-city/challenges/${challengeId}/claim`, 'student', {})).json().data.awarded, { xp: 5, coins: 4, coursePoints: 0 });
  assert.deepEqual((await call('POST', `/api/game-city/challenges/${challengeId}/claim`, 'student', {})).json().data.awarded, { xp: 0, coins: 0, coursePoints: 0 });
  assert.equal(await prisma.studentRewardEvent.count({ where: { studentId: student.id, event } }), 1);
  const privateBoard = await call('GET', '/api/game-city/leaderboards?scope=ACADEMY', 'student');
  assert.equal(privateBoard.statusCode, 200, privateBoard.body);
  assert.equal(privateBoard.json().data.self.shared, false);
  assert.equal(privateBoard.json().data.entries.some((entry: { isSelf: boolean }) => entry.isSelf), false);
  assert.equal((await call('PUT', `/api/game-city/leaderboard-consent/${student.id}`, 'parent', { consent: true })).statusCode, 200);
  const sharedBoard = await call('GET', '/api/game-city/leaderboards?scope=ACADEMY', 'student');
  assert.equal(sharedBoard.json().data.self.shared, true);
  assert.ok(sharedBoard.json().data.entries.some((entry: { isSelf: boolean; firstName: string }) => entry.isSelf && entry.firstName === 'student'));
  const courseBoard = await call('GET', `/api/game-city/leaderboards?scope=COURSE&courseId=${courseId}`, 'student');
  assert.equal(courseBoard.statusCode, 200, courseBoard.body);
  assert.equal(courseBoard.json().data.courseId, courseId);
  assert.equal(courseBoard.json().data.self.shared, true);
  assert.equal((await call('GET', '/api/game-city/leaderboards?scope=COURSE&courseId=preview-arabic', 'student')).statusCode, 400);
  assert.equal((await call('GET', `/api/game-city/leaderboards?scope=COURSE&courseId=${courseId}`, 'outsider')).statusCode, 403);
  assert.equal((await call('PUT', `/api/game-city/leaderboard-consent/${student.id}`, 'parent', { consent: false })).statusCode, 200);
  assert.equal((await call('GET', '/api/game-city/leaderboards?scope=ACADEMY', 'student')).json().data.entries.some((entry: { isSelf: boolean }) => entry.isSelf), false);
  assert.equal(outsider.id !== student.id, true);
});

test('Phase 6 Batch A serializes coin purchases, protects ownership, and audits refunds', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  const starting = await prisma.studentRewardEvent.aggregate({ where: { studentId: student.id }, _sum: { coins: true } });
  await prisma.studentRewardEvent.create({ data: { studentId: student.id, event: 'test_approved_activity', sourceKey: `test_coins:${randomUUID()}`, coins: 100 } });
  const itemIds: string[] = [];
  for (const name of ['Test pet A', 'Test pet B']) {
    const created = await call('POST', '/api/reward-store/admin/items', 'admin', { kind: 'PET', name, description: 'Educational companion', imageUrl: '/stitch/pet_dragon_3d.png', priceCoins: 80, published: false });
    assert.equal(created.statusCode, 201, created.body);
  await prisma.petDefinition.create({data:{name:"Linked pet",description:"fixture",imageUrl:"/stitch/pet_dragon_3d.png",published:true,starterEligible:false,storeItemId:created.json().data.id}});
  await publishLinked(created.json().data);
    itemIds.push(created.json().data.id);
  }
  assert.equal((await call('GET', '/api/reward-store/items', 'parent')).statusCode, 403);
  assert.equal((await call('POST', '/api/reward-store/admin/items', 'outsider', { kind: 'PET', name: 'Denied', description: 'Denied', priceCoins: 1, published: true })).statusCode, 403);
  const keys = [randomUUID(), randomUUID()];
  const replies = await Promise.all(itemIds.map((itemId, index) => call('POST', '/api/reward-store/purchases', 'outsider', { itemId, idempotencyKey: keys[index] })));
  assert.deepEqual(replies.map((response) => response.statusCode).sort(), [201, 409]);
  const winner = replies.find((response) => response.statusCode === 201)!;
  const purchase = winner.json().data;
  const winnerIndex = itemIds.indexOf(purchase.itemId);
  const retry = await call('POST', '/api/reward-store/purchases', 'outsider', { itemId: purchase.itemId, idempotencyKey: keys[winnerIndex] });
  assert.equal(retry.statusCode, 201, retry.body);
  assert.equal(retry.json().data.id, purchase.id);
  assert.equal((await call('POST', '/api/reward-store/purchases', 'outsider', { itemId: purchase.itemId, idempotencyKey: randomUUID() })).statusCode, 409);
  assert.equal((await call('GET', `/api/reward-store/purchases/${purchase.id}`, 'student')).statusCode, 404);
  const balance = await prisma.studentRewardEvent.aggregate({ where: { studentId: student.id }, _sum: { coins: true } });
  assert.equal(balance._sum.coins, (starting._sum.coins ?? 0) + 20);
  assert.equal(await prisma.studentStoreOwnership.count({ where: { studentId: student.id } }), 1);
  assert.equal((await call('POST', `/api/reward-store/admin/purchases/${purchase.id}/refund`, 'outsider')).statusCode, 403);
  assert.equal((await call('POST', `/api/reward-store/admin/purchases/${purchase.id}/refund`, 'admin',{reason:'Local verification'})).statusCode, 200);
  assert.equal((await call('POST', `/api/reward-store/admin/purchases/${purchase.id}/refund`, 'admin',{reason:'Local verification'})).statusCode, 409);
  assert.equal(await prisma.studentStoreOwnership.count({ where: { studentId: student.id } }), 0);
  const restored = await prisma.studentRewardEvent.aggregate({ where: { studentId: student.id }, _sum: { coins: true } });
  assert.equal(restored._sum.coins, (starting._sum.coins ?? 0) + 100);
  const history = await call('GET', '/api/reward-store/history', 'outsider');
  assert.equal(history.statusCode, 200);
  assert.ok(history.json().data.some((event: any) => event.sourceKey === `store_purchase:${purchase.id}` && event.coins === -80));
  assert.ok(history.json().data.some((event: any) => event.sourceKey === `store_refund:${purchase.id}` && event.coins === 80));
});

test('Phase 6 Batch A enforces configured levels and revokes refunded cosmetics', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const locked = await call('POST', '/api/reward-store/admin/items', 'admin', { kind: 'PET', name: 'Advanced pet', description: 'Configured level', imageUrl: '/stitch/pet_dragon_3d.png', priceCoins: 1, published: false, allowedLevels: ['advanced'] });
  assert.equal(locked.statusCode, 201);
  await prisma.petDefinition.create({data:{name:"Linked pet",description:"fixture",imageUrl:"/stitch/pet_dragon_3d.png",published:true,starterEligible:false,storeItemId:locked.json().data.id}});
  await publishLinked(locked.json().data);
  assert.equal((await call('POST', '/api/reward-store/purchases', 'student', { itemId: locked.json().data.id, idempotencyKey: randomUUID() })).statusCode, 403);
  const cosmetic = await call('POST', '/api/student-experience/cosmetics', 'admin', { kind: 'AVATAR', name: 'Test scientist', imageUrl: '/stitch/avatar_scientist_3d.png' });
  assert.equal(cosmetic.statusCode, 201, cosmetic.body);
  const cosmeticId = cosmetic.json().data.id;
  assert.equal((await call('PATCH', `/api/student-experience/cosmetics/${cosmeticId}/approval`, 'admin', { approved: true })).statusCode, 200);
  const item = await call('POST', '/api/reward-store/admin/items', 'admin', { kind: 'AVATAR', name: 'Scientist', description: 'Approved cosmetic', imageUrl: '/stitch/avatar_scientist_3d.png', priceCoins: 20, published: true, cosmeticItemId: cosmeticId });
  assert.equal(item.statusCode, 201, item.body);
  await prisma.studentRewardEvent.create({ data: { studentId: student.id, event: 'test_approved_activity', sourceKey: `test_coins:${randomUUID()}`, coins: 20 } });
  const purchase = await call('POST', '/api/reward-store/purchases', 'student', { itemId: item.json().data.id, idempotencyKey: randomUUID() });
  assert.equal(purchase.statusCode, 201, purchase.body);
  assert.equal((await call('PATCH', '/api/student-experience/profile/cosmetics/AVATAR', 'student', { itemId: cosmeticId })).statusCode, 200);
  await prisma.user.update({where:{id:actors.student.id},data:{avatarUrl:'/stitch/avatar_scientist_3d.png'}});
  assert.equal((await call('POST', `/api/reward-store/admin/purchases/${purchase.json().data.id}/refund`, 'admin',{reason:'Local verification'})).statusCode, 200);
  assert.equal((await prisma.user.findUniqueOrThrow({where:{id:actors.student.id}})).avatarUrl,null);
  assert.equal(await prisma.studentCosmeticOwnership.count({ where: { studentId: student.id, itemId: cosmeticId } }), 0);
  assert.equal(await prisma.studentCosmeticSelection.count({ where: { studentId: student.id, itemId: cosmeticId } }), 0);
  assert.equal((await call('POST', `/api/student-experience/cosmetics/${cosmeticId}/grants`, 'admin', { reason:'Local verification', studentId: student.id })).statusCode, 200);
  const listed = await call('GET', '/api/reward-store/items', 'student');
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.json().data.items.find((entry: any) => entry.id === item.json().data.id)?.owned, true);
  assert.equal((await call('POST', '/api/reward-store/purchases', 'student', { itemId: item.json().data.id, idempotencyKey: randomUUID() })).statusCode, 409);
});

test('Phase 6 Batch B protects customization, starter claims, owned pets, and interactions', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const outsider = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  const cosmetic = await call('POST', '/api/student-experience/cosmetics', 'admin', { kind: 'BACKGROUND', name: 'Mint garden', colorHex: '#E3F6F1' });
  assert.equal(cosmetic.statusCode, 201, cosmetic.body);
  const cosmeticId = cosmetic.json().data.id;
  assert.equal((await call('PATCH', '/api/student-experience/profile/cosmetics', 'student', { selections: { BACKGROUND: cosmeticId } })).statusCode, 403);
  assert.equal((await call('PATCH', `/api/student-experience/cosmetics/${cosmeticId}/approval`, 'admin', { approved: true })).statusCode, 200);
  assert.equal((await call('POST', `/api/student-experience/cosmetics/${cosmeticId}/grants`, 'admin', { reason:'Local verification', studentId: student.id })).statusCode, 200);
  assert.equal((await call('PATCH', '/api/student-experience/profile/cosmetics', 'student', { selections: { BACKGROUND: cosmeticId } })).statusCode, 200);
  assert.equal((await call('PATCH', '/api/student-experience/profile/cosmetics', 'outsider', { selections: { BACKGROUND: cosmeticId } })).statusCode, 403);
  const def = (name: string, starterEligible: boolean, storeItemId?: string) => ({ name, description: 'Learning companion', imageUrl: '/stitch/pet_rabbit_3d.png', habitatUrl: '/stitch/pet_habitat_garden.png', starterEligible, published: true, ...(storeItemId ? { storeItemId } : {}) });
  const rabbit = await call('POST', '/api/pets/admin/definitions', 'admin', def('Rabbit', true));
  const fox = await call('POST', '/api/pets/admin/definitions', 'admin', def('Fox', true));
  assert.equal(rabbit.statusCode, 201, rabbit.body); assert.equal(fox.statusCode, 201, fox.body);
  const rabbitId = rabbit.json().data.id, foxId = fox.json().data.id;
  assert.equal((await call('POST', '/api/pets/starter', 'parent', { definitionId: rabbitId })).statusCode, 403);
  const claims = await Promise.all([rabbitId, foxId].map((definitionId) => call('POST', '/api/pets/starter', 'student', { definitionId })));
  assert.deepEqual(claims.map((x) => x.statusCode).sort(), [201, 409]);
  assert.equal(await prisma.studentPetStarterClaim.count({ where: { studentId: student.id } }), 1);
  const owned = await prisma.studentPet.findFirstOrThrow({ where: { studentId: student.id, source: 'STARTER' } });
  assert.equal((await call('POST', '/api/pets/select', 'outsider', { definitionId: owned.definitionId })).statusCode, 403);
  assert.equal((await call('PATCH', `/api/pets/${owned.id}/name`, 'outsider', { name: 'Stolen' })).statusCode, 404);
  assert.equal((await call('PATCH', `/api/pets/${owned.id}/name`, 'student', { name: 'Buddy' })).statusCode, 200);
  assert.equal((await call('POST', `/api/pets/${owned.id}/interactions`, 'student', { kind: 'PLAY' })).statusCode, 201);
  assert.equal((await call('POST', `/api/pets/${owned.id}/interactions`, 'outsider', { kind: 'PLAY' })).statusCode, 403);
  assert.equal((await call('GET', '/api/pets/current', 'student')).json().data.name, 'Buddy');
  assert.equal((await call('GET', '/api/pets/current', 'outsider')).json().data, null);
  assert.equal(await prisma.studentPetInteraction.count({ where: { studentId: student.id, petId: owned.id } }), 1);
  assert.notEqual(student.id, outsider.id);
});

test('Phase 6 Batch B purchases and refunds linked pets atomically', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  await prisma.studentRewardEvent.create({ data: { studentId: student.id, event: 'test_approved_activity', sourceKey: `test_pet_coins:${randomUUID()}`, coins: 60 } });
  const item = await call('POST', '/api/reward-store/admin/items', 'admin', { kind: 'PET', name: 'Pet bird', description: 'Approved bird', imageUrl: '/stitch/pet_bird_3d.png', priceCoins: 20, published: false });
  assert.equal(item.statusCode, 201, item.body);
  const definition = await call('POST', '/api/pets/admin/definitions', 'admin', { name: 'Bird', description: 'Learning bird', imageUrl: '/stitch/pet_bird_3d.png', starterEligible: false, published: true, storeItemId: item.json().data.id });
  assert.equal(definition.statusCode, 201, definition.body);
  await publishLinked(item.json().data);
  const key = randomUUID();
  const first = await call('POST', '/api/reward-store/purchases', 'outsider', { itemId: item.json().data.id, idempotencyKey: key });
  assert.equal(first.statusCode, 201, first.body);
  assert.equal((await call('POST', '/api/reward-store/purchases', 'outsider', { itemId: item.json().data.id, idempotencyKey: key })).json().data.id, first.json().data.id);
  assert.equal((await call('POST', '/api/reward-store/purchases', 'outsider', { itemId: item.json().data.id, idempotencyKey: randomUUID() })).statusCode, 409);
  assert.equal((await call('POST', '/api/pets/select', 'outsider', { definitionId: definition.json().data.id })).statusCode, 200);
  const pet = await prisma.studentPet.findFirstOrThrow({ where: { studentId: student.id, definitionId: definition.json().data.id } });
  assert.equal(pet.selected, true);
  assert.equal((await call('POST', `/api/reward-store/admin/purchases/${first.json().data.id}/refund`, 'admin',{reason:'Local verification'})).statusCode, 200);
  assert.equal((await call('GET', '/api/pets/current', 'outsider')).json().data, null);
  assert.equal((await call('POST', '/api/pets/select', 'outsider', { definitionId: definition.json().data.id })).statusCode, 403);
  assert.equal((await prisma.studentPet.findUniqueOrThrow({ where: { id: pet.id } })).revokedAt !== null, true);
});

test('Phase 6 Batch C evolves an owned pet once from configured verified progress', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const definition = await call('POST', '/api/pets/admin/definitions', 'admin', { name: 'Fox', description: 'Learning fox', imageUrl: '/stitch/pet_fox_companion.png', starterEligible: true, published: true });
  assert.equal(definition.statusCode, 201, definition.body);
  const defId = definition.json().data.id;
  const pet = await call('POST', '/api/pets/admin/grants', 'admin', { reason:'Local verification',studentId: student.id, definitionId: defId });
  assert.equal(pet.statusCode, 201, pet.body);
  const stage = { title: 'Wise fox', description: 'Learning stage', imageUrl: '/stitch/pet_fox_companion.png', minimumXp: student.totalPoints + 10, requiredBadgeIds: [], rewardCoins: 7, published: true };
  assert.equal((await call('PUT', `/api/reward-collection/admin/pets/${defId}/stages/2`, 'parent', stage)).statusCode, 403);
  assert.equal((await call('PUT', `/api/reward-collection/admin/pets/${defId}/stages/2`, 'admin', stage)).statusCode, 200);
  const petId = pet.json().data.id;
  assert.equal((await call('POST', `/api/reward-collection/pets/${petId}/evolve`, 'outsider', { targetStage: 2 })).statusCode, 404);
  assert.equal((await call('POST', `/api/reward-collection/pets/${petId}/evolve`, 'student', { targetStage: 2 })).statusCode, 403);
  await prisma.studentProfile.update({ where: { id: student.id }, data: { totalPoints: student.totalPoints + 10 } });
  const results = await Promise.all([0, 1].map(() => call('POST', `/api/reward-collection/pets/${petId}/evolve`, 'student', { targetStage: 2 })));
  assert.deepEqual(results.map((response) => response.statusCode), [201, 201]);
  assert.equal(results[0].json().data.id, results[1].json().data.id);
  assert.equal(await prisma.studentPetEvolution.count({ where: { petId } }), 1);
  assert.equal(await prisma.studentRewardEvent.count({ where: { sourceKey: `pet_evolution:${petId}:2` } }), 1);
  assert.equal((await prisma.studentPet.findUniqueOrThrow({ where: { id: petId } })).stage, 2);
  const celebrationId = results[0].json().data.id;
  assert.equal((await call('GET', `/api/reward-collection/pets/evolutions/${celebrationId}`, 'outsider')).statusCode, 404);
  assert.equal((await call('GET', `/api/reward-collection/pets/evolutions/${celebrationId}`, 'student')).json().data.rewardCoins, 7);
  assert.equal((await call('PUT', `/api/reward-collection/admin/pets/${defId}/stages/2`, 'admin', { ...stage, minimumXp: 5 })).statusCode, 409);
});

test('Phase 6 Batch C scopes cards, claims achievements, and revokes refunded purchases', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  const base = { name: 'Camel', category: 'Animals', rarity: 'Rare', description: 'Educational camel card', imageUrl: '/stitch/game_camel_3d.png', audioUrl: null, audioVerified: false, requiredBadgeIds: [], published: true };
  const claimCard = await call('POST', '/api/reward-collection/admin/cards', 'admin', { ...base, minimumXp: 20 });
  assert.equal(claimCard.statusCode, 201, claimCard.body);
  const cardId = claimCard.json().data.id;
  assert.equal((await call('POST', `/api/reward-collection/cards/${cardId}/claim`, 'parent')).statusCode, 403);
  assert.equal((await call('POST', `/api/reward-collection/cards/${cardId}/claim`, 'outsider')).statusCode, 403);
  const hidden = await call('GET', `/api/reward-collection/cards/${cardId}`, 'outsider');
  assert.equal(hidden.json().data.imageUrl, null);
  await prisma.studentProfile.update({ where: { id: student.id }, data: { totalPoints: 20 } });
  const claims = await Promise.all([0, 1].map(() => call('POST', `/api/reward-collection/cards/${cardId}/claim`, 'outsider')));
  assert.deepEqual(claims.map((response) => response.statusCode), [201, 201]);
  assert.equal(claims[0].json().data.id, claims[1].json().data.id);
  assert.equal(await prisma.studentCollectibleCard.count({ where: { studentId: student.id, cardId, revokedAt: null } }), 1);
  assert.equal((await call('GET', `/api/reward-collection/cards/${cardId}`, 'outsider')).json().data.imageUrl, base.imageUrl);
  assert.equal((await call('GET', `/api/reward-collection/cards/${cardId}`, 'student')).json().data.imageUrl, null);
  const item = await call('POST', '/api/reward-store/admin/items', 'admin', { kind: 'CARD', name: 'Sun', description: 'Sun card', imageUrl: '/stitch/lesson_sun_3d.png', priceCoins: 10, published: false });
  assert.equal(item.statusCode, 201, item.body);
  const buyCard = await call('POST', '/api/reward-collection/admin/cards', 'admin', { ...base, name: 'Sun', imageUrl: '/stitch/lesson_sun_3d.png', storeItemId: item.json().data.id });
  assert.equal(buyCard.statusCode, 201, buyCard.body);
  await publishLinked(item.json().data);
  await prisma.studentRewardEvent.create({ data: { studentId: student.id, event: 'test_approved_activity', sourceKey: `test_card_coins:${randomUUID()}`, coins: 20 } });
  const purchase = await call('POST', '/api/reward-store/purchases', 'outsider', { itemId: item.json().data.id, idempotencyKey: randomUUID() });
  assert.equal(purchase.statusCode, 201, purchase.body);
  assert.equal((await call('POST', '/api/reward-store/purchases', 'outsider', { itemId: item.json().data.id, idempotencyKey: randomUUID() })).statusCode, 409);
  assert.equal((await call('POST', `/api/reward-collection/cards/${buyCard.json().data.id}/claim`, 'outsider')).statusCode, 201);
  assert.equal((await call('POST', `/api/reward-store/admin/purchases/${purchase.json().data.id}/refund`, 'admin',{reason:'Local verification'})).statusCode, 200);
  assert.equal((await call('GET', `/api/reward-collection/cards/${buyCard.json().data.id}`, 'outsider')).json().data.owned, false);
  assert.equal((await call('POST', '/api/reward-collection/admin/cards/grants', 'admin', { reason:'Local verification', studentId: student.id, cardId: buyCard.json().data.id })).statusCode, 201);
  assert.equal((await call('POST', '/api/reward-collection/admin/cards/grants', 'admin', { reason:'Local verification', studentId: student.id, cardId: buyCard.json().data.id })).statusCode, 409);
});

test('Phase 6 Batch C counts distinct completed games, lessons, and earned badges', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: actors.teacher.id } });
  const course = await prisma.course.create({ data: { title: 'Pet progress course', description: 'Local test', teacherId: teacher.id, level: 'beginner', ageGroup: '8-10', price: 0 } });
  const content = await prisma.courseContent.create({ data: { courseId: course.id, title: 'Lesson', description: 'Local test', order: 1, type: 'VIDEO', contentUrl: '/lesson', duration: 10 } });
  await prisma.learningState.create({ data: { studentId: student.id, contentId: content.id, completedAt: new Date() } });
  const badge = await prisma.badge.create({ data: { name: `Pet scholar ${randomUUID()}`, description: 'Local test', iconUrl: '/stitch/badge_trophy_gold.png' } });
  await prisma.achievement.create({ data: { studentId: student.id, badgeId: badge.id } });
  const world = await prisma.educationalGameWorld.create({ data: { slug: `pet-progress-${randomUUID()}`, title: 'Pet progress', description: 'Local test' } });
  async function completeGame(title: string, repeats: number) {
    const game = await prisma.educationalGame.create({ data: { worldId: world.id, type: 'LETTER_RECOGNITION', title, description: 'Local test', instructions: 'Test', createdById: actors.admin.id } });
    const version = await prisma.educationalGameVersion.create({ data: { gameId: game.id, version: 1, content: {} } });
    for (let i = 0; i < repeats; i++) await prisma.educationalGameAttempt.create({ data: { studentId: student.id, courseId: course.id, versionId: version.id, presentation: {}, status: 'COMPLETE', completedAt: new Date() } });
  }
  await completeGame('Game one', 2);
  const definition = await prisma.petDefinition.create({ data: { name: 'Learning fox', description: 'Local test', imageUrl: '/stitch/pet_fox_companion.png', published: true } });
  const pet = await prisma.studentPet.create({ data: { studentId: student.id, definitionId: definition.id, source: 'GRANT', name: 'Fox' } });
  const rule = { title: 'Scholar fox', description: 'Local test', imageUrl: '/stitch/pet_fox_companion.png', minimumLessons: 1, minimumGames: 2, requiredBadgeIds: [badge.id], rewardCoins: 0, published: true };
  assert.equal((await call('PUT', `/api/reward-collection/admin/pets/${definition.id}/stages/2`, 'admin', rule)).statusCode, 200);
  assert.equal((await call('POST', `/api/reward-collection/pets/${pet.id}/evolve`, 'outsider', { targetStage: 2 })).statusCode, 403);
  await completeGame('Game two', 1);
  const completed = await call('POST', `/api/reward-collection/pets/${pet.id}/evolve`, 'outsider', { targetStage: 2 });
  assert.equal(completed.statusCode, 201, completed.body);
  assert.equal(completed.json().data.progressSnapshot.completedGames, 2);
  assert.equal(completed.json().data.progressSnapshot.completedLessons >= 1, true);
  assert.ok(completed.json().data.progressSnapshot.badgeIds.includes(badge.id));
});

test('Phase 6 Batch D scopes unified inventory and calculates configured ranks', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const petDefinition = await call('POST', '/api/pets/admin/definitions', 'admin', { name: 'Inventory pet', description: 'Owned companion', imageUrl: '/stitch/pet_rabbit_3d.png', starterEligible: false, published: true });
  assert.equal(petDefinition.statusCode, 201, petDefinition.body);
  assert.equal((await call('POST', '/api/pets/admin/grants', 'admin', { reason:'Local verification',studentId: student.id, definitionId: petDefinition.json().data.id })).statusCode, 201);
  const cardDefinition = await call('POST', '/api/reward-collection/admin/cards', 'admin', { name: 'Inventory card', category: 'Letters', rarity: 'Common', description: 'Owned card', imageUrl: '/stitch/lesson_sun_3d.png', audioUrl: null, audioVerified: false, minimumXp: null, minimumLessons: null, minimumGames: null, requiredBadgeIds: [], published: true });
  assert.equal(cardDefinition.statusCode, 201, cardDefinition.body);
  assert.equal((await call('POST', '/api/reward-collection/admin/cards/grants', 'admin', { reason:'Local verification', studentId: student.id, cardId: cardDefinition.json().data.id })).statusCode, 201);
  const before = await call('GET', '/api/reward-inventory/inventory', 'student');
  assert.equal(before.statusCode, 200, before.body);
  assert.equal((await call('GET', '/api/reward-inventory/inventory', 'parent')).statusCode, 403);
  assert.equal(before.json().data.count, before.json().data.items.length);
  const kinds = new Set(before.json().data.items.map((item: { kind: string }) => item.kind));
  assert.ok(kinds.has('PET'));
  assert.ok(kinds.has('CARD'));
  const celebration = await call('POST', '/api/reward-store/admin/items', 'admin', { kind: 'CELEBRATION', name: 'Golden stars', description: 'Owned celebration', imageUrl: null, priceCoins: 5, published: true });
  assert.equal(celebration.statusCode, 201, celebration.body);
  await prisma.studentRewardEvent.create({ data: { studentId: student.id, event: 'test_approved_activity', sourceKey: `test_inventory_coins:${randomUUID()}`, coins: 5 } });
  const purchase = await call('POST', '/api/reward-store/purchases', 'student', { itemId: celebration.json().data.id, idempotencyKey: randomUUID() });
  assert.equal(purchase.statusCode, 201, purchase.body);
  assert.equal((await call('PATCH', '/api/reward-inventory/inventory/celebration', 'outsider', { itemId: celebration.json().data.id })).statusCode, 403);
  assert.equal((await call('PATCH', '/api/reward-inventory/inventory/celebration', 'student', { itemId: celebration.json().data.id })).statusCode, 200);
  assert.equal((await call('GET', '/api/reward-inventory/inventory', 'student')).json().data.items.find((item: { id: string }) => item.id === celebration.json().data.id).selected, true);
  assert.equal((await call('POST', `/api/reward-store/admin/purchases/${purchase.json().data.id}/refund`, 'admin',{reason:'Local verification'})).statusCode, 200);
  assert.equal((await call('GET', '/api/reward-inventory/inventory', 'student')).json().data.items.some((item: { id: string }) => item.id === celebration.json().data.id), false);
  const base = await call('POST', '/api/reward-inventory/admin/ranks', 'admin', { name: 'Learner', description: 'Configured start', minimumXp: 0, published: true });
  assert.equal(base.statusCode, 201, base.body);
  const next = await call('POST', '/api/reward-inventory/admin/ranks', 'admin', { name: 'Explorer', description: 'Configured next rank', minimumXp: student.totalPoints + 1000, published: true });
  assert.equal(next.statusCode, 201, next.body);
  assert.equal((await call('POST', '/api/reward-inventory/admin/ranks', 'parent', { name: 'Forbidden', description: 'No', minimumXp: 500, published: true })).statusCode, 403);
  const ranks = await call('GET', '/api/reward-inventory/ranks', 'student');
  assert.equal(ranks.statusCode, 200, ranks.body);
  assert.equal(ranks.json().data.currentRankId, base.json().data.id);
  assert.equal(ranks.json().data.nextRankId, next.json().data.id);
  assert.equal(ranks.json().data.progressPercent, Math.round(student.totalPoints / (student.totalPoints + 1000) * 100));
});

test('Phase 6 Batch D claims configured special rewards once under concurrency and records all point types', async () => {
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.outsider.id } });
  const definition = await call('POST', '/api/reward-inventory/admin/special', 'admin', { name: 'Learning gift', description: 'Approved test gift', imageUrl: '/stitch/badge_trophy_gold.png', xp: 11, coins: 9, minimumXp: null, minimumLessons: null, minimumGames: null, requiredBadgeIds: [], published: true });
  assert.equal(definition.statusCode, 201, definition.body);
  const definitionId = definition.json().data.id;
  assert.equal((await call('POST', `/api/reward-inventory/special/${definitionId}/claim`, 'outsider')).statusCode, 403);
  assert.equal((await call('POST', '/api/reward-inventory/admin/special/grants', 'parent', { studentId: student.id, definitionId })).statusCode, 403);
  const grants = await Promise.all([0, 1].map(() => call('POST', '/api/reward-inventory/admin/special/grants', 'admin', { reason:'Local verification',studentId: student.id, definitionId })));
  assert.deepEqual(grants.map((row) => row.statusCode), [201, 201]);
  assert.equal(grants[0].json().data.id, grants[1].json().data.id);
  assert.equal((await call('PUT', `/api/reward-inventory/admin/special/${definitionId}`, 'admin', { name: 'Renamed gift', description: 'New catalog wording', imageUrl: null, xp: 99, coins: 99, minimumXp: null, minimumLessons: null, minimumGames: null, requiredBadgeIds: [], published: true })).statusCode, 200);
  const pending = (await call('GET', '/api/reward-inventory/special', 'outsider')).json().data.available.find((row: { id: string }) => row.id === definitionId);
  assert.equal(pending.name, 'Learning gift');
  assert.equal(pending.xp, 11);
  assert.equal(pending.coins, 9);
  const claims = await Promise.all([0, 1].map(() => call('POST', `/api/reward-inventory/special/${definitionId}/claim`, 'outsider')));
  assert.deepEqual(claims.map((row) => row.statusCode), [201, 201]);
  assert.equal(claims[0].json().data.id, claims[1].json().data.id);
  assert.equal(await prisma.studentRewardEvent.count({ where: { sourceKey: `special_reward:${grants[0].json().data.id}` } }), 1);
  assert.equal((await prisma.studentProfile.findUniqueOrThrow({ where: { id: student.id } })).totalPoints, student.totalPoints + 11);
  assert.equal((await call('GET', '/api/reward-inventory/special', 'student')).json().data.claimed.some((row: { id: string }) => row.id === definitionId), false);
  const history = await call('GET', '/api/reward-inventory/history', 'outsider');
  assert.equal(history.statusCode, 200, history.body);
  const recorded = history.json().data.events.find((row: { event: string; title: string }) => row.event === 'special_reward' && row.title === 'Learning gift');
  assert.equal(recorded.xp, 11);
  assert.equal(recorded.coins, 9);
  assert.equal(recorded.coursePoints, 0);
  assert.equal(history.json().data.balances.lifetimeXp, student.totalPoints + 11);
  assert.equal(history.json().data.balances.coins, history.json().data.events.reduce((sum: number, row: { coins: number }) => sum + row.coins, 0));
  const educational = await call('POST', '/api/reward-inventory/admin/special', 'admin', { name: 'Progress gift', description: 'Verified XP award', imageUrl: null, xp: 0, coins: 3, minimumXp: student.totalPoints + 11, minimumLessons: null, minimumGames: null, requiredBadgeIds: [], published: true });
  assert.equal(educational.statusCode, 201, educational.body);
  const earned = await call('POST', `/api/reward-inventory/special/${educational.json().data.id}/claim`, 'outsider');
  assert.equal(earned.statusCode, 201, earned.body);
  assert.equal((await call('POST', `/api/reward-inventory/special/${educational.json().data.id}/claim`, 'outsider')).json().data.id, earned.json().data.id);
  assert.equal(await prisma.studentRewardEvent.count({ where: { sourceKey: `special_reward:${earned.json().data.id}` } }), 1);
  assert.equal((await call('GET', '/api/reward-inventory/history', 'outsider')).json().data.balances.coursePoints, history.json().data.balances.coursePoints);
});

test('E2 currency precision and controlled provider responses', async () => {
  const { minor } = await import('../apps/api/src/lib/finance');
  const { providerState } = await import('../apps/api/src/routes/financial-refunds');
  assert.equal(minor(19, 'JPY', true), 19);
  assert.equal(minor('0.29', 'USD', true), 29);
  assert.equal(minor('1.234', 'KWD'), 1234);
  assert.equal(minor('1.23', 'KWD', true), 1230);
  assert.throws(() => minor('1.234', 'KWD', true));
  assert.throws(() => minor('1.01', 'JPY'));
  assert.throws(() => minor(1, 'ZZZ'));
  const { Prisma } = await import('@prisma/client');
  const r = { amount: new Prisma.Decimal('1.23'), currency: 'USD' };
  const mock = { payment_intent: 'pi_test', amount: 123, currency: 'usd' };
  for (const [status, state] of [
    ['succeeded', 'CONFIRMED'],
    ['failed', 'FAILED'],
    ['pending', 'PENDING'],
  ]) {
    assert.equal(providerState(r, 'pi_test', { ...mock, status }), state);
  }
  assert.throws(() => providerState(r, 'pi_other', mock));
  assert.throws(() => providerState(r, 'pi_test', { ...mock, amount: 125 }));
});

test('E2 manual receipts, reservations, access and reconciliation', async () => {
  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const course = await createCourse({
    title: 'E2 ' + randomUUID(),
    description: 'Payment reconciliation test',
    price: 20,
    currency: 'KWD',
  });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  assert.equal(
    (
      await call('PATCH', '/api/admin/courses/' + courseId, 'financeAdmin', {
        currency: 'JPY',
        price: 1.5,
      })
    ).statusCode,
    400,
  );
  assert.equal(
    (
      await call('PATCH', '/api/admin/courses/' + courseId, 'financeAdmin', {
        currency: 'ZZZ',
        price: 5,
      })
    ).statusCode,
    400,
  );
  const enrollment = await prisma.enrollment.create({ data: { studentId: student.id, courseId } });
  const skill = await prisma.courseSkill.create({
    data: { courseId, title: 'E2 retained record' },
  });
  const progress = await prisma.skillProgress.create({
    data: { skillId: skill.id, studentId: student.id, note: 'Progress before refund' },
  });
  await prisma.academySettings.upsert({
    where: { id: 'academy' },
    create: { id: 'academy', timeZone: 'Asia/Riyadh' },
    update: {},
  });
  const a = await prisma.courseApplication.create({
    data: {
      studentId: student.id,
      courseId,
      parentId: parent.id,
      quotedAmount: 20,
      currency: 'KWD',
      paymentStatus: 'PAID',
      status: 'APPROVED',
      paidAt: new Date(),
      paymentReference: randomUUID(),
    },
  });
  const overview = async () =>
    (await call('GET', '/api/admin/batch-d/overview', 'financeAdmin')).json().data;
  const before = await overview();
  assert.ok(before.manualIds.includes(a.id));
  const body = {
    applicationId: a.id,
    invoiceNumber: randomUUID(),
    pdfBase64: Buffer.from('%PDF-1.4\n%%EOF').toString('base64'),
  };
  const issue = () => call('POST', '/api/parent/invoices', 'financeAdmin', body);
  const receipt = await issue();
  assert.equal(receipt.statusCode, 201, receipt.body);
  assert.equal((await issue()).json().data.id, receipt.json().data.id);
  assert.equal(
    (
      await call('POST', '/api/parent/invoices', 'financeAdmin', {
        ...body,
        invoiceNumber: randomUUID(),
      })
    ).statusCode,
    409,
  );
  const payment = await prisma.payment.findUniqueOrThrow({ where: { applicationId: a.id } });
  const paymentId = payment.id;
  const review = await prisma.payment.create({
    data: {
      userId: actors.parent.id,
      courseId,
      amount: 11,
      currency: 'JPY',
      provider: 'stripe',
      requiresReview: true,
      status: 'COMPLETED',
    },
  });
  const after = await overview();
  assert.deepEqual(after.totals, before.totals);
  assert.equal(after.manualIds.includes(a.id), false);
  assert.equal(after.manual.KWD, 20);
  assert.equal(after.underReview.JPY, 11);
  assert.equal(after.byPayer[actors.parent.id].KWD, 20);
  assert.equal(
    after.verified.some((x: { id: string }) => x.id === review.id),
    false,
  );
  const root = '/api/admin/finance/refunds';
  const post = (path: string, data: object) => call('POST', root + path, 'financeAdmin', data);
  const request = {
    paymentId,
    requestKey: randomUUID(),
    amount: '12.125',
    reason: 'Duplicate transfer',
  };
  assert.equal((await call('POST', root, 'parent', request)).statusCode, 403);
  const attempts = await Promise.all([
    post('', request),
    post('', { ...request, requestKey: randomUUID() }),
  ]);
  assert.deepEqual(attempts.map((t) => t.statusCode).sort(), [200, 409]);
  const first = attempts.find((t) => t.statusCode === 200)!.json().data;
  assert.equal(
    (await post('', { ...request, requestKey: first.requestKey })).json().data.id,
    first.id,
  );
  const approve = (id: string, access: string) =>
    post('/' + id, { action: 'APPROVE', access, reason: 'Audited decision' });
  const confirm = (id: string, reference: string) =>
    post('/' + id, { action: 'CONFIRM_BANK', reference });
  assert.equal((await confirm(first.id, randomUUID())).statusCode, 409);
  assert.equal((await approve(first.id, 'RETAIN')).json().data.state, 'PENDING');
  assert.deepEqual((await overview()).net, before.net);
  const reference = randomUUID();
  assert.equal((await confirm(first.id, reference)).json().data.state, 'CONFIRMED');
  assert.equal((await confirm(first.id, reference)).statusCode, 200);
  const access = () => prisma.enrollment.findUniqueOrThrow({ where: { id: enrollment.id } });
  assert.equal((await access()).status, 'ACTIVE');
  assert.equal((await overview()).net.KWD, 7.875);
  const remaining = async () =>
    (await post('', { ...request, requestKey: randomUUID(), amount: '7.875' })).json().data.id;
  const rejected = await remaining();
  assert.equal(
    (await post('/' + rejected, { action: 'REJECT', reason: 'Invalid' })).json().data.state,
    'REJECTED',
  );
  const failed = await remaining();
  await approve(failed, 'REVOKE');
  assert.equal(
    (await post('/' + failed, { action: 'FAIL', reason: 'Bank rejected' })).json().data.state,
    'FAILED',
  );
  assert.equal((await access()).status, 'ACTIVE');
  const last = await remaining();
  await approve(last, 'REVOKE');
  assert.equal((await confirm(last, randomUUID())).statusCode, 200);
  assert.equal((await access()).status, 'CANCELLED');
  assert.deepEqual(
    await prisma.skillProgress.findUnique({
      where: { skillId_studentId: { skillId: skill.id, studentId: student.id } },
    }),
    progress,
  );
  const { canAccessCourse } = await import('../apps/api/src/lib/access');
  assert.equal(await canAccessCourse({ id: student.userId, role: 'STUDENT' }, courseId), false);
  assert.equal(
    (await prisma.courseApplication.findUniqueOrThrow({ where: { id: a.id } })).paymentStatus,
    'REFUNDED',
  );
  assert.equal(
    (await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).status,
    'REFUNDED',
  );
  const path = '/api/parent/invoices/' + receipt.json().data.id + '/download';
  assert.equal((await call('GET', path, 'parent')).statusCode, 200);
  assert.equal((await call('GET', path, 'otherParent')).statusCode, 404);
  const final = await overview();
  assert.equal(final.net.KWD, 0);
  assert.equal(final.timeZone, 'Asia/Riyadh');
  assert.equal(final.monthly.KWD, 0);
  const reports = (await call('GET', '/api/admin/batch-e/overview', 'financeAdmin')).json().data
    .finance;
  assert.deepEqual(reports.net, final.net);
  assert.deepEqual(reports.monthly, final.monthly);
  assert.equal(final.refunded.KWD, 20);
  assert.equal(final.full.KWD, 20);
  assert.equal(final.byPayer[actors.parent.id].KWD, 0);
  const dashboard = (await call('GET', '/api/admin/batch-a/dashboard', 'financeAdmin')).json().data;
  assert.deepEqual(
    Object.fromEntries(
      dashboard.monthlyCompletedPayments.map((r: { currency: string; amount: number }) => [
        r.currency,
        r.amount,
      ]),
    ),
    final.monthly,
  );
});

test('E2 reviewed Stripe receipt and full reconciliation use verified sandbox evidence only', async (t) => {
  const { reconciliationClient } = await import('../apps/api/src/routes/financial-refunds');
  assert.ok(reconciliationClient);
  const providerPaymentId = 'cs_test_' + randomUUID();
  const payment = await prisma.payment.create({
    data: {
      userId: actors.parent.id,
      courseId: paidId,
      provider: 'stripe',
      providerPaymentId,
      status: 'COMPLETED',
      currency: 'JPY',
      amount: 500,
      requiresReview: true,
    },
  });
  const actor = 'financeAdmin';
  const root = '/api/admin/finance';
  const body = {
    paymentId: payment.id,
    reason: 'Payment duplicated',
    amount: '500',
    requestKey: randomUUID(),
  };
  const requestRefund = () => call('POST', root + '/refunds', actor, body);
  assert.equal((await requestRefund()).statusCode, 409);
  const reconcile = root + '/payments/' + payment.id + '/reconcile';
  assert.equal((await call('POST', reconcile, 'teacher', { reason: 'Test' })).statusCode, 403);
  assert.equal(
    (await call('POST', reconcile, actor, { reason: 'Verified against provider' })).statusCode,
    200,
  );
  const invoice = await call('POST', '/api/parent/invoices', actor, {
    paymentId: payment.id,
    invoiceNumber: randomUUID(),
    pdfBase64: Buffer.from('%PDF-1.4\n%%EOF').toString('base64'),
  });
  assert.equal(invoice.statusCode, 201);
  const r = (await requestRefund()).json().data;
  const transition = (data: object) => call('POST', root + '/refunds/' + r.id, actor, data);
  assert.equal(
    (await transition({ action: 'APPROVE', access: 'RETAIN', reason: 'Confirmed duplicate' }))
      .statusCode,
    200,
  );
  assert.equal(
    (await transition({ action: 'CONFIRM_BANK', reference: 'unsupported' })).statusCode,
    409,
  );
  const evidence = { action: 'VERIFY_STRIPE', reference: 're_test123' };
  let status = 'pending';
  t.mock.method(reconciliationClient.checkout.sessions, 'retrieve', async (id: string) => ({
    id,
    payment_status: 'paid',
    currency: 'jpy',
    amount_total: 500,
    payment_intent: 'pi_test',
  }));
  t.mock.method(reconciliationClient.refunds, 'retrieve', async (id: string) => ({
    id,
    status,
    amount: 500,
    currency: 'jpy',
    payment_intent: 'pi_test',
  }));
  assert.equal((await transition(evidence)).json().data.state, 'PENDING');
  assert.equal(
    (await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status,
    'COMPLETED',
  );
  status = 'succeeded';
  assert.equal((await transition(evidence)).json().data.state, 'CONFIRMED');
  assert.equal((await transition(evidence)).json().data.state, 'CONFIRMED');
  assert.equal(
    await prisma.financialRefund.count({ where: { paymentId: payment.id, state: 'CONFIRMED' } }),
    1,
  );
  assert.equal(
    (await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status,
    'REFUNDED',
  );
  const history = (await call('GET', '/api/parent/payments', 'parent')).json().data;
  assert.equal(
    history.find((p: { id: string }) => p.id === payment.id).invoice.id,
    invoice.json().data.id,
  );
});

test('E3 exact end, independent grants, family ownership and concurrent manual renewal',async()=>{
  const {expired,accessState,classroomTTL}=await import('../apps/api/src/lib/entitlement');
  const end=new Date('2027-03-28T02:00:00.000+02:00');
  const term={subscriptionEndsAt:end};
  assert.equal(expired(term,new Date(end.getTime()-1)),false);
  assert.equal(expired(term,new Date('2027-03-28T00:00:00Z')),true);
  assert.equal(accessState({status:'ACTIVE',course:term,enrolledAt:new Date(0)},end),'EXPIRED');
  assert.equal(accessState({status:'CANCELLED',course:term,enrolledAt:new Date(0)},end),'CANCELLED');
  assert.throws(()=>classroomTTL({subscriptionEndsAt:new Date(0)}));
  const student=await prisma.studentProfile.findUniqueOrThrow({where:{userId:actors.student.id}});
  const parent=await prisma.parentProfile.findUniqueOrThrow({where:{userId:actors.parent.id}});
  await prisma.studentProfile.update({where:{id:student.id},data:{parentId:parent.id}});
  const teacher=await prisma.teacherProfile.findUniqueOrThrow({where:{userId:actors.teacher.id}});
  const make=(title:string)=>prisma.course.create({data:{title,description:title,level:'beginner',teacherId:teacher.id,
    ageGroup:'8',price:50,format:'INDIVIDUAL',includedLessons:3,month:new Date(Date.now()+30*86400000).toISOString().slice(0,7)}});
  const source=await make('E3 Source'),next=await make('E3 Next'),independent=await make('E3 Independent');
  const studentId=student.id;
  const grant=(courseId:string)=>prisma.enrollment.create({data:{studentId,courseId}});
  const old=await grant(source.id);
  const other=await grant(independent.id);
  const lessons=(id:string)=>call('GET','/api/courses/'+id+'/lessons','student');
  assert.equal((await lessons(source.id)).statusCode,200);
  const session=await fixtureSession(source.id,'Term history');
  await prisma.classSession.update({where:{id:session.id},data:{status:'COMPLETED'}});
  await prisma.sessionAttendance.create({data:{sessionId:session.id,studentId}});
  const question=randomUUID();
  await prisma.sessionHomework.create({data:{sessionId:session.id,title:'Review',questions:[{id:question,points:5,text:'Test'}]}});
  const homework='/api/homework/'+session.id;
  assert.equal((await call('GET',homework,'student')).statusCode,200);
  const content=await prisma.courseContent.create({data:{title:'Test',courseId:source.id,description:'Test',type:'EXERCISE',order:1,duration:1,contentUrl:'private'}});
  const quiz=await prisma.quiz.create({data:{courseContentId:content.id,title:'Term assessment'}});
  const history=await prisma.learningState.create({data:{studentId,contentId:content.id,completedAt:new Date()}});
  const request={kind:'RENEWAL',renewalEnrollmentId:old.id,studentId,courseId:next.id,quotedAmount:0};
  const apply=(role='parent',body=request)=>call('POST','/api/academy/applications',role,body);
  await prisma.course.update({where:{id:source.id},data:{renewalCourseId:next.id,renewalOpenAt:new Date(Date.now()+86400000)}});
  assert.equal((await apply()).statusCode,409);
  await prisma.course.update({where:{id:source.id},data:{subscriptionEndsAt:new Date(),renewalOpenAt:new Date(Date.now()-1000)}});
  assert.equal((await lessons(source.id)).statusCode,403);
  assert.equal((await lessons(independent.id)).statusCode,200);
  assert.equal((await call('POST','/api/sessions/join','student',{roomName:source.id})).statusCode,403);
  assert.equal((await call('GET','/api/parent/lesson-slots?childId='+studentId+'&courseId='+source.id,'parent')).statusCode,404);
  assert.equal((await call('GET','/api/student-experience/lessons/'+content.id,'student')).statusCode,403);
  assert.equal((await call('GET','/api/student-experience/lessons/'+content.id+'/completion','student')).statusCode,200);
  assert.equal((await call('GET','/api/quiz/'+quiz.id,'student')).statusCode,403);
  assert.equal((await call('POST','/api/quiz/'+quiz.id+'/submit','student',{answers:{[question]:'a'}})).statusCode,403);
  assert.equal((await call('GET',homework,'student')).statusCode,403);
  assert.equal((await call('POST',homework+'/submit','student',{version:1,answers:{[question]:'answer'}})).statusCode,403);
  await prisma.homeworkSubmission.create({data:{studentId,sessionId:session.id,answers:{},grades:{[question]:4},publishedAt:new Date()}});
  assert.equal((await call('GET',homework,'student')).json().data.submission.grades[question],4);
  const detail=()=>call('GET','/api/parent/subscriptions/'+old.id,'parent');
  const state=(await detail()).json().data;
  assert.equal(state.status,'EXPIRED');
  assert.equal(state.remainingLessons,0);
  assert.equal(state.renewalEligible,true);
  assert.equal((await apply('otherParent')).statusCode,404);
  assert.equal((await apply('parent',{...request,renewalEnrollmentId:other.id})).statusCode,409);
  const [a,b]=await Promise.all([apply(),apply()]);
  assert.equal(a.statusCode,201,a.body);
  assert.equal(b.statusCode,201,b.body);
  const application=a.json().data;
  assert.equal(application.id,b.json().data.id);
  assert.equal(application.quotedAmount,50);
  assert.equal(application.renewalEnrollmentId,old.id);
  assert.equal((await detail()).json().data.renewalEligible,false);
  assert.equal((await lessons(next.id)).statusCode,403);
  const {fulfillCheckout}=await import('../apps/api/src/routes/payments');
  await assert.rejects(fulfillCheckout({payment_status:'unpaid',metadata:{applicationId:application.id}} as Parameters<typeof fulfillCheckout>[0]),{statusCode:402});
  assert.equal((await lessons(next.id)).statusCode,403);
  const approve=()=>call('PATCH','/api/academy/applications/'+application.id,'admin',{version:application.version,action:'APPROVE',paymentStatus:'PAID',paymentReference:'Local manual receipt'});
  const results=await Promise.all([approve(),approve()]);
  assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,409],results.map(r=>r.body).join());
  assert.equal((await lessons(next.id)).statusCode,200);
  assert.equal((await lessons(source.id)).statusCode,403);
  const successor=await prisma.enrollment.findFirstOrThrow({where:{courseId:next.id,studentId}});
  assert.equal((await call('GET','/api/parent/subscriptions/'+successor.id,'parent')).json().data.remainingLessons,3);
  assert.deepEqual(await prisma.learningState.findFirst({where:{studentId,contentId:content.id}}),history);
  assert.equal((await prisma.studentProfile.findUniqueOrThrow({where:{id:studentId}})).totalPoints,student.totalPoints);
  // Eligibility can change between a verified checkout and delivery of its webhook.
  const late=await make('Late renewal');
  await prisma.course.update({where:{id:independent.id},data:{renewalCourseId:late.id}});
  await prisma.course.update({where:{id:late.id},data:{onlinePaymentEnabled:true}});
  const pending=(await apply('parent',{...request,courseId:late.id,renewalEnrollmentId:other.id})).json().data;
  const patch='/api/academy/applications/'+pending.id;
  const ready=await call('PATCH',patch,'admin',{version:pending.version,action:'REQUEST_PAYMENT'});
  assert.equal(ready.statusCode,200,ready.body);
  assert.equal((await lessons(late.id)).statusCode,403);
  const checkoutSessionId='cs_test_'+randomUUID();
  await prisma.seatReservation.create({data:{studentId,courseId:late.id,checkoutSessionId,expiresAt:new Date(Date.now()+60000)}});
  await prisma.enrollment.update({where:{id:other.id},data:{status:'CANCELLED'}});
  const payment={id:checkoutSessionId,payment_status:'paid',amount_total:5000,currency:late.currency.toLowerCase(),
    client_reference_id:actors.parent.id,metadata:{studentId,userId:actors.parent.id,applicationId:pending.id,courseId:late.id}} as Parameters<typeof fulfillCheckout>[0];
  assert.equal((await fulfillCheckout(payment)).requiresReview,true);
  assert.equal((await fulfillCheckout(payment)).requiresReview,true);
  assert.equal(await prisma.payment.count({where:{applicationId:pending.id}}),1);
  await prisma.enrollment.update({where:{id:other.id},data:{status:'ACTIVE'}});
  const held=await prisma.courseApplication.findUniqueOrThrow({where:{id:pending.id}});
  assert.equal((await call('PATCH',patch,'admin',{version:held.version,action:'APPROVE'})).statusCode,409);
  assert.equal((await lessons(late.id)).statusCode,403);
});

test('Phase 7 Batch C: parent booking is scoped, atomic and idempotent; renewal consent and invoices stay authorized', async () => {
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  await prisma.studentProfile.update({ where: { id: student.id }, data: { parentId: parent.id } });
  const courseResponse = await createCourse({ title: `Individual ${randomUUID().slice(0,8)}`, description: 'Approved one-to-one lessons for test families.', price: 0, format: 'INDIVIDUAL', includedLessons: 2, maxStudents: 2 });
  assert.equal(courseResponse.statusCode, 201, courseResponse.body);
  const courseId = courseResponse.json().data.id;
  assert.equal((await enroll(courseId, 'student')).statusCode, 201);
  const startsAt = new Date(Date.now() + 7 * 86400000).toISOString();
  const slotResponse = await call('POST','/api/parent/lesson-slots','admin',{courseId,startsAt,durationMinutes:45});
  assert.equal(slotResponse.statusCode,201,slotResponse.body);
  const slotId = slotResponse.json().data.id;
  const payload = { childId: student.id, courseId, slotId, requestKey: randomUUID() };
  assert.equal((await call('GET',`/api/parent/lesson-slots?childId=${student.id}&courseId=${courseId}`,'otherParent')).statusCode,404);
  assert.equal((await call('POST','/api/parent/lesson-bookings','otherParent',payload)).statusCode,404);
  const competingPayload = {...payload,requestKey:randomUUID()};
  const [first, competing] = await Promise.all([
    call('POST','/api/parent/lesson-bookings','parent',payload),
    call('POST','/api/parent/lesson-bookings','parent',competingPayload),
  ]);
  assert.deepEqual([first.statusCode,competing.statusCode].sort(),[201,409],`${first.body}\n${competing.body}`);
  const repeated = await call('POST','/api/parent/lesson-bookings','parent',first.statusCode === 201 ? payload : competingPayload);
  assert.equal(repeated.statusCode,201,repeated.body);
  assert.equal(await prisma.parentLessonBooking.count({where:{slotId}}),1);
  const sessionId = (await prisma.parentLessonBooking.findUniqueOrThrow({where:{slotId}})).sessionId;
  assert.equal((await call('GET',`/api/academy/sessions/${sessionId}`,'otherParent')).statusCode,404);
  assert.equal((await call('GET',`/api/academy/sessions/${sessionId}`,'outsider')).statusCode,404);
  assert.equal((await call('GET',`/api/academy/sessions/${sessionId}`,'parent')).statusCode,200);
  assert.equal((await call('GET','/api/parent/family-calendar','otherParent')).json().data.events.some((event:any)=>event.sessionId===sessionId),false);
  const replacementSlot = (await call('POST','/api/parent/lesson-slots','admin',{courseId,startsAt:new Date(Date.now() + 8 * 86400000).toISOString(),durationMinutes:45})).json().data.id;
  const change = await call('POST','/api/parent/schedule-requests','parent',{childId:student.id,originalSessionId:sessionId,requestedSlotId:replacementSlot,kind:'RESCHEDULE',reason:'Family schedule conflict',requestKey:randomUUID()});
  assert.equal(change.statusCode,201,change.body);
  assert.equal((await prisma.classSession.findUniqueOrThrow({where:{id:sessionId}})).status,'SCHEDULED');
  assert.equal((await call('PATCH',`/api/parent/schedule-requests/${change.json().data.id}/decision`,'parent',{action:'APPROVE',response:'Approved'})).statusCode,403);
  const approved = await call('PATCH',`/api/parent/schedule-requests/${change.json().data.id}/decision`,'admin',{action:'APPROVE',response:'Approved replacement'});
  assert.equal(approved.statusCode,200,approved.body);
  assert.equal((await prisma.classSession.findUniqueOrThrow({where:{id:sessionId}})).status,'CANCELLED');
  assert.equal((await call('PATCH',`/api/parent/schedule-requests/${change.json().data.id}/decision`,'admin',{action:'APPROVE',response:'Approved replacement'})).statusCode,200);
  assert.equal(await prisma.parentLessonBooking.count({where:{slotId:replacementSlot}}),1);
  const extraSlots = await Promise.all([9,10].map(async (days) => {
    const result = await call('POST','/api/parent/lesson-slots','admin',{courseId,startsAt:new Date(Date.now() + days * 86400000).toISOString(),durationMinutes:45});
    assert.equal(result.statusCode,201,result.body);
    return result.json().data.id;
  }));
  const quotaRace = await Promise.all(extraSlots.map((id) => call('POST','/api/parent/lesson-bookings','parent',{childId:student.id,courseId,slotId:id,requestKey:randomUUID()})));
  assert.deepEqual(quotaRace.map((result)=>result.statusCode).sort(),[201,409],quotaRace.map((result)=>result.body).join('\n'));
  assert.equal(await prisma.parentLessonBooking.count({where:{studentId:student.id,courseId,status:'CONFIRMED'}}),2);
  const nextResponse = await createCourse({ title: `Renewal ${randomUUID().slice(0,8)}`, description: 'Next approved course offering for the renewal test.', price: 19, format: 'INDIVIDUAL', maxStudents: 2 });
  assert.equal(nextResponse.statusCode,201,nextResponse.body);
  const nextId = nextResponse.json().data.id;
  await prisma.course.update({where:{id:courseId},data:{renewalCourseId:nextId}});
  const enrollment = await prisma.enrollment.findUniqueOrThrow({where:{courseId_studentId:{courseId,studentId:student.id}}});
  assert.equal((await call('PATCH',`/api/parent/subscriptions/${enrollment.id}/renewal-consent`,'otherParent',{enabled:true,acceptTerms:true})).statusCode,404);
  assert.equal((await call('PATCH',`/api/parent/subscriptions/${enrollment.id}/renewal-consent`,'parent',{enabled:true})).statusCode,400);
  assert.equal((await call('PATCH',`/api/parent/subscriptions/${enrollment.id}/renewal-consent`,'parent',{enabled:true,acceptTerms:true})).statusCode,200);
  assert.equal((await call('GET',`/api/parent/subscriptions/${enrollment.id}`,'parent')).json().data.autoRenewalOperational,false);
  assert.equal((await call('PATCH',`/api/parent/subscriptions/${enrollment.id}/renewal-consent`,'parent',{enabled:false})).statusCode,200);
  const payment = await prisma.payment.create({data:{userId:actors.parent.id,courseId,amount:19,currency:'SAR',status:'COMPLETED',provider:'integration_test',providerPaymentId:`test:${randomUUID()}`}});
  const pdf = Buffer.from('%PDF-1.4\n%%EOF').toString('base64');
  const invoiceBody = {paymentId:payment.id,invoiceNumber:`TEST-${randomUUID()}`,pdfBase64:pdf};
  assert.equal((await call('POST','/api/parent/invoices','parent',invoiceBody)).statusCode,403);
  const issued = await call('POST','/api/parent/invoices','admin',invoiceBody);
  assert.equal(issued.statusCode,201,issued.body);
  assert.equal((await call('POST','/api/parent/invoices','admin',invoiceBody)).statusCode,201);
  const invoiceId = issued.json().data.id;
  assert.equal((await call('GET',`/api/parent/invoices/${invoiceId}/download`,'otherParent')).statusCode,404);
  assert.equal((await call('GET',`/api/parent/invoices/${invoiceId}/download`,'parent')).statusCode,200);
  const unconfigured = await createCourse({ title: `No allowance ${randomUUID().slice(0,8)}`, description: 'Individual offering awaiting admin terms.', price: 0, format: 'INDIVIDUAL', maxStudents: 2 });
  assert.equal(unconfigured.statusCode,201,unconfigured.body);
  const unconfiguredId = unconfigured.json().data.id;
  assert.equal((await enroll(unconfiguredId,'student')).statusCode,201);
  const unconfiguredSlot = await call('POST','/api/parent/lesson-slots','admin',{courseId:unconfiguredId,startsAt:new Date(Date.now()+15*86400000).toISOString(),durationMinutes:45});
  assert.equal(unconfiguredSlot.statusCode,201,unconfiguredSlot.body);
  assert.equal((await call('POST','/api/parent/lesson-bookings','parent',{childId:student.id,courseId:unconfiguredId,slotId:unconfiguredSlot.json().data.id,requestKey:randomUUID()})).statusCode,409);
});

test('Phase 7 Batch D: supervised messages, private controls, PIN switching and support stay family-scoped', async () => {
  await prisma.user.update({ where: { id: actors.parent.id }, data: { passwordHash: await (await import('bcryptjs')).default.hash('TestingPassword2026!', 4) } });
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  const child = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  await prisma.studentProfile.update({ where: { id: child.id }, data: { parentId: parent.id } });
  const created = await createCourse({ title: `Family ${randomUUID().slice(0,8)}`, description: 'Parent conversation test course', price: 0 });
  assert.equal(created.statusCode, 201, created.body);
  const courseId = created.json().data.id;
  assert.equal((await enroll(courseId, 'student')).statusCode, 201);
  const thread = `/api/parent/teacher-threads/${child.id}/${courseId}`;
  assert.equal((await call('GET', thread, 'otherParent')).statusCode, 404);
  assert.equal((await call('POST', thread, 'otherParent', { body: 'Private message' })).statusCode, 404);
  assert.equal((await call('POST', `${thread}/attachment`, 'otherParent')).statusCode, 404);
  const first = await call('POST', thread, 'parent', { body: 'How is the lesson going?' });
  assert.equal(first.statusCode, 201, first.body);
  assert.equal((await call('GET', thread, 'parent')).json().data.length, 1);
  assert.equal((await call('GET', '/api/parent/teacher-threads/supervision', 'admin')).json().data.some((row: any) => row.id === first.json().data.id), true);
  assert.equal((await call('GET', '/api/parent/teacher-threads/supervision', 'parent')).statusCode, 403);
  assert.equal((await call('POST', `${thread}/reply`, 'otherTeacher', { body: 'Unauthorized reply' })).statusCode, 404);
  assert.equal((await call('POST', `${thread}/reply`, 'teacher', { body: 'Your child is doing well.' })).statusCode, 201);
  assert.equal((await call('GET', thread, 'parent')).json().data.length, 2);
  assert.equal((await call('GET', `/api/parent/children/${child.id}/controls`, 'otherParent')).statusCode, 404);
  assert.equal((await call('PUT', `/api/parent/children/${child.id}/controls`, 'parent', { dailyGameMinutes: 20, leaderboardConsent: true, pin: '123456' })).statusCode, 403);
  const configured = await call('PUT', '/api/parent/pin', 'parent', { pin: '123456', password: 'TestingPassword2026!' });
  assert.equal(configured.statusCode, 200, configured.body);
  const updated = await call('PUT', `/api/parent/children/${child.id}/controls`, 'parent', { dailyGameMinutes: 20, leaderboardConsent: true, pin: '123456' });
  assert.equal(updated.statusCode, 200, updated.body);
  assert.equal((await call('GET', `/api/parent/children/${child.id}/controls`, 'parent')).json().data.dailyGameMinutes, 20);
  assert.equal((await prisma.studentLeaderboardConsent.findUniqueOrThrow({ where: { studentId: child.id } })).consentedAt !== null, true);
  assert.equal((await call('PUT', `/api/game-city/leaderboard-consent/${child.id}`, 'parent', { consent: false })).statusCode, 403);
  assert.equal((await call('PUT', `/api/game-city/leaderboard-consent/${child.id}`, 'parent', { consent: false, pin: '123456' })).statusCode, 200);
  const world = await prisma.educationalGameWorld.create({ data: { slug: `parent-limit-${randomUUID().slice(0,8)}`, title: 'Time limit test', description: 'Verified game', allowedLevels: [child.level], publishedAt: new Date(), courses: { create: { courseId } } } });
  const game = await prisma.educationalGame.create({ data: { worldId: world.id, type: 'LETTER_RECOGNITION', title: 'Time limit game', description: 'Practice', instructions: 'Select a letter', createdById: actors.admin.id, versions: { create: { version: 1, content: {}, publishedAt: new Date() } }, assignments: { create: { courseId, assignedById: actors.teacher.id } } }, include: { versions: true } });
  const priorAttempt = await prisma.educationalGameAttempt.create({ data: { studentId: child.id, courseId, versionId: game.versions[0].id, presentation: {}, startedAt: new Date(Date.now() - 25 * 60_000) } });
  await prisma.studentGameTimeInterval.create({ data: { attemptId: priorAttempt.id, startedAt: priorAttempt.startedAt } });
  assert.equal((await call('POST', `/api/game-city/games/${game.id}/attempts`, 'student', {})).statusCode, 403);
  await prisma.studentGameTimeInterval.updateMany({ where: { attemptId: priorAttempt.id, endedAt: null }, data: { endedAt: new Date(priorAttempt.startedAt.getTime() + 60_000) } });
  assert.equal((await call('GET', `/api/parent/children/${child.id}/controls`, 'parent')).json().data.usedMinutes, 1);
  const support = await call('POST', '/api/parent/support', 'parent', { subject: 'Lesson help', body: 'I need help with the lesson schedule.' });
  assert.equal(support.statusCode, 201, support.body);
  assert.equal((await call('GET', '/api/parent/support', 'otherParent')).json().data.some((row: any) => row.id === support.json().data.id), false);
  assert.equal((await call('GET', '/api/parent/support/supervision', 'parent')).statusCode, 403);
  assert.equal((await call('PATCH', `/api/parent/support/${support.json().data.id}`, 'parent', { response: 'Unauthorized' })).statusCode, 403);
  assert.equal((await call('PATCH', `/api/parent/support/${support.json().data.id}`, 'admin', { response: 'We can help with the schedule.' })).statusCode, 200);
  assert.equal((await call('GET', '/api/parent/support', 'parent')).json().data.find((row: any) => row.id === support.json().data.id).status, 'RESOLVED');
  const otherNotice = await prisma.academyNotice.create({ data: { userId: actors.otherParent.id, title: 'Private notice', body: 'Only for this family', href: '/parent' } });
  assert.equal((await call('GET', '/api/parent/notifications', 'parent')).json().data.some((row: any) => row.id === otherNotice.id), false);
  assert.equal((await call('PATCH', '/api/parent/notifications/read-all', 'parent')).statusCode, 200);
  assert.equal((await prisma.academyNotice.findUniqueOrThrow({ where: { id: otherNotice.id } })).readAt, null);
  assert.equal((await call('PATCH', '/api/parent/settings', 'otherParent', { name: 'Other Parent', whatsappPhone: '+966551234567', whatsappOptIn: true })).statusCode, 200);
  assert.equal((await call('GET', '/api/parent/settings', 'parent')).json().data.name, 'parent');
  assert.equal((await call('POST', '/api/parent/settings/password', 'parent', { currentPassword: 'wrong', newPassword: 'LongNewPassword2026!' })).statusCode, 403);
  const classroom = await fixtureSession(courseId, 'Family live lesson');
  await prisma.classSession.update({ where: { id: classroom.id }, data: { status: 'LIVE', individualStudentId: child.id } });
  assert.equal((await call('GET', '/api/parent/live-observation', 'parent')).json().data.some((row: any) => row.id === classroom.id), true);
  assert.equal((await call('GET', '/api/parent/live-observation', 'otherParent')).json().data.some((row: any) => row.id === classroom.id), false);
  const switched = await app.inject({ method: 'POST', url: `/api/parent/switch/${child.id}`, headers: { authorization: `Bearer ${actors.parent.token}`, origin: 'http://localhost:3000' } });
  assert.equal(switched.statusCode, 200, switched.body);
  const cookies = switched.headers['set-cookie'] as string[];
  assert.ok(cookies.some((item) => item.startsWith('midad_parent_delegation=')));
  const delegated = cookies.find((item) => item.startsWith('midad_parent_delegation='))!.split(';')[0];
  const denied = await app.inject({ method: 'POST', url: '/api/parent/return', headers: { cookie: delegated, origin: 'http://localhost:3000' }, payload: { pin: '999999' } });
  assert.equal(denied.statusCode, 403);
  const returned = await app.inject({ method: 'POST', url: '/api/parent/return', headers: { cookie: delegated, origin: 'http://localhost:3000' }, payload: { pin: '123456' } });
  assert.equal(returned.statusCode, 200, returned.body);
  const recovered = await app.inject({ method: 'POST', url: '/api/parent/return', headers: { cookie: delegated, origin: 'http://localhost:3000' }, payload: { password: 'TestingPassword2026!' } });
  assert.equal(recovered.statusCode, 200, recovered.body);
  // Both sides of the switch receive revocable sessions. Ending either one must
  // leave the parent's separate original login intact.
  for (const response of [switched, returned]) {
    const issued = response.headers['set-cookie'] as string[];
    const cookie = issued.find(item => item.startsWith('midad_session='))!.split(';')[0];
    const headers = { cookie, origin: 'http://localhost:3000' };
    assert.equal((await app.inject({ method: 'GET', url: '/api/auth/me', headers })).statusCode, 200);
    assert.equal((await app.inject({ method: 'POST', url: '/api/auth/logout', headers })).statusCode, 200);
    assert.equal((await app.inject({ method: 'GET', url: '/api/auth/me', headers })).statusCode, 401);
    assert.equal((await call('GET', '/api/auth/me', 'parent')).statusCode, 200);
  }
});

test('Phase 8 Batch A scopes teacher courses, students, notes and availability proposals', async () => {
  const owner = await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: actors.teacher.id } });
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const course = await prisma.course.create({ data: { title: 'Phase 8 isolated individual', description: 'Teacher scope test', level: 'beginner', ageGroup: '8-10', price: 0, teacherId: owner.id, format: 'INDIVIDUAL' } });
  await prisma.enrollment.create({ data: { courseId: course.id, studentId: student.id, status: 'ACTIVE' } });
  assert.equal((await call('GET', '/api/teacher/experience', 'parent')).statusCode, 403);
  assert.equal((await call('GET', `/api/teacher/experience/courses/${course.id}`, 'otherTeacher')).statusCode, 404);
  assert.equal((await call('GET', `/api/teacher/experience/courses/${course.id}`, 'teacher')).statusCode, 200);
  assert.equal((await call('GET', `/api/teacher/experience/students/${student.id}?courseId=${course.id}`, 'otherTeacher')).statusCode, 404);
  assert.equal((await call('GET', `/api/teacher/experience/students/${student.id}?courseId=${course.id}`, 'teacher')).statusCode, 200);
  const notesUrl = `/api/teacher/experience/students/${student.id}/notes`;
  assert.equal((await call('POST', notesUrl, 'otherTeacher', { courseId: course.id, body: 'No access' })).statusCode, 404);
  assert.equal((await call('POST', notesUrl, 'parent', { courseId: course.id, body: 'No access' })).statusCode, 403);
  assert.equal((await call('POST', notesUrl, 'teacher', { courseId: course.id, body: 'Verified teaching note' })).statusCode, 201);
  const notes = (await call('GET', `/api/teacher/experience/students/${student.id}?courseId=${course.id}`, 'teacher')).json().data.notes;
  assert.equal(notes[0].body, 'Verified teaching note');
  const startsAt = new Date(Date.now() + 14 * 86400000).toISOString();
  const availability = `/api/teacher/experience/courses/${course.id}/availability`;
  assert.equal((await call('POST', availability, 'otherTeacher', { startsAt, durationMinutes: 45 })).statusCode, 404);
  assert.equal((await call('POST', availability, 'teacher', { startsAt, durationMinutes: 45 })).statusCode, 201);
  assert.equal((await call('POST', availability, 'teacher', { startsAt, durationMinutes: 45 })).statusCode, 409);
  assert.equal((await call('POST', availability, 'teacher', { startsAt: new Date(new Date(startsAt).getTime() + 15 * 60000).toISOString(), durationMinutes: 45 })).statusCode, 409);
  const slot = await prisma.teacherLessonSlot.findFirstOrThrow({ where: { courseId: course.id, startsAt: new Date(startsAt) } });
  assert.equal(slot.approvedAt, null);
});

test('Phase 8 Batch B teacher preparation, assignment, draft visibility, and grading stay scoped', async () => {
  const { keys, course, users, childId } = await operationsFixture();
  const teacher = keys.teacher;
  const otherTeacher = 'otherTeacher';
  await prisma.enrollment.create({ data: { courseId: course.id, studentId: childId, status: 'ACTIVE' } });
  const session = await prisma.classSession.create({ data: { courseId: course.id, teacherId: users.teacher.teacherProfile.id, title: 'حصة الحركات', scheduledAt: new Date(Date.now() + 3600000), status: 'SCHEDULED', individualStudentId: childId } });
  const base = `/api/teacher/batch-b/sessions/${session.id}`;
  assert.equal((await call('GET', `${base}/prepare`, otherTeacher)).statusCode, 404);
  assert.equal((await call('GET', `${base}/prepare`, keys.parent)).statusCode, 403);
  assert.equal((await call('GET', `${base}/prepare`, teacher)).statusCode, 200);
  const material = await prisma.courseContent.create({ data: { courseId: course.id, title: 'بطاقات الحروف', description: 'مواد معتمدة', order: 1, type: 'IMAGE', category: 'LETTERS_VOCABULARY', contentUrl: 'https://example.test/letters.png', duration: 5 } });
  const authoredContent = await call('POST', `/api/courses/${course.id}/lessons`, 'admin', { title: 'مادة قراءة', description: 'نص معتمد', type: 'PDF', category: 'READING', contentUrl: 'https://example.test/reading.pdf', duration: 5 });
  assert.equal(authoredContent.statusCode, 201, authoredContent.body);
  assert.equal(authoredContent.json().data.category, 'READING');
  const otherCourse = await prisma.course.create({ data: { title: 'دورة أخرى', description: '', teacherId: users.teacher.teacherProfile.id, ageGroup: '8–10', level: 'beginner', price: 0, maxStudents: 2, month: new Date().toISOString().slice(0,7) } });
  const foreignMaterial = await prisma.courseContent.create({ data: { courseId: otherCourse.id, title: 'خارج الدورة', description: '', order: 1, type: 'PDF', contentUrl: 'https://example.test/foreign.pdf', duration: 5 } });
  assert.equal((await call('GET', `/api/teacher/batch-b/library?sessionId=${session.id}`, teacher)).json().data.content[0].category, 'LETTERS_VOCABULARY');
  assert.equal((await call('GET', `/api/teacher/batch-b/library?sessionId=${session.id}`, otherTeacher)).statusCode, 404);
  assert.equal((await call('PUT', `${base}/materials`, otherTeacher, { version: 0, contentIds: [material.id] })).statusCode, 404);
  assert.equal((await call('PUT', `${base}/materials`, teacher, { version: 0, contentIds: [foreignMaterial.id] })).statusCode, 400);
  assert.equal((await call('PUT', `${base}/materials`, teacher, { version: 0, contentIds: [material.id] })).statusCode, 200);
  assert.equal((await call('PUT', `${base}/materials`, teacher, { version: 0, contentIds: [material.id] })).statusCode, 409);
  const suffix = randomUUID();
  const world = await prisma.educationalGameWorld.create({ data: { slug: `batch-b-${suffix}`, title: 'عالم', description: 'ألعاب', allowedLevels: ['beginner'], publishedAt: new Date(), courses: { create: { courseId: course.id } } } });
  const game = await prisma.educationalGame.create({ data: { worldId: world.id, type: 'LETTER_RECOGNITION', title: 'لعبة الحروف', description: 'تعرف على الحروف', instructions: 'اختر', createdById: users.admin.id, versions: { create: { version: 1, content: { type: 'LETTER_RECOGNITION', items: [] }, publishedAt: new Date() } } } });
  assert.equal((await call('POST', `${base}/games`, otherTeacher, { gameId: game.id, mode: 'HOMEWORK' })).statusCode, 404);
  assert.equal((await call('POST', `${base}/games`, teacher, { gameId: game.id, mode: 'HOMEWORK', studentId: 'not-a-student' })).statusCode, 400);
  const assignment = await call('POST', `${base}/games`, teacher, { gameId: game.id, mode: 'HOMEWORK' });
  assert.equal(assignment.statusCode, 201, assignment.body);
  assert.equal((await call('POST', `${base}/games`, teacher, { gameId: game.id, mode: 'HOMEWORK' })).statusCode, 201);
  assert.equal(await prisma.teacherGameAssignment.count({ where: { sessionId: session.id, gameId: game.id } }), 1);
  const questionId = randomUUID();
  const draft = { version: 0, title: 'واجب الحركات', instructions: 'اقرأ واختر', dueAt: null, publish: false, questions: [{ id: questionId, text: 'ما الحرف الصحيح؟', type: 'MCQ', points: 10, options: ['أ', 'ب'], correctAnswer: 'أ' }] };
  assert.equal((await call('PUT', `${base}/homework`, otherTeacher, draft)).statusCode, 404);
  assert.equal((await call('PUT', `${base}/homework`, teacher, draft)).statusCode, 200);
  assert.equal((await prisma.sessionHomework.findUniqueOrThrow({ where: { sessionId: session.id } })).publishedAt, null);
  assert.equal((await call('PUT', `${base}/homework`, teacher, { ...draft, version: 1, title: 'مسودة فارغة', questions: [] })).statusCode, 200);
  assert.equal((await call('PUT', `${base}/homework`, teacher, { ...draft, version: 2, questions: [] , publish: true })).statusCode, 400);
  assert.equal((await call('PUT', `${base}/homework`, teacher, { ...draft, version: 2 })).statusCode, 200);
  assert.equal((await call('PUT', `${base}/homework`, teacher, { ...draft, version: 0, publish: true })).statusCode, 409);
  assert.equal((await call('PUT', `${base}/homework`, teacher, { ...draft, version: 3, publish: true })).statusCode, 200);
  assert.ok((await prisma.sessionHomework.findUniqueOrThrow({ where: { sessionId: session.id } })).publishedAt);
  const child = await prisma.studentProfile.findUniqueOrThrow({ where: { id: childId }, include: { user: true } });
  const childKey = `batch-child-${suffix}`;
  actors[childKey] = { id: child.userId, email: child.user.email, token: app.jwt.sign({ id: child.userId, email: child.user.email, role: 'STUDENT', version: 0 }) };
  assert.equal((await call('GET', `/api/game-city/games/${game.id}`, childKey)).json().data.unlocked, true);
  assert.equal((await call('GET', `/api/game-city/games/${game.id}`, 'outsider')).json().data.unlocked, false);
  const groupSession = await prisma.classSession.create({ data: { courseId: course.id, teacherId: users.teacher.teacherProfile.id, title: 'حصة جماعية', scheduledAt: new Date(Date.now() + 5400000), status: 'SCHEDULED' } });
  const groupGame = await prisma.educationalGame.create({ data: { worldId: world.id, type: 'LETTER_RECOGNITION', title: 'لعبة جماعية', description: 'تعرف على الحروف', instructions: 'اختر', createdById: users.admin.id, versions: { create: { version: 1, content: { type: 'LETTER_RECOGNITION', items: [] }, publishedAt: new Date() } } } });
  const concurrentGroupAssignments = await Promise.all([0, 1].map(() => call('POST', `/api/teacher/batch-b/sessions/${groupSession.id}/games`, teacher, { gameId: groupGame.id, mode: 'CLASSROOM' })));
  assert.deepEqual(concurrentGroupAssignments.map((result) => result.statusCode), [201, 201]);
  assert.equal(await prisma.teacherGameAssignment.count({ where: { sessionId: groupSession.id, gameId: groupGame.id } }), 1);
  assert.equal(await prisma.educationalGameAssignment.count({ where: { gameId: groupGame.id } }), 0);
  assert.equal((await call('GET', `/api/game-city/games/${groupGame.id}`, childKey)).json().data.unlocked, true);
  assert.equal((await call('GET', `/api/game-city/games/${groupGame.id}`, 'outsider')).json().data.unlocked, false);
  await prisma.studentProfile.update({ where: { id: childId }, data: { level: 'advanced' } });
  assert.equal((await call('POST', `/api/teacher/batch-b/sessions/${groupSession.id}/games`, teacher, { gameId: groupGame.id, mode: 'HOMEWORK' })).statusCode, 400);
  await prisma.studentProfile.update({ where: { id: childId }, data: { level: 'beginner' } });
  await prisma.classSession.update({ where: { id: session.id }, data: { status: 'COMPLETED' } });
  const ownHomework = await call('GET', `/api/homework/${session.id}`, childKey);
  assert.equal(ownHomework.statusCode, 200, ownHomework.body);
  assert.equal(ownHomework.json().data.homework.instructions, 'اقرأ واختر');
  assert.equal(ownHomework.json().data.homework.questions[0].correctAnswer, undefined);
  const submitted = await call('POST', `/api/homework/${session.id}/submit`, childKey, { version: 4, answers: { [questionId]: 'أ' } });
  assert.equal(submitted.statusCode, 200, submitted.body);
  const subId = submitted.json().data.id;
  assert.equal((await call('PUT', `/api/homework/submissions/${subId}/grade`, otherTeacher, { version: 1, grades: { [questionId]: 10 }, feedback: 'أحسنت', publish: true, reviewedAudio: [] })).statusCode, 404);
  const published = await call('PUT', `/api/homework/submissions/${subId}/grade`, teacher, { version: 1, grades: { [questionId]: 10 }, feedback: 'أحسنت', publish: true, reviewedAudio: [] });
  assert.equal(published.statusCode, 200, published.body);
  assert.equal((await call('PUT', `/api/homework/submissions/${subId}/grade`, teacher, { version: 1, grades: { [questionId]: 10 }, feedback: '', publish: true, reviewedAudio: [] })).statusCode, 409);
  assert.equal((await call('GET', `/api/homework/${session.id}`, childKey)).json().data.submission.feedback, 'أحسنت');
  const privateSession = await prisma.classSession.create({ data: { courseId: course.id, teacherId: users.teacher.teacherProfile.id, title: 'مسودة خاصة', scheduledAt: new Date(Date.now() + 7200000), status: 'SCHEDULED', individualStudentId: childId } });
  const privateDraft = await call('PUT', `/api/teacher/batch-b/sessions/${privateSession.id}/homework`, teacher, { version: 0, title: 'مسودة خاصة', instructions: '', dueAt: new Date(Date.now() + 86400000).toISOString(), questions: [], publish: false });
  assert.equal(privateDraft.statusCode, 200, privateDraft.body);
  await prisma.classSession.update({ where: { id: privateSession.id }, data: { status: 'COMPLETED' } });
  assert.equal((await call('GET', `/api/homework/${privateSession.id}`, childKey)).statusCode, 404);
  const monitoring = await call('GET', `/api/parent/children/${childId}/monitoring`, keys.parent);
  assert.equal(monitoring.statusCode, 200, monitoring.body);
  assert.equal(monitoring.json().data.homework.some((row: { sessionId: string }) => row.sessionId === privateSession.id), false);
  const calendar = await call('GET', '/api/parent/family-calendar', keys.parent);
  assert.equal(calendar.statusCode, 200, calendar.body);
  assert.equal(calendar.json().data.events.some((row: { id: string }) => row.id.includes(privateSession.id) && row.id.includes('homework')), false);
});

test('Phase 8 Batch C assessments, progression, attendance, and reports are scoped and audited', async () => {
  const { keys, course, users, childId } = await operationsFixture(2);
  await prisma.enrollment.create({ data: { courseId: course.id, studentId: childId, status: 'ACTIVE', enrolledAt: new Date('2020-01-01') } });
  const session = await prisma.classSession.create({ data: { courseId: course.id, teacherId: users.teacher.teacherProfile.id, title: 'تقييم الحصة', scheduledAt: new Date(), status: 'COMPLETED', individualStudentId: childId } });
  const task = await prisma.writingTask.create({ data: { sessionId: session.id, title: 'تقييم الجيم', word: 'جَ', fontSize: 140, mode: 'SIMPLE', guides: [], useAs: 'HOMEWORK' } });
  const attempt = await prisma.writingAttempt.create({ data: { taskId: task.id, studentId: childId, strokes: [[{ x: 100, y: 120 }]] } });
  const root = '/api/teacher/batch-c';
  assert.equal((await call('GET', `${root}/writing`, keys.parent)).statusCode, 403);
  assert.equal((await call('GET', `${root}/writing/${attempt.id}`, 'otherTeacher')).statusCode, 404);
  assert.equal((await call('GET', `${root}/writing/${attempt.id}`, keys.teacher)).statusCode, 200);
  const reviewed = await call('PATCH', `/api/writing/attempts/${attempt.id}/review`, keys.teacher, { version: 1, verdict: 'ACHIEVED', feedback: 'أحسنت الكتابة' });
  assert.equal(reviewed.statusCode, 200, reviewed.body);
  assert.equal((await prisma.writingAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).verdict, 'ACHIEVED');

  const placement = await prisma.placementAttempt.create({ data: { parentId: users.parent.parentProfile.id, studentId: childId, assignedTeacherId: users.teacher.teacherProfile.id, answers: [] } });
  assert.equal((await call('GET', `${root}/placements/${placement.id}`, 'otherTeacher')).statusCode, 404);
  assert.equal((await call('POST', `${root}/placements/${placement.id}/publish`, keys.teacher, { skillRatings: { reading: 'جيد' }, recommendedLevel: 'intermediate', teacherNote: 'مناسب للمستوى' })).statusCode, 409);
  assert.equal((await call('POST', `${root}/rubrics`, keys.teacher, { title: 'قراءة', skills: [{ key: 'reading', label: 'القراءة', options: ['جيد', 'مبتدئ'] }], levels: ['intermediate'] })).statusCode, 403);
  const rubric = await call('POST', `${root}/rubrics`, keys.admin, { title: 'قراءة', skills: [{ key: 'reading', label: 'القراءة', options: ['جيد', 'مبتدئ'] }], levels: ['intermediate'] });
  assert.equal(rubric.statusCode, 200, rubric.body);
  assert.equal((await call('POST', `${root}/placements/${placement.id}/publish`, keys.teacher, { skillRatings: { reading: 'خاطئ' }, recommendedLevel: 'intermediate', teacherNote: 'مناسب للمستوى' })).statusCode, 400);
  const published = await call('POST', `${root}/placements/${placement.id}/publish`, keys.teacher, { skillRatings: { reading: 'جيد' }, recommendedLevel: 'intermediate', teacherNote: 'مناسب للمستوى' });
  assert.equal(published.statusCode, 200, published.body);
  assert.ok(published.json().data.publishedAt);
  assert.equal((await call('POST', `${root}/placements/${placement.id}/publish`, keys.teacher, { skillRatings: { reading: 'جيد' }, recommendedLevel: 'intermediate', teacherNote: 'مناسب للمستوى' })).statusCode, 409);
  assert.ok((await call('GET', '/api/placement/attempts', keys.parent)).json().data.some((x: any) => x.id === placement.id));

  const rule = await call('PUT', `${root}/progression/rules`, keys.admin, { courseId: course.id, fromLevel: 'beginner', toLevel: 'intermediate', minCompletedLessons: 1, minAchievedSkills: 0, minPublishedReports: 0 });
  assert.equal(rule.statusCode, 200, rule.body);
  assert.equal((await call('POST', `${root}/progression/${childId}/approve`, 'otherTeacher', { ruleId: rule.json().data.id, recommendation: 'جاهز للترقية' })).statusCode, 404);
  assert.equal((await call('POST', `${root}/progression/${childId}/approve`, keys.teacher, { ruleId: rule.json().data.id, recommendation: 'جاهز للترقية' })).statusCode, 409);
  assert.equal((await call('POST', `${root}/progression/${childId}/recommend`, keys.teacher, { ruleId: rule.json().data.id, recommendation: 'يتدرب على القراءة قبل الترقية' })).statusCode, 200);
  assert.equal((await call('GET', `${root}/progression/${childId}`, keys.teacher)).json().data.recommendation, 'يتدرب على القراءة قبل الترقية');
  const material = await prisma.courseContent.create({ data: { courseId: course.id, title: 'قراءة', description: '', order: 1, type: 'PDF', contentUrl: 'https://example.test/lesson.pdf', duration: 5 } });
  await prisma.learningState.create({ data: { studentId: childId, contentId: material.id, completedAt: new Date() } });
  assert.equal((await call('POST', `${root}/progression/${childId}/approve`, keys.teacher, { ruleId: rule.json().data.id, recommendation: 'جاهز للترقية' })).statusCode, 200);
  assert.equal((await call('POST', `${root}/progression/${childId}/approve`, keys.teacher, { ruleId: rule.json().data.id, recommendation: 'جاهز للترقية' })).statusCode, 409);
  assert.equal((await prisma.studentProfile.findUniqueOrThrow({ where: { id: childId } })).level, 'intermediate');

  await prisma.sessionAttendance.create({ data: { sessionId: session.id, studentId: childId } });
  assert.equal((await call('PUT', `${root}/sessions/${session.id}/attendance/${childId}`, keys.teacher, { status: 'ABSENT', note: '' })).statusCode, 400);
  const attendance = await call('PUT', `${root}/sessions/${session.id}/attendance/${childId}`, keys.teacher, { status: 'LATE', note: 'تأخر عن الموعد' });
  assert.equal(attendance.statusCode, 200, attendance.body);
  assert.equal((await call('PUT', `${root}/sessions/${session.id}/attendance/${childId}`, 'otherTeacher', { status: 'ABSENT', note: '' })).statusCode, 404);
  assert.equal(await prisma.sessionAttendance.count({ where: { sessionId: session.id, studentId: childId } }), 1);
  const monitoring = await call('GET', `/api/parent/children/${childId}/monitoring`, keys.parent);
  assert.equal(monitoring.statusCode, 200, monitoring.body);
  assert.equal(monitoring.json().data.attendance.find((x: any) => x.id === session.id).attendanceStatus, 'LATE');
  const detail = await call('GET', `${root}/sessions/${session.id}/report/${childId}`, keys.teacher);
  assert.equal(detail.statusCode, 200, detail.body);
  assert.equal((await call('GET', `${root}/sessions/${session.id}/report/${childId}`, 'otherTeacher')).statusCode, 404);
  const report = await call('PUT', `/api/teacher/reports/${session.id}/${childId}`, keys.teacher, { performance: 'GOOD', participationCount: 1, homework: 'NOT_ASSIGNED', note: 'تقدم الطالب في القراءة', version: 0, publish: true });
  assert.equal(report.statusCode, 200, report.body);
  assert.equal((await call('PUT', `${root}/sessions/${session.id}/attendance/${childId}`, keys.teacher, { status: 'ABSENT', note: 'تصحيح الحضور' })).statusCode, 409);
  assert.ok((await call('GET', `/api/parent/children/${childId}/monitoring`, keys.parent)).json().data.reports.some((x: any) => x.id === report.json().data.id));
  const actions = (await prisma.auditEvent.findMany({ where: { actorId: users.teacher.id }, select: { action: true } })).map((x: any) => x.action);
  for (const action of ['WRITING_REVIEWED', 'PLACEMENT_PUBLISHED', 'STUDENT_LEVEL_APPROVED', 'ATTENDANCE_REVIEWED']) assert.ok(actions.includes(action), action);
});

test('Phase 8 Batch D requires teacher MFA and scopes reports, messages, and notices', async () => {
  const { keys, users, course, childId } = await operationsFixture();
  await prisma.enrollment.create({ data: { courseId: course.id, studentId: childId, status: 'ACTIVE' } });
  const root = '/api/teacher/batch-d';
  assert.equal((await call('GET', `${root}/progress-reports`, keys.parent)).statusCode, 403);
  assert.equal((await call('GET', `${root}/progress-reports`, keys.teacher)).statusCode, 200);
  const withoutMfa = app.jwt.sign({ id: users.teacher.id, role: 'TEACHER', version: 0 });
  assert.equal((await app.inject({ method: 'GET', url: `${root}/progress-reports`, headers: { authorization: `Bearer ${withoutMfa}` } })).statusCode, 401);
  const threads = await call('GET', `${root}/threads`, keys.teacher);
  assert.equal(threads.statusCode, 200, threads.body);
  assert.ok(threads.json().data.some((t: any) => t.studentId === childId));
  assert.equal((await call('GET', `${root}/threads/${childId}/${course.id}`, 'otherTeacher')).statusCode, 404);
  const sent = await call('POST', `/api/parent/teacher-threads/${childId}/${course.id}/reply`, keys.teacher, { body: 'متابعة تعليمية' });
  assert.equal(sent.statusCode, 201, sent.body);
  assert.equal((await call('GET', `${root}/threads/${childId}/${course.id}`, keys.teacher)).json().data.length, 1);
  assert.ok(await prisma.auditEvent.findFirst({ where: { action: 'TEACHER_PARENT_MESSAGE', targetId: sent.json().data.id } }));
  const notice = await prisma.academyNotice.create({ data: { userId: users.teacher.id, title: 'تذكير', body: 'الحصة', href: '/teacher/calendar' } });
  assert.equal((await call('PATCH', `${root}/notifications/${notice.id}/read`, keys.parent)).statusCode, 403);
  assert.equal((await call('PATCH', `${root}/notifications/${notice.id}/read`, keys.teacher)).statusCode, 200);
  assert.ok((await prisma.academyNotice.findUniqueOrThrow({ where: { id: notice.id } })).readAt);
  const draft = await call('POST', `${root}/progress-reports`, keys.teacher, { studentId: childId, courseId: course.id, title: 'تقرير التقدم', note: 'تقدم موثق' });
  assert.equal(draft.statusCode, 201, draft.body);
  assert.equal((await call('POST', `${root}/progress-reports`, 'otherTeacher', { studentId: childId, courseId: course.id, title: 'تقرير غير مصرح' })).statusCode, 404);
  assert.equal((await call('GET', `/api/parent/children/${childId}/progress-reports`, keys.parent)).json().data.length, 0);
  assert.equal((await call('PATCH', `${root}/progress-reports/${draft.json().data.id}`, keys.teacher, { publish: true })).statusCode, 200);
  assert.equal((await call('PATCH', `${root}/progress-reports/${draft.json().data.id}`, keys.teacher, { publish: true })).statusCode, 409);
  assert.equal((await call('GET', `/api/parent/children/${childId}/progress-reports`, keys.parent)).json().data.length, 1);
  assert.equal((await call('GET', `/api/parent/children/${childId}/monitoring`, keys.parent)).json().data.progressReports.length, 1);
  assert.equal((await call('GET', `/api/parent/children/${childId}/progress-reports`, keys.stranger)).statusCode, 404);
  const oldToken = actors[keys.teacher].token;
  const revoked = await call('POST', `${root}/security/end-other-sessions`, keys.teacher);
  assert.equal(revoked.statusCode, 200, revoked.body);
  assert.equal((await app.inject({ method: 'GET', url: `${root}/security`, headers: { authorization: `Bearer ${oldToken}` } })).statusCode, 401);
  assert.equal((await app.inject({ method: 'GET', url: `${root}/security`, headers: { authorization: `Bearer ${revoked.json().data.token}` } })).statusCode, 200);
  const authorization = `Bearer ${revoked.json().data.token}`;
  const origin = (await import('../apps/api/src/config')).config.CORS_ORIGIN[0];
  assert.equal((await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { authorization, origin } })).statusCode, 200);
  assert.equal((await app.inject({ method: 'GET', url: `${root}/security`, headers: { authorization } })).statusCode, 401);
});

test('Phase 8 Batch D teacher MFA enrollment, replay protection, and single-use recovery', async () => {
  const { createHmac } = await import('node:crypto');
  const bcrypt = (await import('bcryptjs')).default;
  const email = `mfa-${randomUUID()}@midad.test`;
  const password = 'TestingPassword2026!';
  const user = await prisma.user.create({ data: { email, name: 'معلمة', role: 'TEACHER', passwordHash: await bcrypt.hash(password, 4), teacherProfile: { create: { bio: '', qualifications: [], hourlyRate: 0 } } } });
  const login = await call('POST', '/api/auth/login', undefined, { email, password });
  assert.equal(login.statusCode, 200, login.body);
  assert.equal(login.json().data.mode, 'setup');
  const ticket = login.json().data.ticket;
  assert.equal((await app.inject({ method: 'GET', url: '/api/teacher/batch-d/notifications', headers: { authorization: `Bearer ${ticket}` } })).statusCode, 401);
  const send = (path: string, payload: any, bearer = ticket) => app.inject({ method: 'POST', url: `/api/auth/mfa/${path}`, remoteAddress, headers: { authorization: `Bearer ${bearer}` }, payload });
  const setup = await send('enroll', {});
  assert.equal(setup.statusCode, 200, setup.body);
  const secret = setup.json().data.secret;
  function codeAt(step: number) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0, value = 0; const bytes: number[] = [];
    for (const letter of secret) { value = (value << 5) | alphabet.indexOf(letter); bits += 5; if (bits >= 8) bytes.push((value >>> (bits -= 8)) & 255); }
    const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
    const hash = createHmac('sha1', Buffer.from(bytes)).update(counter).digest(); const offset = hash[19] & 15;
    return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
  }
  const code = codeAt(Math.floor(Date.now() / 30000));
  const confirmed = await send('confirm', { code });
  assert.equal(confirmed.statusCode, 200, confirmed.body);
  assert.equal(confirmed.json().recoveryCodes.length, 10);
  assert.equal((await send('confirm', { code })).statusCode, 409);
  const challenge = await call('POST', '/api/auth/login', undefined, { email, password });
  assert.equal(challenge.json().data.mode, 'challenge');
  const secondTicket = challenge.json().data.ticket;
  assert.equal((await send('verify', { code }, secondTicket)).statusCode, 401);
  const recovery = confirmed.json().recoveryCodes[0];
  const verified = await send('verify', { code: recovery }, secondTicket);
  assert.equal(verified.statusCode, 200, verified.body);
  assert.equal((await send('verify', { code: recovery }, secondTicket)).statusCode, 401);
  assert.equal((await app.inject({ method: 'GET', url: '/api/teacher/batch-d/security', headers: { authorization: `Bearer ${verified.json().data.token}` } })).statusCode, 200);
  assert.ok(await prisma.auditEvent.findFirst({ where: { actorId: user.id, action: 'TEACHER_MFA_RECOVERY_USED' } }));
  const origin = (await import('../apps/api/src/config')).config.CORS_ORIGIN[0];
  const browserLogin = await app.inject({ method: 'POST', url: '/api/auth/login', remoteAddress, headers: { origin, 'x-midad-client': 'browser' }, payload: { email, password, remember: false } });
  assert.equal(browserLogin.json().data.mode, 'challenge');
  const pendingCookie = String(browserLogin.headers['set-cookie']).split(';')[0];
  assert.equal((await app.inject({ method: 'GET', url: '/api/teacher/batch-d/security', headers: { cookie: pendingCookie } })).statusCode, 401);
  const browserVerified = await app.inject({ method: 'POST', url: '/api/auth/mfa/verify', remoteAddress, headers: { origin, cookie: pendingCookie, 'x-midad-client': 'browser' }, payload: { code: confirmed.json().recoveryCodes[1] } });
  assert.equal(browserVerified.statusCode, 200, browserVerified.body);
  assert.ok(browserVerified.headers['set-cookie']);
  assert.equal((await app.inject({ method: 'GET', url: '/api/teacher/batch-d/security', headers: { cookie: String(browserVerified.headers['set-cookie']).split(';')[0] } })).statusCode, 200);
  remoteAddress = '10.0.2.250';
  for (let i = 0; i < 5; i++) assert.equal((await send('verify', { code: '000000' }, secondTicket)).statusCode, 401);
  assert.equal((await send('verify', { code: '000000' }, secondTicket)).statusCode, 429);
  assert.equal((await call('GET', '/api/auth/me', 'parent')).statusCode, 200);
  assert.equal((await call('GET', '/api/auth/me', 'student')).statusCode, 200);
});

test('Phase 8 MFA rejects missing and noncanonical encryption keys', async () => {
  const { config, validateConfig, validStaffMfaKey } = await import('../apps/api/src/config');
  const original = config.STAFF_MFA_ENCRYPTION_KEY;
  try {
    for (const invalid of ['', 'short', Buffer.alloc(32, 1).toString('base64').replace(/=$/, '')]) {
      Object.assign(config, { STAFF_MFA_ENCRYPTION_KEY: invalid });
      assert.equal(validStaffMfaKey(invalid), false);
      assert.throws(() => validateConfig(), /STAFF_MFA_ENCRYPTION_KEY/);
    }
  } finally {
    Object.assign(config, { STAFF_MFA_ENCRYPTION_KEY: original });
  }
  assert.equal(validStaffMfaKey(original), true);
});

test('Phase 10 Batch A requires admin MFA and keeps account management audited', async () => {
  const noMfa = app.jwt.sign({ id: actors.admin.id, role: 'ADMIN', version: 0 });
  const bare = await app.inject({ method: 'GET', url: '/api/admin/batch-a/dashboard', headers: { authorization: `Bearer ${noMfa}` } });
  assert.equal(bare.statusCode, 401);
  assert.equal((await call('GET', '/api/admin/batch-a/people', 'parent')).statusCode, 403);
  assert.equal((await call('GET', '/api/admin/batch-a/dashboard', 'admin')).statusCode, 200);
  const exported = await call('GET', '/api/admin/batch-a/students/export', 'admin');
  assert.equal(exported.statusCode, 200, exported.body);
  assert.match(exported.headers['content-type'], /text\/csv/);
  assert.equal((await call('GET', '/api/admin/batch-a/students/export', 'parent')).statusCode, 403);
  const teacherProfile = await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: actors.teacher.id } });
  assert.equal((await call('GET', `/api/admin/batch-a/teachers/${teacherProfile.id}`, 'admin')).statusCode, 200);
  assert.equal((await call('GET', `/api/admin/batch-a/teachers/${teacherProfile.id}`, 'parent')).statusCode, 403);
  const studentProfile = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  assert.equal((await call('POST', `/api/admin/batch-a/students/${studentProfile.id}/notes`, 'parent', { text: 'Tamper' })).statusCode, 403);
  const note = await call('POST', `/api/admin/batch-a/students/${studentProfile.id}/notes`, 'admin', { text: 'Private admin review' });
  assert.equal(note.statusCode, 201, note.body);
  const notes = await call('GET', `/api/admin/batch-a/students/${studentProfile.id}/notes`, 'admin');
  assert.equal(notes.statusCode, 200, notes.body);
  assert.equal(notes.json().data[0].details.text, 'Private admin review');
  const email = `admin-parent-${randomUUID()}@midad.test`;
  const created = await call('POST', '/api/admin/batch-a/parents', 'admin', { name: 'Parent Batch A', email, password: 'TestingPassword2026!' });
  assert.equal(created.statusCode, 201, created.body);
  const parentId = created.json().data.id;
  assert.equal((await call('GET', '/api/admin/batch-a/people?role=PARENT&search=Parent%20Batch%20A', 'admin')).json().data.users.some((person: any) => person.id === parentId), true);
  assert.equal((await call('PATCH', `/api/admin/batch-a/users/${parentId}`, 'parent', { name: 'Tamper' })).statusCode, 403);
  const updated = await call('PATCH', `/api/admin/batch-a/users/${parentId}`, 'admin', { name: 'Updated Parent' });
  assert.equal(updated.statusCode, 200, updated.body);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: parentId } })).name, 'Updated Parent');
  assert.ok(await prisma.auditEvent.findFirst({ where: { actorId: actors.admin.id, action: 'ADMIN_PARENT_CREATED', targetId: parentId } }));
  assert.ok(await prisma.auditEvent.findFirst({ where: { actorId: actors.admin.id, action: 'ADMIN_USER_UPDATED', targetId: parentId } }));
  assert.equal((await call('PATCH', `/api/admin/batch-a/users/${actors.admin.id}`, 'admin', { email: 'unsafe@midad.test' })).statusCode, 409);
});

test('Phase 10 existing administrator can enroll in MFA and cannot use setup ticket for protected APIs', async () => {
  const bcrypt = (await import('bcryptjs')).default;
  const email = `admin-setup-${randomUUID()}@midad.test`;
  await prisma.user.create({ data: { email, name: 'New Administrator', role: 'ADMIN', passwordHash: await bcrypt.hash('TestingPassword2026!', 4) } });
  const login = await call('POST', '/api/auth/login', undefined, { email, password: 'TestingPassword2026!' });
  assert.equal(login.statusCode, 200, login.body);
  assert.equal(login.json().data.mode, 'setup');
  const ticket = login.json().data.ticket;
  assert.equal((await app.inject({ method: 'GET', url: '/api/admin/batch-a/security', headers: { authorization: `Bearer ${ticket}` } })).statusCode, 401);
  const setup = await app.inject({ method: 'POST', url: '/api/auth/mfa/enroll', headers: { authorization: `Bearer ${ticket}` }, payload: {} });
  assert.equal(setup.statusCode, 200);
  const { createHmac } = await import('node:crypto');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0, value = 0; const bytes: number[] = [];
  for (const letter of setup.json().data.secret) { value = (value << 5) | alphabet.indexOf(letter); bits += 5; if (bits >= 8) bytes.push((value >>> (bits -= 8)) & 255); }
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const code = String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
  const confirmed = await app.inject({ method: 'POST', url: '/api/auth/mfa/confirm', headers: { authorization: `Bearer ${ticket}` }, payload: { code } });
  assert.equal(confirmed.statusCode, 200, confirmed.body);
  assert.equal((await app.inject({ method: 'GET', url: '/api/admin/batch-a/security', headers: { authorization: `Bearer ${confirmed.json().data.token}` } })).statusCode, 200);
  const challenge = await call('POST', '/api/auth/login', undefined, { email, password: 'TestingPassword2026!' });
  assert.equal(challenge.json().data.mode, 'challenge');
  const recovery = confirmed.json().recoveryCodes[0];
  const verified = await app.inject({ method: 'POST', url: '/api/auth/mfa/verify', headers: { authorization: `Bearer ${challenge.json().data.ticket}` }, payload: { code: recovery } });
  assert.equal(verified.statusCode, 200, verified.body);
  assert.equal((await app.inject({ method: 'GET', url: '/api/admin/batch-a/security', headers: { authorization: `Bearer ${verified.json().data.token}` } })).statusCode, 200);
  assert.equal((await app.inject({ method: 'POST', url: '/api/auth/mfa/verify', headers: { authorization: `Bearer ${challenge.json().data.ticket}` }, payload: { code: recovery } })).statusCode, 401);
});

test('Phase 10 Batch B curriculum and content authoring require verified administration', async () => {
  const passwordHash = await (await import('bcryptjs')).default.hash('TestingPassword2026!', 4);
  const user = await prisma.user.create({data:{name:'batch admin',email:'batch-admin@midad.test',role:'ADMIN',passwordHash}});
  const {encryptSecret,newSecret}=await import('../apps/api/src/lib/staff-mfa');
  await prisma.staffMfa.create({data:{userId:user.id,encryptedSecret:encryptSecret(newSecret()),enabledAt:new Date()}});
  actors.batchAdmin={id:user.id,email:user.email,token:app.jwt.sign({id:user.id,email:user.email,role:'ADMIN',version:0,mfa:true})};
  const path = '/api/admin/batch-b';
  assert.equal((await call('GET', `${path}/overview`)).statusCode, 401);
  for (const role of ['student', 'parent', 'teacher'] as const)
    assert.equal((await call('GET', `${path}/overview`, role)).statusCode, 403);
  const forged = await app.inject({
    method: 'POST',
    url: `${path}/programs`,
    headers: {
      authorization: `Bearer ${app.jwt.sign({ id: actors.batchAdmin.id, email: actors.batchAdmin.email, role: 'ADMIN', version: 0, mfa: false })}`,
    },
    payload: { title: 'Test curriculum' },
  });
  assert.equal(forged.statusCode, 401);
  const created = await call('POST', `${path}/programs`, 'batchAdmin', {
    title: 'Verified curriculum',
    description: 'Controlled educational content',
    audience: 'ALL',
  });
  assert.equal(created.statusCode, 201, created.body);
  const programId = created.json().data.id;
  assert.equal(
    (await call('PATCH', `${path}/programs/${programId}`, 'batchAdmin', { status: 'PUBLISHED' }))
      .statusCode,
    409
  );
  const bad = await call('POST', `${path}/programs/${programId}/nodes`, 'batchAdmin', {
    kind: 'LESSON',
    title: 'Wrong parent',
    position: 0,
  });
  assert.equal(bad.statusCode, 400);
  const level = await call('POST', `${path}/programs/${programId}/nodes`, 'batchAdmin', {
    kind: 'LEVEL',
    title: 'Starter level',
    position: 0,
  });
  assert.equal(level.statusCode, 201, level.body);
  const unit = await call('POST', `${path}/programs/${programId}/nodes`, 'batchAdmin', {
    kind: 'UNIT',
    title: 'Starter unit',
    parentId: level.json().data.id,
    position: 0,
  });
  assert.equal(unit.statusCode, 201, unit.body);
  assert.equal((await call('POST', `${path}/assets`, 'batchAdmin', { title: 'Unsafe link', type: 'PDF', url: 'javascript:alert(1)', approved: true })).statusCode, 400);
  const asset = await call('POST', `${path}/assets`, 'batchAdmin', {
    title: 'Approved worksheet',
    type: 'PDF',
    url: 'https://example.com/worksheet.pdf',
    approved: true,
  });
  assert.equal(asset.statusCode, 201, asset.body);
  const lesson = await call('POST', `${path}/programs/${programId}/nodes`, 'batchAdmin', {
    kind: 'LESSON',
    title: 'Foundations lesson',
    parentId: unit.json().data.id,
    position: 0,
    assetIds: [asset.json().data.id],
  });
  assert.equal(lesson.statusCode, 201, lesson.body);
  const nextLesson = await call('POST', `${path}/programs/${programId}/nodes`, 'batchAdmin', {kind:'LESSON',title:'Second controlled lesson',parentId:unit.json().data.id,position:1});
  assert.equal(nextLesson.statusCode,201,nextLesson.body);
  assert.equal((await call('PATCH',`${path}/nodes/${nextLesson.json().data.id}`,'batchAdmin',{position:0})).statusCode,200);
  const ordered=(await call('GET',`${path}/overview`,'admin')).json().data.programs.find((row:{id:string})=>row.id===programId).nodes.filter((row:{kind:string})=>row.kind==='LESSON');
  assert.equal(ordered[0].id,nextLesson.json().data.id);
  assert.equal(
    (await call('PATCH', `${path}/programs/${programId}`, 'batchAdmin', { status: 'PUBLISHED' }))
      .statusCode,
    200
  );
  const teacher = await prisma.teacherProfile.findUniqueOrThrow({
    where: { userId: actors.teacher.id },
  });
  const course = await call('POST', '/api/admin/courses', 'batchAdmin', {
    title: 'Unpublished Batch B course',
    description: 'Controlled course draft',
    teacherId: teacher.id,
    ageGroup: '8–10',
    month: new Date(Date.now() + 86400000).toISOString().slice(0, 7),
    price: 0,
    maxStudents: 10,
    curriculumId: programId,
    publicationStatus: 'DRAFT',
  });
  assert.equal(course.statusCode, 201, course.body);
  const catalog = await call('GET', '/api/courses/catalog');
  assert.equal(catalog.statusCode, 200);
  assert.ok(!catalog.json().data.some((row: { id: string }) => row.id === course.json().data.id));
  const attached = await call('POST', `${path}/courses/${course.json().data.id}/content`, 'batchAdmin', {
    assetId: asset.json().data.id,
    order: 0,
  });
  assert.equal(attached.statusCode, 201, attached.body);
  const repeated=await call('POST',`${path}/courses/${course.json().data.id}/content`,'batchAdmin',{assetId:asset.json().data.id,order:0});
  assert.equal(repeated.json().data.id,attached.json().data.id);
  assert.equal((await call('PATCH',`${path}/assets/${asset.json().data.id}`,'batchAdmin',{approved:false})).statusCode,409);
  const unapproved=await call('POST',`${path}/assets`,'batchAdmin',{title:'Unapproved worksheet',type:'PDF',url:'https://example.com/draft.pdf'});
  assert.equal(unapproved.statusCode,201,unapproved.body);
  assert.equal((await call('POST',`${path}/courses/${course.json().data.id}/content`,'batchAdmin',{assetId:unapproved.json().data.id,order:1})).statusCode,404);
  assert.equal(
    (
      await call('PATCH', '/api/admin/courses/' + course.json().data.id, 'batchAdmin', {
        publicationStatus: 'PUBLISHED',
      })
    ).statusCode,
    200
  );
  assert.ok(
    (await call('GET', '/api/courses/catalog'))
      .json()
      .data.some((row: { id: string }) => row.id === course.json().data.id)
  );
  const auditRows = await prisma.auditEvent.findMany({
    where: { targetId: { in: [programId, asset.json().data.id, course.json().data.id] } },
  });
  assert.ok(auditRows.some((row: { action: string }) => row.action === 'CURRICULUM_CREATED'));
  assert.ok(auditRows.some((row: { action: string }) => row.action === 'ADMIN_COURSE_CREATED'));
});

test('Phase 10 Batch B placement rubric rejects invented weights and audits publication', async () => {
  const path = '/api/admin/batch-b/rubrics';
  const body = {
    title: 'Controlled placement rubric',
    skills: [
      { key: 'reading', label: 'Reading', options: ['Beginning', 'Confident'], weight: 70 },
      { key: 'writing', label: 'Writing', options: ['Beginning', 'Confident'], weight: 30 },
    ],
    levels: [
      { name: 'Level A', minimum: 0 },
      { name: 'Level B', minimum: 75 },
    ],
  };
  assert.equal((await call('POST', path, 'parent', body)).statusCode, 403);
  assert.equal(
    (
      await call('POST', path, 'batchAdmin', {
        ...body,
        skills: [
          { key: 'reading', label: 'Reading', options: ['Beginning', 'Confident'], weight: 10 },
        ],
      })
    ).statusCode,
    400
  );
  const saved = await call('POST', path, 'batchAdmin', body);
  assert.equal(saved.statusCode, 201, saved.body);
  assert.equal(saved.json().data.active, false);
  assert.deepEqual(saved.json().data.levels, ['Level A', 'Level B']);
  assert.equal(
    (await call('PATCH', `${path}/${saved.json().data.id}`, 'batchAdmin', { active: true })).statusCode,
    200
  );
  assert.equal(
    (await call('PATCH', `${path}/${saved.json().data.id}`, 'teacher', { active: false }))
      .statusCode,
    403
  );
});

test('Phase 10 Batch B substitute teachers require admin MFA and a conflict-free scheduled session', async () => {
  const teacher=await prisma.teacherProfile.findUniqueOrThrow({where:{userId:actors.teacher.id}});
  const substitute=await prisma.teacherProfile.findUniqueOrThrow({where:{userId:actors.otherTeacher.id}});
  const course=await prisma.course.findFirstOrThrow({where:{teacherId:teacher.id}});
  const time=new Date(Date.now()+10*86400000);
  const session=await prisma.classSession.create({data:{courseId:course.id,teacherId:teacher.id,title:'Admin substitute check',scheduledAt:time,durationMinutes:45}});
  const path=`/api/admin/batch-b/sessions/${session.id}/teacher`;
  assert.equal((await call('PATCH',path,'teacher',{teacherId:substitute.id,reason:'Approved substitute'})).statusCode,403);
  const overlapping=await prisma.classSession.create({data:{courseId:course.id,teacherId:substitute.id,title:'Existing substitute class',scheduledAt:time,durationMinutes:45}});
  assert.equal((await call('PATCH',path,'batchAdmin',{teacherId:substitute.id,reason:'Approved substitute'})).statusCode,409);
  await prisma.classSession.update({where:{id:overlapping.id},data:{status:'CANCELLED'}});
  assert.equal((await call('PATCH',path,'batchAdmin',{teacherId:substitute.id,reason:'Approved substitute'})).statusCode,200);
  assert.equal((await prisma.classSession.findUniqueOrThrow({where:{id:session.id}})).teacherId,substitute.id);
  assert.equal(await prisma.auditEvent.count({where:{targetId:session.id,action:'CLASSROOM_TEACHER_REASSIGNED'}}),1);
});

test('Phase 10 Batch C admin game, challenge and reward configuration require verified MFA', async () => {
  const passwordHash = await (await import('bcryptjs')).default.hash('TestingPassword2026!', 4);
  const user = await prisma.user.create({ data: { name: 'Batch C Administrator', email: `batch-c-${randomUUID()}@midad.test`, role: 'ADMIN', passwordHash } });
  const { encryptSecret, newSecret } = await import('../apps/api/src/lib/staff-mfa');
  await prisma.staffMfa.create({ data: { userId: user.id, encryptedSecret: encryptSecret(newSecret()), enabledAt: new Date() } });
  actors.batchCAdmin = { id: user.id, email: user.email, token: app.jwt.sign({ id: user.id, email: user.email, role: 'ADMIN', version: 0, mfa: true }) };
  const overview = '/api/admin/batch-c/overview';
  assert.equal((await call('GET', overview)).statusCode, 401);
  assert.equal((await call('GET', overview, 'parent')).statusCode, 403);
  assert.equal((await call('GET', overview, 'teacher')).statusCode, 403);
  const withoutMfa = app.jwt.sign({ id: actors.batchCAdmin.id, email: actors.batchCAdmin.email, role: 'ADMIN', version: 0, mfa: false });
  assert.equal((await app.inject({ method: 'GET', url: overview, headers: { authorization: `Bearer ${withoutMfa}` } })).statusCode, 401);
  assert.equal((await call('GET', overview, 'batchCAdmin')).statusCode, 200);

  const createdCourse = await createCourse({ title: `Batch C ${randomUUID()}`, description: 'Configured game access test course', price: 0 });
  assert.equal(createdCourse.statusCode, 201, createdCourse.body);
  const course = await prisma.course.findUniqueOrThrow({ where: { id: createdCourse.json().data.id } });
  const world = await call('POST', '/api/game-city/worlds', 'batchCAdmin', { slug: `test-${randomUUID()}`, title: 'Configured test world', description: 'Authorization fixture', allowedLevels: [course.level], courseIds: [course.id] });
  assert.equal(world.statusCode, 201, world.body);
  const worldId = world.json().data.id;
  assert.equal((await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'parent')).statusCode, 403);
  assert.equal((await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'batchCAdmin')).statusCode, 200);

  const game = await call('POST', '/api/game-city/games', 'batchCAdmin', { worldId, type: 'LETTER_RECOGNITION', title: 'Verified authored game', description: 'A game with configured content', instructions: 'Choose the letter', imageUrl: null, difficulty: null, instructionAudioUrl: null });
  assert.equal(game.statusCode, 201, game.body);
  const gameId = game.json().data.id;
  assert.equal((await call('GET', `/api/admin/batch-c/games/${gameId}`, 'student')).statusCode, 403);
  const version = await call('POST', `/api/game-city/games/${gameId}/versions`, 'batchCAdmin', { content: { type: 'LETTER_RECOGNITION', items: [{ id: 'q1', prompt: 'Which letter?', points: 1, options: [{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }], answerId: 'a' }] }, reward: { xp: 0, coins: 0, coursePoints: 0 } });
  assert.equal(version.statusCode, 201, version.body);
  await reviewGame(gameId, 1, 'batchCAdmin');
  assert.equal((await call('POST', `/api/game-city/games/${gameId}/versions/1/publish`, 'batchCAdmin')).statusCode, 200);
  const fallbackVersion = await call('POST', `/api/game-city/games/${gameId}/versions`, 'batchCAdmin', { content: { type: 'LETTER_RECOGNITION', items: [{ id: 'q1', prompt: 'Which letter?', points: 1, options: [{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }], answerId: 'a' }] } });
  assert.equal(fallbackVersion.statusCode,201,fallbackVersion.body);
  const versions=await prisma.educationalGameVersion.findMany({where:{gameId},orderBy:{version:'asc'},select:{rewardXp:true,rewardCoins:true,rewardCoursePoints:true}});
  assert.deepEqual(versions,[{rewardXp:0,rewardCoins:0,rewardCoursePoints:0},{rewardXp:null,rewardCoins:null,rewardCoursePoints:null}]);
  const rule = await call('PUT', '/api/student-experience/reward-rules/game_complete', 'batchCAdmin', { xp: 0, coins: 0, coursePoints: 0, enabled: false });
  assert.equal(rule.statusCode, 200, rule.body);

  await call('PUT', '/api/game-city/settings', 'batchCAdmin', { timeZone: 'Etc/UTC' });
  const now = Date.now();
  const challenge = await call('POST', '/api/game-city/challenges', 'batchCAdmin', { title: 'Configured challenge', description: 'Controlled test challenge', cadence: 'DAILY', metric: 'GAMES_COMPLETED', target: 3, rewardRuleEvent: null, worldId, activeFrom: new Date(now - 60_000).toISOString(), activeUntil: new Date(now + 86_400_000).toISOString() });
  assert.equal(challenge.statusCode, 201, challenge.body);
  const challengeId = challenge.json().data.id;
  assert.equal((await call('PUT', `/api/admin/batch-c/challenges/${challengeId}`, 'teacher', { title: 'Tamper' })).statusCode, 403);
  const updated = await call('PUT', `/api/admin/batch-c/challenges/${challengeId}`, 'batchCAdmin', { title: 'Updated challenge', description: 'Controlled test challenge', cadence: 'DAILY', metric: 'GAMES_COMPLETED', target: 4, rewardRuleEvent: null, worldId, activeFrom: new Date(now - 60_000).toISOString(), activeUntil: new Date(now + 86_400_000).toISOString() });
  assert.equal(updated.statusCode, 200, updated.body);
  assert.equal((await call('POST', `/api/game-city/challenges/${challengeId}/publish`, 'batchCAdmin')).statusCode, 200);
  assert.equal((await call('PUT', `/api/admin/batch-c/challenges/${challengeId}`, 'batchCAdmin', { title: 'Illegal' })).statusCode, 400);
  assert.equal((await call('POST', `/api/admin/batch-c/challenges/${challengeId}/unpublish`, 'batchCAdmin')).statusCode, 200);
  assert.ok(await prisma.auditEvent.findFirst({ where: { actorId: actors.batchCAdmin.id, action: 'CHALLENGE_UNPUBLISHED', targetId: challengeId } }));
  assert.equal((await call('POST', `/api/admin/batch-c/games/${gameId}/unpublish`, 'parent')).statusCode, 403);
  assert.equal((await call('POST', `/api/admin/batch-c/games/${gameId}/unpublish`, 'batchCAdmin')).statusCode, 200);
  assert.equal((await call('POST', `/api/admin/batch-c/worlds/${worldId}/unpublish`, 'batchCAdmin')).statusCode, 200);
  assert.ok(await prisma.auditEvent.findFirst({ where: { actorId: actors.batchCAdmin.id, action: 'GAME_WORLD_UNPUBLISHED', targetId: worldId } }));
  const fakeAudioCard = await call('POST', '/api/reward-collection/admin/cards', 'batchCAdmin', {
    name: 'Controlled collectible', category: 'Letters', rarity: 'Common', description: 'Educational example',
    imageUrl: 'https://example.com/card.png', audioUrl: 'https://example.com/unverified.wav',
    audioVerified: true, published: false, storeItemId: null,
  });
  assert.equal(fakeAudioCard.statusCode, 400);
});

test('Phase 10 Batch D finance is MFA protected, verified, and coupon settings are audited', async () => {
  const path = '/api/admin/batch-d/overview';
  assert.equal((await call('GET', path)).statusCode, 401);
  assert.equal((await call('GET', path, 'parent')).statusCode, 403);
  assert.equal((await call('GET', path, 'teacher')).statusCode, 403);
  const admin = actors.batchCAdmin;
  const noMfa = app.jwt.sign({ id: admin.id, email: admin.email, role: 'ADMIN', version: 0, mfa: false });
  assert.equal((await app.inject({ method: 'GET', url: path, headers: { authorization: `Bearer ${noMfa}` } })).statusCode, 401);
  const overview = await call('GET', path, 'batchCAdmin');
  assert.equal(overview.statusCode, 200, overview.body);
  const data = overview.json().data;
  const recomputed: Record<string, number> = {};
  for (const row of data.verified) recomputed[row.currency] = (recomputed[row.currency] || 0) + row.amount;
  assert.deepEqual(data.totals, recomputed);
  const coupon = { code: `TEST_${randomUUID().replace(/-/g, '').slice(0, 12)}`.toUpperCase(), description: 'Controlled offer', kind: 'PERCENT', value: 15, currency: null, courseId: null, startsAt: null, endsAt: null, maxRedemptions: 5, published: false };
  assert.equal((await call('POST', '/api/admin/batch-d/coupons', 'parent', coupon)).statusCode, 403);
  assert.equal((await call('POST', '/api/admin/batch-d/coupons', 'batchCAdmin', { ...coupon, value: 101 })).statusCode, 400);
  const created = await call('POST', '/api/admin/batch-d/coupons', 'batchCAdmin', coupon);
  assert.equal(created.statusCode, 201, created.body);
  const id = created.json().data.id;
  assert.equal((await call('PUT', `/api/admin/batch-d/coupons/${id}`, 'batchCAdmin', { ...coupon, published: true })).statusCode, 200);
  assert.equal((await prisma.auditEvent.count({ where: { targetId: id, action: { in: ['COUPON_CREATED', 'COUPON_UPDATED'] } } })), 2);
  assert.equal((await call('GET', '/api/admin/batch-d/invoices/nonexistent/download', 'parent')).statusCode, 403);
  assert.equal((await call('GET', '/api/admin/batch-d/invoices/nonexistent/download', 'batchCAdmin')).statusCode, 404);
});

test('Phase 10 Batch E enforces MFA, idempotent in-app publishing, and audited settings', async () => {
  const path = '/api/admin/batch-e/overview';
  assert.equal((await call('GET', path)).statusCode, 401);
  assert.equal((await call('GET', path, 'parent')).statusCode, 403);
  const admin = actors.batchCAdmin;
  const noMfa = app.jwt.sign({ id: admin.id, email: admin.email, role: 'ADMIN', version: 0, mfa: false });
  assert.equal((await app.inject({ method: 'GET', url: path, headers: { authorization: `Bearer ${noMfa}` } })).statusCode, 401);
  const overview = await call('GET', path, 'batchCAdmin');
  assert.equal(overview.statusCode, 200, overview.body);
  assert.equal(overview.json().data.metrics.completedSessions, await prisma.classSession.count({ where: { status: 'COMPLETED' } }));
  const title = `Local notice ${randomUUID()}`;
  const draft = await call('POST', '/api/admin/batch-e/announcements', 'batchCAdmin', { audience: 'TEACHERS', title, body: 'This notice stays inside the isolated test database.', href: '/teacher/notifications' });
  assert.equal(draft.statusCode, 201, draft.body);
  const id = draft.json().data.id;
  assert.equal((await call('POST', `/api/admin/batch-e/announcements/${id}/publish`, 'parent')).statusCode, 403);
  const first = await call('POST', `/api/admin/batch-e/announcements/${id}/publish`, 'batchCAdmin');
  assert.equal(first.statusCode, 200, first.body);
  assert.equal((await call('POST', `/api/admin/batch-e/announcements/${id}/publish`, 'batchCAdmin')).statusCode, 200);
  assert.equal(await prisma.academyNotice.count({ where: { title } }), first.json().data.recipientCount);
  assert.equal(await prisma.auditEvent.count({ where: { targetId: id, action: 'ADMIN_ANNOUNCEMENT_PUBLISHED' } }), 1);
  const template = { key: `LOCAL_${randomUUID().replace(/-/g,'').slice(0,12)}`.toUpperCase(), title: 'Local template', body: 'Used for an isolated in-app test only.', channel: 'IN_APP', active: false };
  assert.equal((await call('POST', '/api/admin/batch-e/templates', 'parent', template)).statusCode, 403);
  assert.equal((await call('POST', '/api/admin/batch-e/templates', 'batchCAdmin', { ...template, channel: 'WHATSAPP' })).statusCode, 400);
  assert.equal((await call('POST', '/api/admin/batch-e/templates', 'batchCAdmin', template)).statusCode, 201);
  const version = overview.json().data.settings.version;
  const settings = { nameArabic: 'أكاديمية مداد لتعليم العربية', timeZone: 'Asia/Riyadh', defaultLanguage: 'en', version };
  assert.equal((await call('PUT', '/api/admin/batch-e/settings', 'parent', settings)).statusCode, 403);
  assert.equal((await call('PUT', '/api/admin/batch-e/settings', 'batchCAdmin', { ...settings, timeZone: 'Invalid/Zone' })).statusCode, 400);
  assert.equal((await call('PUT', '/api/admin/batch-e/settings', 'batchCAdmin', settings)).statusCode, 200);
  assert.deepEqual((await call('GET', '/api/system/status')).json().data, { maintenance: false, defaultLanguage: 'en' });
  assert.equal((await call('PUT', '/api/admin/batch-e/settings', 'batchCAdmin', settings)).statusCode, 409);
  assert.ok(await prisma.auditEvent.findFirst({ where: { action: 'ADMIN_ACADEMY_SETTINGS_UPDATED', actorId: admin.id } }));
});

test('Phase 10 stabilization suspends accounts, revokes device sessions and audits teacher replacement', async () => {
  const passwordHash = await (await import('bcryptjs')).default.hash('TestingPassword2026!', 4);
  const adminUserFixture = await prisma.user.create({ data: { name: 'Stabilization Administrator', email: `stabilization-${randomUUID()}@midad.test`, role: 'ADMIN', passwordHash } });
  const { encryptSecret, newSecret } = await import('../apps/api/src/lib/staff-mfa');
  await prisma.staffMfa.create({ data: { userId: adminUserFixture.id, encryptedSecret: encryptSecret(newSecret()), enabledAt: new Date() } });
  actors.batchCAdmin = { id: adminUserFixture.id, email: adminUserFixture.email, token: app.jwt.sign({ id: adminUserFixture.id, email: adminUserFixture.email, role: 'ADMIN', version: 0, mfa: true }) };
  const admin = actors.batchCAdmin;
  const email = `suspend-${randomUUID()}@midad.test`;
  const password = 'SuspensionTest2026!';
  const created = await call('POST', '/api/admin/batch-a/parents', 'batchCAdmin', { name: 'Suspension Parent', email, password });
  assert.equal(created.statusCode, 201, created.body);
  const parentId = created.json().data.id;
  const login = await call('POST', '/api/auth/login', undefined, { email, password });
  assert.equal(login.statusCode, 200, login.body);
  const parentToken = login.json().data.token;
  const decoded = app.jwt.verify<{ sessionId: string }>(parentToken);
  assert.ok(decoded.sessionId);
  assert.equal((await app.inject({ method: 'GET', url: '/api/auth/me', headers: { authorization: `Bearer ${parentToken}` } })).statusCode, 200);
  const status = `/api/admin/batch-a/users/${parentId}/status`;
  assert.equal((await call('PATCH', status, 'parent', { suspended: true, reason: 'Administrative account review' })).statusCode, 403);
  assert.equal((await call('PATCH', `/api/admin/batch-a/users/${admin.id}/status`, 'batchCAdmin', { suspended: true, reason: 'Unsafe self suspension' })).statusCode, 409);
  assert.equal((await call('PATCH', status, 'batchCAdmin', { suspended: true, reason: 'Administrative account review' })).statusCode, 200);
  assert.equal((await call('POST', '/api/auth/login', undefined, { email, password })).statusCode, 403);
  assert.equal((await app.inject({ method: 'GET', url: '/api/auth/me', headers: { authorization: `Bearer ${parentToken}` } })).statusCode, 401);
  assert.equal((await call('PATCH', status, 'batchCAdmin', { suspended: false, reason: 'Review complete and verified' })).statusCode, 200);
  assert.equal((await call('POST', '/api/auth/login', undefined, { email, password })).statusCode, 200);
  assert.equal(await prisma.auditEvent.count({ where: { targetId: parentId, action: { in: ['ADMIN_USER_SUSPENDED', 'ADMIN_USER_RESTORED'] } } }), 2);

  const adminUser = await prisma.user.findUniqueOrThrow({ where: { id: admin.id } });
  const session = await prisma.userSession.create({ data: { userId: admin.id, tokenVersion: adminUser.tokenVersion, userAgent: 'Local test device', expiresAt: new Date(Date.now() + 86400000) } });
  const trackedToken = app.jwt.sign({ id: admin.id, email: admin.email, role: 'ADMIN', version: adminUser.tokenVersion, mfa: true, sessionId: session.id });
  assert.equal((await app.inject({ method: 'GET', url: '/api/admin/batch-a/security', headers: { authorization: `Bearer ${trackedToken}` } })).statusCode, 200);
  assert.equal((await call('POST', `/api/admin/batch-a/security/sessions/${session.id}/revoke`, 'batchCAdmin')).statusCode, 200);
  assert.equal((await app.inject({ method: 'GET', url: '/api/admin/batch-a/security', headers: { authorization: `Bearer ${trackedToken}` } })).statusCode, 401);
  assert.equal((await call('POST', `/api/admin/batch-a/security/sessions/${decoded.sessionId}/revoke`, 'batchCAdmin')).statusCode, 404);

  const teacher = await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: actors.teacher.id } });
  const replacement = await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: actors.otherTeacher.id } });
  const course = await createCourse({ title: `Replacement ${randomUUID()}`, description: 'Controlled teacher replacement course', price: 0 });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  assert.equal((await prisma.course.findUniqueOrThrow({ where: { id: courseId } })).teacherId, teacher.id);
  assert.equal((await call('PATCH', `/api/admin/courses/${courseId}`, 'parent', { teacherId: replacement.id })).statusCode, 403);
  assert.equal((await call('PATCH', `/api/admin/courses/${courseId}`, 'batchCAdmin', { teacherId: replacement.id })).statusCode, 200);
  assert.equal((await prisma.course.findUniqueOrThrow({ where: { id: courseId } })).teacherId, replacement.id);
  assert.equal(await prisma.auditEvent.count({ where: { targetId: courseId, action: 'ADMIN_COURSE_TEACHER_REASSIGNED' } }), 1);
});

test('maintenance is default off, blocks protected roles, and remains recoverable by MFA-verified admins', async () => {
  const status = '/api/system/status';
  const settings = '/api/admin/batch-e/maintenance';
  const password = 'MaintenanceTest2026!';
  const admin = await prisma.user.create({ data: { name: 'Maintenance administrator', email: `maintenance-${randomUUID()}@midad.test`, role: 'ADMIN', passwordHash: await (await import('bcryptjs')).default.hash(password, 4) } });
  const { encryptSecret, newSecret } = await import('../apps/api/src/lib/staff-mfa');
  await prisma.staffMfa.create({ data: { userId: admin.id, encryptedSecret: encryptSecret(newSecret()), enabledAt: new Date() } });
  actors.maintenanceAdmin = { id: admin.id, email: admin.email, token: app.jwt.sign({ id: admin.id, email: admin.email, role: 'ADMIN', version: admin.tokenVersion, mfa: true }) };
  const original = await prisma.academySettings.findUnique({ where: { id: 'academy' } });
  assert.equal((await call('GET', status)).json().data.maintenance, false);
  try {
    let result = await call('PUT', settings, 'maintenanceAdmin', { enabled: true, version: original?.version ?? 0 });
    assert.equal(result.statusCode, 200, result.body);
    assert.equal((await call('GET', status)).json().data.maintenance, true);
    for (const role of ['student', 'parent', 'teacher']) {
      result = await call('GET', '/api/students/me', role);
      assert.equal(result.statusCode, 503, `${role}: ${result.body}`);
      assert.equal(result.json().code, 'MAINTENANCE_MODE');
    }
    assert.equal((await call('GET', '/api/health')).statusCode, 200);
    assert.equal((await call('GET', '/api/courses/browse', 'student')).statusCode, 503);
    assert.equal((await call('GET', '/api/courses/catalog')).statusCode, 200);
    assert.equal((await call('POST', '/api/auth/login', undefined, { email: admin.email, password })).statusCode, 200);
    assert.notEqual((await call('POST', '/api/auth/reset-password', undefined, { token: '0'.repeat(64), password: 'NewPassword2026!' })).statusCode, 503);
    const unverified = app.jwt.sign({ id: admin.id, role: 'ADMIN', version: admin.tokenVersion });
    result = await app.inject({ method: 'GET', url: '/api/admin/batch-e/overview', headers: { authorization: `Bearer ${unverified}` } });
    assert.notEqual(result.statusCode, 200);
    assert.equal((await call('PUT', settings, 'parent', { enabled: false, version: original?.version ?? 0 })).statusCode, 503);
    assert.equal((await call('GET', '/api/admin/batch-e/overview', 'maintenanceAdmin')).statusCode, 200);
    const version = (await prisma.academySettings.findUniqueOrThrow({ where: { id: 'academy' } })).version;
    result = await call('PUT', settings, 'maintenanceAdmin', { enabled: false, version });
    assert.equal(result.statusCode, 200, result.body);
    assert.equal((await call('GET', status)).json().data.maintenance, false);
    assert.equal((await call('GET', '/api/students/me', 'student')).statusCode, 200);
    assert.equal(await prisma.auditEvent.count({ where: { action: { in: ['ADMIN_MAINTENANCE_ENABLED', 'ADMIN_MAINTENANCE_DISABLED'] } } }), 2);
  } finally {
    const current = await prisma.academySettings.findUnique({ where: { id: 'academy' } });
    if (current?.maintenanceEnabled) await prisma.academySettings.update({ where: { id: 'academy' }, data: { maintenanceEnabled: false } });
  }
});
test('Phase C binds homework to one verified attempt and scoped reports', async () => {
  await freshStudentExperienceActors();
  const course = await createCourse({ title: 'Batch D Game Course', description: 'Game course', price: 0 });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } });
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: actors.parent.id } });
  await prisma.studentProfile.update({ where: { id: student.id }, data: { parentId: parent.id } });
  const worldResponse = await call('POST', '/api/game-city/worlds', 'admin', { slug: `batch-d-${randomUUID()}`, title: 'عالم الحروف', description: 'الألعاب', allowedLevels: ['beginner'], courseIds: [courseId] });
  const worldId = worldResponse.json().data.id;
  await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'admin');
  const gameResponse = await call('POST', '/api/game-city/games', 'admin', { worldId, type: 'LETTER_RECOGNITION', title: 'لعبة الحروف', description: 'اختر الحرف', instructions: 'اختر الإجابة' });
  const gameId = gameResponse.json().data.id;
  await call('POST', `/api/game-city/games/${gameId}/versions`, 'admin', { content: { type: 'LETTER_RECOGNITION', items: [{ id: 'letter', prompt: 'ب', points: 4, options: [{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }], answerId: 'b' }] }, reward: { xp: 9, coins: 2, coursePoints: 3 } });
  await reviewGame(gameId);
  await call('POST', `/api/game-city/games/${gameId}/versions/1/publish`, 'admin');
  assert.equal((await call('POST', `/api/game-city/games/${gameId}/attempts`, 'student', {})).statusCode, 403);
  await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
  const session = await fixtureSession(courseId, 'Homework');
  const base = '/api/game-city/homework';
  const assign = '/api/teacher/batch-b/sessions/' + session.id + '/games';
  const body = { gameId, mode: 'HOMEWORK', studentId: student.id };
  assert.equal((await call('POST', assign, 'otherTeacher', body)).statusCode, 404);
  const assigned = await call('POST', assign, 'teacher', body);
  assert.equal(assigned.statusCode, 201, assigned.body);
  const list = await call('GET', base, 'student');
  assert.equal(list.statusCode, 200, list.body);
  const [{ assignmentId, status }] = list.json().data;
  assert.equal(status, 'PENDING');
  assert.deepEqual((await call('GET', base, 'otherTeacher')).json().data, []);
  assert.deepEqual((await call('GET', base, 'outsider')).json().data, []);
  const start = (id: string) => call('POST', '/api/game-city/games/' + gameId + '/attempts', 'student', { assignmentId: id });
  assert.equal((await start(session.id)).statusCode, 404);
  const practice = await call('POST', '/api/game-city/games/' + gameId + '/attempts', 'student', {});
  assert.equal(practice.statusCode, 201);
  await prisma.parentChildControl.create({ data: { studentId: student.id, dailyGameMinutes: 1 } });
  await prisma.studentGameTimeInterval.updateMany({
    where: { attemptId: practice.json().data.attemptId },
    data: { startedAt: new Date(Date.now() - 120_000), endedAt: new Date() },
  });
  const pending = (await call('GET', base, 'student')).json().data[0];
  assert.equal(pending.attemptId, null);
  assert.equal(pending.status, 'PENDING');
  assert.equal((await call('POST', '/api/game-city/games/' + gameId + '/attempts', 'student', {})).statusCode, 403);
  const first = await start(assignmentId);
  assert.equal(first.statusCode, 201, first.body);
  const { attemptId, content } = first.json().data;
  const path = '/api/game-city/attempts/' + attemptId;
  assert.equal((await call('POST', path + '/complete', 'student', {})).statusCode, 409);
  assert.equal((await call('POST', path + '/pause', 'student', {})).statusCode, 200);
  const paused = (await start(assignmentId)).json().data;
  assert.equal(paused.attemptId, attemptId);
  assert.ok(paused.pausedAt);
  assert.equal((await call('POST', path + '/resume', 'outsider', {})).statusCode, 404);
  assert.equal((await call('POST', path + '/resume', 'student', {})).statusCode, 200);
  const response = content.items[0].options.find((o: {label:string}) => o.label === 'ب').token;
  assert.equal((await call('POST', path + '/answers', 'student', {itemId:'letter', response, score:999})).statusCode, 400);
  assert.equal((await call('POST', path + '/answers', 'student', {itemId:'letter', response})).statusCode, 200);
  assert.equal((await call('POST', path + '/complete', 'student', {score:999})).statusCode, 400);
  assert.equal((await call('POST', path + '/complete', 'student', {})).json().data.earned.xp, 9);
  assert.equal((await call('POST', path + '/complete', 'student', {})).json().data.earned.xp, 0);
  assert.equal((await start(assignmentId)).json().data.attemptId, attemptId);
  assert.equal(await prisma.studentGameTimeInterval.count({ where: { attemptId } }), 0);
  for (const role of ['student','parent','teacher']) {
    const report = await call('GET', base + '?studentId=' + student.id, role);
    const [row] = report.json().data;
    assert.equal(row.assignmentId, assignmentId);
    assert.equal(row.result.score, 4);
    assert.equal(row.result.maxScore, 4);
    assert.ok(row.result.completedAt);
  }
  const earned=()=>Promise.all([
    prisma.studentCosmeticOwnership.count({where:{studentId:student.id}}),
    prisma.studentRewardEvent.count({where:{studentId:student.id}}),
    prisma.achievement.count({where:{studentId:student.id}}),
  ]);
  const beforeExpiration=await earned();
  await prisma.course.update({where:{id:courseId},data:{subscriptionEndsAt:new Date()}});
  assert.equal((await start(assignmentId)).statusCode,403);
  assert.equal((await call('POST',path+'/resume','student',{})).statusCode,404);
  assert.equal((await call('GET',base+'?studentId='+student.id,'student')).json().data[0].result.score,4);
  assert.deepEqual(await earned(),beforeExpiration);
  await prisma.course.update({where:{id:courseId},data:{subscriptionEndsAt:null}});
  await prisma.studentProfile.update({where:{id:student.id},data:{parentId:null}});
  assert.deepEqual((await call('GET',base+'?studentId='+student.id,'parent')).json().data,[]);
  await prisma.educationalGameWorld.update({where:{id:worldId},data:{publishedAt:null}});
  assert.equal((await call('GET', path, 'student')).statusCode,404);
});

test('E4 quoted discounts, serialized limits, sibling ownership, payment expiry and immutable consumption',async()=>{
 const admin='financeAdmin';
 const parent=await prisma.parentProfile.findUniqueOrThrow({where:{userId:actors.parent.id}});
 const teacher=await prisma.teacherProfile.findUniqueOrThrow({where:{userId:actors.teacher.id}});
 const make=async(price=10.05,currency='USD')=>prisma.course.create({data:{teacherId:teacher.id,title:'Discount test',description:'Local test',level:'beginner',ageGroup:'8',month:new Date(Date.now()+86400000*30).toISOString().slice(0,7),price,currency,maxStudents:4,onlinePaymentEnabled:true}});
 const child=async()=> (await prisma.user.create({data:{name:'Test',email:randomUUID()+'@test.invalid',passwordHash:'fixture',role:'STUDENT',studentProfile:{create:{age:9,parentId:parent.id}}},include:{studentProfile:true}})).studentProfile.id;
 const one=await child(),two=await child(),three=await child();
 const a=await make(),b=await make(),c=await make(),d=await make(1.234,'KWD');
 const cp='/api/admin/batch-d/coupons',apps='/api/academy/applications';
 const base={code:'SAVE_'+randomUUID().slice(0,7).toUpperCase(),kind:'PERCENT',value:100,currency:null,courseId:null,startsAt:null,endsAt:null,maxRedemptions:1,published:true,active:true,allowRenewal:false,allowNew:true};
 const create=async(body:object)=>{
   const res=await call('POST',cp,admin,body);
   assert.equal(res.statusCode,201,res.body);return res.json().data.id;
 };
 const id=await create(base);
 const apply=(studentId:string,courseId:string,couponCode?:string,role='parent')=>call('POST',apps,role,{studentId,courseId,couponCode,quotedAmount:0,discount:999});
 const preview=(code:string,courseId=a.id,studentId=one)=>call('POST','/api/academy/pricing','parent',{studentId,courseId,couponCode:code,kind:'NEW'});
 const edit=async(changes:object)=>assert.equal((await call('PUT',cp+'/'+id,admin,{...base,...changes})).statusCode,200);
 assert.equal((await apply(one,a.id,base.code,'otherParent')).statusCode,404);
 for(const changes of [{published:false},{active:false},{endsAt:new Date(0)},{startsAt:new Date(Date.now()+60000)},{courseIds:[b.id]},{allowNew:false},{currency:'JPY'}]){
   await edit({courseIds:[],...changes});assert.equal((await preview(base.code)).statusCode,409);
 }
 await edit({courseIds:[]});
 assert.equal((await preview('UNKNOWN_4')).statusCode,409);
 const race=await Promise.all([apply(one,a.id,base.code),apply(two,b.id,base.code)]);
 assert.deepEqual(race.map(r=>r.statusCode).sort(),[201,409],race.map(r=>r.body).join());
 const first=race.find(r=>r.statusCode===201)!.json().data;
 assert.equal(first.quotedAmount,0);
 assert.equal(first.couponState,'RESERVED');
 assert.equal(await prisma.enrollment.count({where:{courseId:first.courseId}}),0);
 const act=(order:typeof first,action:string,extra={})=>call('PATCH',apps+'/'+order.id,admin,{version:order.version,action,...extra});
 assert.equal((await act(first,'REQUEST_PAYMENT')).statusCode,409);
 assert.equal((await act(first,'CANCEL')).statusCode,200);
 const free=(await apply(three,c.id,base.code)).json().data;
 await edit({active:false,value:5});
 const approved=await act(free,'APPROVE');
 assert.equal(approved.statusCode,200,approved.body);
 assert.equal(approved.json().data.paymentStatus,'PROMOTIONAL');
 assert.equal(approved.json().data.couponState,'CONFIRMED');
 assert.equal(await prisma.payment.count({where:{courseId:c.id}}),0);
 assert.equal((await act(free,'APPROVE')).statusCode,409);
 await edit({});
 assert.equal((await preview(base.code)).statusCode,409);
 const sibling={enabled:true,percent:10,minimum:1,paidOnly:false,allowNew:true,allowRenewal:false,courseIds:[a.id,b.id],statuses:['ACTIVE'],startsAt:null,endsAt:null};
 const rule=(changes:object)=>call('PUT','/api/admin/batch-d/sibling',admin,{...sibling,...changes});
 assert.equal((await rule({})).statusCode,200);
 const equal={...base,code:'TIE_'+base.code,value:10,maxRedemptions:null};
 await create(equal);
 const tie=(await preview(equal.code)).json().data;
 assert.equal(tie.selected,'SIBLING');assert.equal(tie.discountUnits,101);
 assert.equal(await prisma.courseApplication.count({where:{coupon:{code:equal.code}}}),0);
 const fromSibling=(await apply(three,a.id,equal.code)).json().data;
 assert.equal(fromSibling.pricing.selected,'COUPON');
 assert.equal((await act(fromSibling,'CANCEL')).statusCode,200);
 const related=(await apply(two,a.id)).json().data;
 assert.equal(related.pricing.selected,'SIBLING');
 await rule({paidOnly:true});
 assert.equal((await preview(equal.code)).json().data.selected,'COUPON');
 await rule({});
 await prisma.course.update({where:{id:c.id},data:{subscriptionEndsAt:new Date()}});
 assert.equal((await preview(equal.code)).json().data.selected,'COUPON');
 assert.equal((await act(related,'REQUEST_PAYMENT')).statusCode,409);
 const refreshed=await call('POST',apps+'/'+related.id+'/pricing','parent',{version:related.version,couponCode:''});
 assert.equal(refreshed.json().data.quotedAmount,10.05);
 await rule({enabled:false});
 const fixed={...base,code:'FIX_'+base.code,kind:'FIXED',value:1.235,currency:'KWD',maxRedemptions:null};
 await create(fixed);
 assert.equal((await preview(fixed.code,d.id)).json().data.finalUnits,0);
 assert.equal((await preview(fixed.code)).statusCode,409);
 const paid={...equal,code:'PAY_'+base.code,perStudent:1,perAccount:1};
 await create(paid);
 const order=(await apply(one,d.id,paid.code)).json().data;
 assert.equal(order.quotedAmount,1.111);
 assert.equal((await preview(paid.code,b.id,two)).statusCode,409);
 assert.equal((await preview(paid.code,a.id,one)).statusCode,409);
 const manual=await act(order,'APPROVE',{paymentStatus:'PAID',paymentReference:'bank-'+randomUUID()});
 assert.equal(manual.statusCode,200,manual.body);
 assert.equal(manual.json().data.couponState,'CONFIRMED');
 const online=await make(25);
 const pay=(await apply(two,online.id,equal.code)).json().data;
 assert.equal((await act(pay,'REQUEST_PAYMENT')).statusCode,200);
 const {startPaidCheckout,fulfillCheckout}=await import('../apps/api/src/routes/payments');
 const sid='cs_test_'+randomUUID();
 const metadata={applicationId:pay.id,courseId:online.id,userId:actors.parent.id,studentId:two};
 const checkout=()=>startPaidCheckout({...online,price:pay.quotedAmount},two,actors.parent.id,actors.parent.email,async params=>{
   assert.equal(params.line_items?.[0].price_data?.unit_amount,2250);
   return {id:sid,url:'https://checkout.stripe.test/test'} as Awaited<ReturnType<Parameters<typeof startPaidCheckout>[4]>>;
 },pay.id);
 await checkout();
 await assert.rejects(checkout(),{statusCode:409});
 const expiry=JSON.stringify({type:'checkout.session.expired',data:{object:{id:sid,metadata,payment_status:'unpaid'}}});
 const signature=new Stripe('sk_test_preview').webhooks.generateTestHeaderString({payload:expiry,secret:process.env.STRIPE_WEBHOOK_SECRET!});
 const expire=()=>app.inject({method:'POST',url:'/api/payments/webhook',payload:expiry,headers:{'content-type':'application/json','stripe-signature':signature}});
 assert.equal((await expire()).statusCode,200);assert.equal((await expire()).statusCode,200);
 const released=await prisma.courseApplication.findUniqueOrThrow({where:{id:pay.id}});
 assert.equal(released.couponState,'RELEASED');
 const settled={id:sid,metadata,client_reference_id:actors.parent.id,payment_status:'paid',amount_total:2250,currency:'usd'} as Parameters<typeof fulfillCheckout>[0];
 assert.equal((await fulfillCheckout(settled)).requiresReview,true);
 assert.equal((await fulfillCheckout(settled)).requiresReview,true);
 assert.equal(await prisma.payment.count({where:{providerPaymentId:sid}}),1);
 assert.equal(await prisma.enrollment.count({where:{courseId:online.id}}),0);
 const refund='/api/admin/finance/refunds';
 for(const amount of ['0.100','1.011']){
   const req=await call('POST',refund,admin,{applicationId:order.id,amount,requestKey:randomUUID(),reason:'Test refund'});
   assert.equal(req.statusCode,200,req.body);
   const path=refund+'/'+req.json().data.id;
   assert.equal((await call('POST',path,admin,{action:'APPROVE',access:'RETAIN',reason:'Verified'})).statusCode,200);
   const confirmations=()=>prisma.academyNotice.count({where:{eventKey:{startsWith:'REFUND:'+req.json().data.id+':'}}});
   assert.equal(await confirmations(),0);
   assert.equal((await call('POST',path,admin,{action:'CONFIRM_BANK',reference:randomUUID()})).statusCode,200);
   assert.equal(await confirmations(),1);
   assert.equal((await prisma.courseApplication.findUniqueOrThrow({where:{id:order.id}})).couponState,'CONFIRMED');
 }
 const studentOnly={...equal,code:'STUDENT_'+base.code,perStudent:1};
 await create(studentOnly);
 const x=await make(),y=await make();
 const same=await Promise.all([apply(one,x.id,studentOnly.code),apply(one,y.id,studentOnly.code)]);
 assert.deepEqual(same.map(r=>r.statusCode).sort(),[201,409]);
 assert.equal((await preview(studentOnly.code,b.id,two)).statusCode,200);
 const winner=same.find(r=>r.statusCode===201)!.json().data;
 assert.equal((await apply(one,winner.courseId,studentOnly.code)).json().data.id,winner.id);
 const accountOnly={...equal,code:'ACCOUNT_'+base.code,perAccount:1};
 await create(accountOnly);
 const m=await make(),n=await make();
 const family=await Promise.all([apply(two,m.id,accountOnly.code),apply(three,n.id,accountOnly.code)]);
 assert.deepEqual(family.map(r=>r.statusCode).sort(),[201,409]);
 const pending=family.find(r=>r.statusCode===201)!.json().data;
 assert.equal((await act(pending,'REQUEST_PAYMENT')).statusCode,200);
 const pendingCourse=pending.courseId===m.id?m:n;
 await assert.rejects(startPaidCheckout({...pendingCourse,price:pending.quotedAmount},pending.studentId,actors.parent.id,actors.parent.email,async()=>{throw new Error('Transport failed');},pending.id));
 const uncertain=await prisma.courseApplication.findUniqueOrThrow({where:{id:pending.id}});
 assert.equal((await act(uncertain,'CANCEL')).statusCode,409);
 assert.equal((await preview(accountOnly.code,b.id,one)).statusCode,409);
 assert.equal((await prisma.courseApplication.findUniqueOrThrow({where:{id:pay.id}})).paymentStatus,'REVIEW');
 assert.equal((await call('POST',apps+'/'+pay.id+'/pricing','parent',{version:released.version+1,couponCode:''})).statusCode,409);
 const renewal=await make(20);
 await prisma.course.update({where:{id:c.id},data:{renewalCourseId:renewal.id}});
 const renewalCode='R_'+base.code;
 await create({...equal,code:renewalCode,allowNew:false,allowRenewal:true});
 const renew=(couponCode:string)=>call('POST',apps,'parent',{studentId:three,courseId:renewal.id,kind:'RENEWAL',couponCode});
 assert.equal((await apply(three,renewal.id,renewalCode)).statusCode,409);
 assert.equal((await renew(equal.code)).statusCode,409);
 assert.equal((await apply(three,renewal.id,equal.code)).statusCode,409);
 const r=(await renew(renewalCode)).json().data;
 assert.equal(r.quotedAmount,18);
 assert.equal(await prisma.enrollment.count({where:{studentId:three,courseId:renewal.id}}),0);
 assert.equal((await act(r,'REQUEST_PAYMENT')).statusCode,200);
 const successId='cs_'+randomUUID();
 await startPaidCheckout({...renewal,price:18},three,actors.parent.id,actors.parent.email,async params=>{
   assert.equal(params.line_items?.[0].price_data?.unit_amount,1800);
   return {id:successId,url:'https://checkout.stripe.test/payment'} as Awaited<ReturnType<Parameters<typeof startPaidCheckout>[4]>>;
 },r.id);
 const paidRenewal={...settled,id:successId,amount_total:1800,metadata:{...metadata,applicationId:r.id,courseId:renewal.id,studentId:three}};
 for(let i=0;i<2;i++)assert.equal((await fulfillCheckout(paidRenewal)).requiresReview,false);
 assert.equal(await prisma.enrollment.count({where:{studentId:three,courseId:renewal.id,status:'ACTIVE'}}),1);
 const overview=(await call('GET','/api/admin/batch-d/overview',admin)).json().data;
 assert.equal(overview.coupons.find((row:{id:string})=>row.id===id).confirmed,1);
 assert.equal(overview.discounts.KWD>=0.123,true);
 assert.equal(overview.discounts.USD>=12.05,true);

});

test('E5 assessed play, revocation, publication and reward isolation', async () => {
  await freshStudentExperienceActors();
  const course = await createCourse({
    title: 'Batch D Game Course',
    description: 'Game course',
    price: 0,
  });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  await prisma.studentProfile.update({ where: { id: student.id }, data: { parentId: parent.id } });
  const worldResponse = await call('POST', '/api/game-city/worlds', 'admin', {
    slug: `batch-d-${randomUUID()}`,
    title: 'عالم الحروف',
    description: 'الألعاب',
    allowedLevels: ['beginner'],
    courseIds: [courseId],
  });
  const worldId = worldResponse.json().data.id;
  await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'admin');
  const gameResponse = await call('POST', '/api/game-city/games', 'admin', {
    worldId,
    type: 'LETTER_RECOGNITION',
    title: 'لعبة الحروف',
    description: 'اختر الحرف',
    instructions: 'اختر الإجابة',
  });
  const gameId = gameResponse.json().data.id;
  await call('POST', `/api/game-city/games/${gameId}/versions`, 'admin', {
    content: {
      type: 'LETTER_RECOGNITION',
      items: [
        {
          id: 'letter',
          prompt: 'ب',
          points: 4,
          options: [
            { id: 'a', label: 'أ' },
            { id: 'b', label: 'ب' },
          ],
          answerId: 'b',
        },
      ],
    },
    reward: { xp: 9, coins: 2, coursePoints: 3 },
  });
  await reviewGame(gameId);
  await call('POST', `/api/game-city/games/${gameId}/versions/1/publish`, 'admin');
  assert.equal(
    (await call('POST', `/api/game-city/games/${gameId}/attempts`, 'student', {})).statusCode,
    403
  );
  await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
  const session = await fixtureSession(courseId, 'Homework');
  const base = '/api/game-city/homework';
  const assign = '/api/teacher/batch-b/sessions/' + session.id + '/games';
  const body = { gameId, mode: 'HOMEWORK', assessed: true, maxAttempts: 2, studentId: student.id };
  assert.equal((await call('POST', assign, 'otherTeacher', body)).statusCode, 404);
  const assigned = await call('POST', assign, 'teacher', body);
  assert.equal(assigned.statusCode, 201, assigned.body);
  const list = await call('GET', base, 'student');
  assert.equal(list.statusCode, 200, list.body);
  const [{ assignmentId, status }] = list.json().data;
  assert.equal(status, 'PENDING');
  assert.deepEqual((await call('GET', base, 'otherTeacher')).json().data, []);
  assert.deepEqual((await call('GET', base, 'outsider')).json().data, []);

  const manage = '/api/homework/academic/game/' + assignmentId;
  const launch = (attemptNo: number) =>
    call('POST', '/api/game-city/games/' + gameId + '/attempts', 'student', {
      assignmentId,
      attemptNo,
    });
  const grant = (action: string) =>
    call('POST', manage, 'teacher', { action, studentId: student.id, reason: 'Assessment' });
  for (const attemptNo of [1, 2]) {
    if (attemptNo === 2) {
      const original=await prisma.educationalGameVersion.findFirstOrThrow({where:{gameId,version:1}})
      const revision=await call('POST', '/api/game-city/games/'+gameId+'/versions','admin',{
        content:{type:'LETTER_RECOGNITION',items:[{id:'new',prompt:'ب',points:7,options:[{id:'a',label:'أ'},{id:'b',label:'ب'}],answerId:'b'}]}
      })
      assert.equal(revision.statusCode,201,revision.body)
      await reviewGame(gameId, 2);
      assert.equal((await call('POST','/api/game-city/games/'+gameId+'/versions/2/publish','admin')).statusCode,200)
      assert.equal((await prisma.teacherGameAssignment.findUniqueOrThrow({where:{id:assignmentId}})).versionId,original.id)
      assert.equal((await launch(2)).statusCode, 403);
      assert.equal((await grant('AUTHORIZE')).statusCode, 200);
    }
    const [one, two] = await Promise.all([launch(attemptNo), launch(attemptNo)]);
    assert.equal(one.statusCode, 201, one.body);
    const { attemptId, content } = one.json().data;
    assert.equal(two.json().data.attemptId, attemptId);
    const path = '/api/game-city/attempts/' + attemptId;
    assert.equal((await call('POST', path + '/pause', 'student', {})).statusCode, 200);
    if (attemptNo === 2) {
      assert.equal((await grant('REVOKE')).statusCode, 200);
      assert.equal((await call('POST', path + '/resume', 'student', {})).statusCode, 403);
      assert.equal((await grant('AUTHORIZE')).statusCode, 200);
    }
    assert.equal((await call('POST', path + '/resume', 'student', {})).statusCode, 200);
    const response = content.items[0].options.find(
      (o: { label: string }) => o.label === (attemptNo === 1 ? 'أ' : 'ب')
    ).token;
    assert.equal(
      (await call('POST', path + '/answers', 'student', { itemId: 'letter', response })).statusCode,
      200
    );
    const result = await call('POST', path + '/complete', 'student', {});
    assert.equal(result.json().data.earned.xp, attemptNo === 1 ? 9 : 0);
    const published = () => prisma.studentNotification.count({where:{studentId:student.id,eventKey:{startsWith:'GAME_GRADE:'+attemptId+':'}}});
    assert.equal(await published(),0);
    const publish = await call('POST', manage, 'teacher', {
      action: 'PUBLISH',
      studentId: student.id,
      attemptId,
      reason: 'Verified performance',
    });
    assert.equal(publish.statusCode, 200, publish.body);
    assert.equal(await published(), 1);
    const replay = await call("POST", manage, "teacher", {action:"PUBLISH",studentId:student.id,attemptId,reason:"Already published"});
    assert.equal(replay.statusCode, 409);
    assert.equal(await published(), 1);
  }
  assert.equal((await launch(3)).statusCode, 403);
  for (const role of ['parent', 'teacher', 'student']) {
    const [row] = (await call('GET', base + '?studentId=' + student.id, role)).json().data;
    assert.equal(row.history.length, 2);
    assert.equal(row.history[0].accepted, true);
    assert.equal(row.history[0].score, 4);
    assert.equal(row.history[1].accepted, false);
  }
});
test('E5 closed deadlines, audited class and student changes, highest reviewed result and revision', async () => {
  await freshStudentExperienceActors();
  const courseId = (
    await createCourse({
      title: 'E5 assessment',
      description: 'Academic homework assessment',
      price: 0,
    })
  ).json().data.id;
  const studentId = (
    await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } })
  ).id;
  await prisma.enrollment.create({ data: { courseId, studentId } });
  const { id } = await fixtureSession(courseId, 'Deadline');
  const q = randomUUID();
  const original = new Date('2020-01-01T01:02:03.456Z');
  await prisma.classSession.update({
    where: { id },
    data: {
      status: 'COMPLETED',
      homework: {
        create: {
          title: 'Work',
          dueAt: original,
          latePolicy: 'REJECT',
          questions: [
            {
              id: q,
              type: 'MCQ',
              points: 100,
              text: 'حرف',
              options: ['أ', 'ب'],
              correctAnswer: 'ب',
            },
          ],
        },
      },
    },
  });
  await prisma.academySettings.upsert({
    where: { id: 'academy' },
    create: { id: 'academy', timeZone: 'Asia/Riyadh' },
    update: { timeZone: 'Asia/Riyadh' },
  });
  const manage = '/api/homework/academic/work/' + id;
  const submit = (attemptNo: number) =>
    call('POST', '/api/homework/' + id + '/submit', 'student', {
      attemptNo,
      version: 1,
      answers: { [q]: 'ب' },
    });
  const reopen = {
    action: 'REOPEN',
    deadline: { mode: 'DAY', value: '2099-03-31' },
    studentId,
    reason: 'Absence',
  };
  assert.equal((await submit(1)).statusCode, 409);
  assert.equal((await call('POST', manage, 'otherTeacher', reopen)).statusCode, 404);
  const changed = await call('POST', manage, 'teacher', reopen);
  assert.equal(changed.statusCode, 200, changed.body);
  const config = { action: 'CONFIGURE', reason: 'Review', maxAttempts: 3, latePolicy: 'REJECT' };
  assert.equal((await call('POST', manage, 'teacher', config)).statusCode, 400);
  assert.equal(
    (await call('POST', manage, 'teacher', { ...config, confirmClass: true })).statusCode,
    200
  );
  assert.equal(
    (
      await call('POST', manage, 'teacher', {
        ...reopen,
        studentId: undefined,
        confirmClass: true,
        action: 'EXTEND',
        deadline: { mode: 'EXACT', value: '2099-04-02T14:00' },
      })
    ).statusCode,
    200
  );
  for (const [index, score] of [65, 90, 80].entries()) {
    if (index === 1) {
      assert.equal((await submit(2)).statusCode, 403);
      assert.equal(
        (await call('POST', manage, 'teacher', { action: 'AUTHORIZE', studentId, reason: 'Retry' }))
          .statusCode,
        200
      );
    }
    const [one, two] = await Promise.all([submit(index + 1), submit(index + 1)]);
    assert.equal(one.statusCode, 200, one.body);
    const submission = one.json().data;
    assert.equal(submission.id, two.json().data.id);
    assert.equal(submission.submissionDeadline, '2099-04-02T11:00:00.000Z');
    assert.equal(submission.late, false);
    assert.equal(submission.grades, undefined);
    const path = '/api/homework/submissions/' + submission.id + '/grade';
    const grade = { version: 1, grades: { [q]: score }, feedback: 'Reviewed', publish: true };
    if (index === 1) assert.equal((await call('PUT', path, 'teacher', grade)).statusCode, 409);
    assert.equal(
      (await call('PUT', path, 'teacher', { ...grade, revisionReason: 'Reviewed attempt' }))
        .statusCode,
      200
    );
  }
  assert.equal((await submit(4)).statusCode, 403);
  const details = (await call('GET', '/api/homework/' + id, 'student')).json().data;
  assert.equal(details.history.length, 3);
  assert.equal(details.submission.grades[q], 90);
  assert.equal(
    (
      await prisma.sessionHomework.findUniqueOrThrow({ where: { sessionId: id } })
    ).dueAt?.toISOString(),
    original.toISOString()
  );
});

test('E5 unchanged legacy timestamps, child isolation, late acceptance, expired grants and entitlement gates', async () => {
  await freshStudentExperienceActors();
  const courseId = (
    await createCourse({
      title: 'E5 eligibility',
      description: 'Academic access boundaries',
      price: 0,
    })
  ).json().data.id;
  const studentId = (
    await prisma.studentProfile.findUniqueOrThrow({ where: { userId: actors.student.id } })
  ).id;
  const other = await prisma.user.create({
    data: {
      email: randomUUID() + '@preview.midad.test',
      name: 'Second learner',
      role: 'STUDENT',
      passwordHash: 'disabled',
      studentProfile: { create: { age: 10 } },
    },
    include: { studentProfile: true },
  });
  const otherId = other.studentProfile!.id;
  await prisma.enrollment.createMany({
    data: [studentId, otherId].map((studentId) => ({ courseId, studentId })),
  });
  const { id } = await fixtureSession(courseId, 'E5 legacy');
  const q = randomUUID(),
    dueAt = new Date('2021-03-10T07:30:52.125Z');
  const questions = [
    { id: q, type: 'MCQ', points: 5, text: 'حرف', options: ['أ', 'ب'], correctAnswer: 'ب' },
  ];
  await prisma.sessionHomework.create({ data: { sessionId: id, title: 'Work', questions, dueAt } });
  const edit = await call('PUT', '/api/teacher/batch-b/sessions/' + id + '/homework', 'teacher', {
    title: 'Edited',
    version: 1,
    publish: true,
    questions,
  });
  assert.equal(edit.statusCode, 200, edit.body);
  assert.equal(edit.json().data.dueAt, dueAt.toISOString());
  await prisma.classSession.update({ where: { id }, data: { status: 'COMPLETED' } });
  const path = '/api/homework/academic/work/' + id;
  const extend = {
    action: 'EXTEND',
    studentId: otherId,
    reason: 'Absence',
    deadline: { mode: 'DAY', value: '2099-07-02' },
  };
  assert.equal((await call('POST', path, 'student', extend)).statusCode, 403);
  assert.equal((await call('POST', path, 'teacher', extend)).statusCode, 200);
  const submit = (attemptNo: number) =>
    call('POST', '/api/homework/' + id + '/submit', 'student', {
      version: 2,
      answers: { [q]: 'ب' },
      attemptNo,
    });
  const response = await submit(1);
  assert.equal(response.statusCode, 200, response.body);
  const row = response.json().data;
  assert.equal(row.late, true);
  assert.deepEqual(
    (await prisma.homeworkSubmission.findUniqueOrThrow({ where: { id: row.id } })).grades,
    { [q]: 5 }
  );
  const grant = { action: 'AUTHORIZE', reason: 'Practice review', studentId };
  assert.equal(
    (
      await call('POST', path, 'teacher', {
        action: 'CONFIGURE',
        confirmClass: true,
        reason: 'Policy',
        maxAttempts: 2,
        latePolicy: 'ACCEPT',
      })
    ).statusCode,
    200
  );
  assert.equal((await call('POST', path, 'teacher', grant)).statusCode, 200);
  await prisma.academicPermission.update({
    where: { sessionId_studentId: { sessionId: id, studentId } },
    data: { expiresAt: new Date(0) },
  });
  assert.equal((await submit(2)).statusCode, 403);
  assert.equal((await call('POST', path, 'teacher', grant)).statusCode, 200);
  await prisma.course.update({ where: { id: courseId }, data: { subscriptionEndsAt: new Date() } });
  assert.equal((await submit(2)).statusCode, 403);
  assert.equal((await call('POST', path, 'teacher', extend)).statusCode, 400);
  const history = (await call('GET', '/api/homework/' + id, 'student')).json().data.history;
  assert.equal(history.length, 1);
  assert.equal(history[0].late, true);
  assert.equal(history[0].grades, undefined);
});

test('E6 consent, bilingual delivery, isolated recipients, worker claims and signed delivery receipts', async () => {
  await freshStudentExperienceActors();
  const { config } = await import('../apps/api/src/config');
  const { emit, defaults, render, permitted } = await import('../apps/api/src/lib/communication');
  const { dispatchNotifications } = await import('../apps/api/src/lib/notifications');
  const { createHmac } = await import('node:crypto');
  const { createServer } = await import('node:net');
  const previous = { ...config },
    fetchOriginal = globalThis.fetch;

  const id = actors.parent.id;
  const parent = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: id } });
  const child = await prisma.studentProfile.update({
    where: { userId: actors.student.id },
    data: { parentId: parent.id },
  });
  const other = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.outsider.id },
  });
  const recipient = await prisma.user.update({
    where: { id },
    data: { whatsappOptIn: true, whatsappPhone: '+201000000008' },
  });
  const path = '/api/notifications';
  const mail: { to: string; text: string }[] = [];
  const server = createServer((socket) => {
    socket.setEncoding('utf8');
    socket.write('220 localhost SMTP test\r\n');
    let pending = '',
      to = '',
      data = false,
      text = '';
    socket.on('data', (chunk) => {
      pending += chunk;
      while (pending.includes('\r\n')) {
        const i = pending.indexOf('\r\n'),
          line = pending.slice(0, i);
        pending = pending.slice(i + 2);
        if (data) {
          if (line !== '.') {
            text += line + '\n';
            continue;
          }
          mail.push({ to, text });
          data = false;
        } else if (line === 'DATA') {
          data = true;
          socket.write('354 continue\r\n');
          continue;
        } else if (line.startsWith('RCPT TO:')) to = line.split('<')[1].split('>')[0];
        else if (line === 'QUIT') {
          socket.end('221 bye\r\n');
          return;
        }
        socket.write('250 OK\r\n');
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const ids: string[] = [];
  const prefix = randomUUID();
  const event = (n: string) =>
    emit(prisma, 'PAYMENT', prefix + n, {
      studentId: child.id,
      userId: id,
      amount: '12.345',
      currency: 'KWD',
    });
  const inbox = (n: string, channel = 'WHATSAPP') =>
    prisma.whatsAppNotification.findFirstOrThrow({ where: { referenceId: prefix + n, channel } });
  try {
    Object.assign(config, {
      TRANSACTIONAL_EMAIL_ENABLED: true,
      SMTP_HOST: '127.0.0.1',
      MAIL_FROM: 'test@example.test',
      WHATSAPP_ENABLED: true,
      WHATSAPP_ACCESS_TOKEN: 'controlled-only',
      WHATSAPP_PHONE_NUMBER_ID: '4321',
      WHATSAPP_API_VERSION: 'v25.0',
      WHATSAPP_TEMPLATE_NAME: 'controlled',
      WHATSAPP_APP_SECRET: 'controlled-hook',
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('No local SMTP listener');
    Object.assign(config, { SMTP_PORT: address.port, SMTP_USER: '', SMTP_PASSWORD: '' });
    globalThis.fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      if (body.to !== '201000000008') return new Response('{}', { status: 400 });
      ids.push(randomUUID());
      return Response.json({ messages: [{ id: ids.at(-1) }] });
    };
    const settings = {
      ...defaults('PAYMENT'),
      email: true,
      whatsapp: true,
      templateAr: 'pay_ar',
      templateEn: 'pay_en',
      limit: 2,
    };
    const put = (role: string, data: unknown) => call('PUT', path + '/rules/PAYMENT', role, data);
    assert.equal((await put('student', settings)).statusCode, 403);
    assert.equal((await put('admin', { ...settings, en: '<img src=x>' })).statusCode, 400);
    const configured = await put('admin', settings);
    assert.equal(configured.statusCode, 200, configured.body);
    assert.equal((await call('GET', path + '/rules', 'parent')).statusCode, 403);
    assert.ok(!(await call('GET', path + '/rules', 'admin')).body.includes('controlled-hook'));
    assert.equal(permitted(recipient, 'HOMEWORK', 'EMAIL'), false);
    assert.equal(permitted(recipient, 'HOMEWORK', 'WHATSAPP'), false);
    assert.equal(
      (
        await render(
          prisma,
          'PAYMENT',
          { ...recipient, communication: { language: 'ar' } },
          settings,
          {}
        )
      ).title,
      settings.ar
    );
    assert.equal(
      (
        await call('PUT', path + '/options', 'parent', {
          language: 'en',
          email: true,
          events: ['HOMEWORK', 'PAYMENT'],
        })
      ).statusCode,
      200
    );
    await emit(prisma, 'PAYMENT', prefix + 'foreign', { userId: id, studentId: other.id });
    assert.equal(
      await prisma.whatsAppNotification.count({ where: { referenceId: prefix + 'foreign' } }),
      0
    );
    await Promise.all([event('one'), event('one')]);
    assert.equal(
      await prisma.whatsAppNotification.count({ where: { referenceId: prefix + 'one' } }),
      2
    );
    await Promise.all([dispatchNotifications(), dispatchNotifications()]);
    assert.equal(ids.length, 1);
    assert.equal(mail.length, 1);
    assert.equal(mail[0].to, recipient.email);
    assert.match(mail[0].text, /Payment confirmed.*12\.345/);
    assert.equal((await inbox('one', 'EMAIL')).status, 'ACCEPTED');
    assert.equal((await inbox('one')).status, 'ACCEPTED');
    const callback = (status: string, secret = 'controlled-hook',messageId=ids[0],opaque?:string) => {
      const payload = JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [
          {
            changes: [
              {
                field: 'messages',
                value: {
                  metadata: { phone_number_id: '4321' },
                  statuses: [{ id: messageId, status,biz_opaque_callback_data:opaque }],
                },
              },
            ],
          },
        ],
      });
      return app.inject({
        method: 'POST',
        url: path + '/whatsapp/webhook',
        payload,
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256':
            'sha256=' + createHmac('sha256', secret).update(payload).digest('hex'),
        },
      });
    };
    assert.equal((await callback('delivered', 'invalid')).statusCode, 401);
    assert.equal((await callback('delivered')).statusCode, 200);
    await callback('delivered');
    await callback('failed');
    assert.equal((await inbox('one')).status, 'DELIVERED');
    assert.equal(
      await prisma.auditEvent.count({
        where: { targetId: (await inbox('one')).id, action: 'WHATSAPP_STATUS' },
      }),
      1
    );
    await event('two');
    await prisma.studentProfile.update({ where: { id: child.id }, data: { parentId: null } });
    await dispatchNotifications();
    assert.equal(mail.length, 1);
    assert.equal((await inbox('two')).status, 'SKIPPED');
    await prisma.studentProfile.update({ where: { id: child.id }, data: { parentId: parent.id } });
    await event('three');
    globalThis.fetch = async () => new Response('{}', { status: 429 });
    await dispatchNotifications();
    const retry = await inbox('three');
    assert.equal(retry.status, 'PENDING');
    assert.ok(retry.availableAt > new Date());
    await prisma.whatsAppNotification.update({
      where: { id: retry.id },
      data: { availableAt: new Date(0) },
    });
    await dispatchNotifications();
    assert.equal((await inbox('three')).status, 'FAILED');
    assert.equal((await call('POST', path + '/retry/' + retry.id, 'admin')).statusCode, 409);
    await event('four');
    globalThis.fetch = async () => {
      throw Error('timeout');
    };
    await dispatchNotifications();
    await dispatchNotifications();
    assert.equal((await inbox('four')).status, 'UNKNOWN');
    assert.equal((await inbox('four')).attempts, 1);
    await callback('delivered','controlled-hook','late-id',(await inbox('four')).id);
    assert.equal((await inbox('four')).status,'DELIVERED');
    await event('five');
    await call('PUT', path + '/preferences', 'parent', { whatsappOptIn: false });
    assert.equal((await inbox('five')).status, 'SKIPPED');
  } finally {
    server.close();
    globalThis.fetch = fetchOriginal;
    Object.assign(config, previous);
  }
});

test('E6 scheduler uses current lesson and subscription dates exactly once', async () => {
  await freshStudentExperienceActors();
  const { defaults } = await import('../apps/api/src/lib/communication');
  const { enqueueReminders } = await import('../apps/api/src/lib/notifications');
  const courseId = (
    await createCourse({ title: 'E6 reminders', description: 'Reminder window checks', price: 0 })
  ).json().data.id;
  const { id: studentId } = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const enrollment = await prisma.enrollment.create({ data: { courseId, studentId } });
  const { id } = await fixtureSession(courseId, 'Reminder');
  const now = new Date(),
    date = new Date(+now + 300000);
  await prisma.classSession.update({
    where: { id },
    data: { status: 'SCHEDULED', scheduledAt: date },
  });
  await prisma.course.update({ where: { id: courseId }, data: { subscriptionEndsAt: date } });
  assert.equal(
    (
      await call('PUT', '/api/notifications/rules/EXPIRING', 'admin', {
        ...defaults('EXPIRING'),
        minutes: 30,
      })
    ).statusCode,
    200
  );
  const count = (key: string) =>
    prisma.studentNotification.count({ where: { studentId, eventKey: { startsWith: key + ':' } } });
  await enqueueReminders(now);
  await enqueueReminders(now);
  assert.equal(await count('REMINDER:' + id), 1);
  assert.equal(await count('EXPIRING:' + enrollment.id), 1);
  await prisma.classSession.update({
    where: { id },
    data: { scheduledAt: new Date(+date + 60000) },
  });
  await enqueueReminders(now);
  assert.equal(await count('REMINDER:' + id), 2);
});

test('E7 verified stages, branching, privacy, publication, replay and entitlement', async () => {
  await freshStudentExperienceActors();
  const course = await createCourse({ title: 'Path course', description: 'Game course', price: 0 });
  assert.equal(course.statusCode, 201, course.body);
  const courseId = course.json().data.id;
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });

  const parent = await prisma.parentProfile.findUniqueOrThrow({
    where: { userId: actors.parent.id },
  });
  await prisma.studentProfile.update({ where: { id: student.id }, data: { parentId: parent.id } });
  const worldResponse = await call('POST', '/api/game-city/worlds', 'admin', {
    slug: `batch-d-${randomUUID()}`,
    title: 'عالم الحروف',
    description: 'الألعاب',
    allowedLevels: ['beginner'],
    courseIds: [courseId],
  });
  const worldId = worldResponse.json().data.id;
  await call('POST', `/api/game-city/worlds/${worldId}/publish`, 'admin');
  const gameResponse = await call('POST', '/api/game-city/games', 'admin', {
    worldId,
    type: 'LETTER_RECOGNITION',
    title: 'لعبة الحروف',
    description: 'اختر الحرف',
    instructions: 'اختر الإجابة',
  });
  const gameId = gameResponse.json().data.id;
  await call('POST', `/api/game-city/games/${gameId}/versions`, 'admin', {
    content: {
      type: 'LETTER_RECOGNITION',
      items: [
        {
          id: 'letter',
          prompt: 'ب',
          points: 4,
          options: [
            { id: 'a', label: 'أ' },
            { id: 'b', label: 'ب' },
          ],
          answerId: 'b',
        },
      ],
    },
    reward: { xp: 9, coins: 2, coursePoints: 3 },
  });
  await reviewGame(gameId);
  await call('POST', `/api/game-city/games/${gameId}/versions/1/publish`, 'admin');
  await call('POST', `/api/game-city/games/${gameId}/assignments/${courseId}`, 'teacher');
  assert.equal(
    (await call('POST', `/api/game-city/games/${gameId}/attempts`, 'student', {})).statusCode,
    403
  );
  await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
  const base = '/api/game-city',
    path = base + '/worlds/' + worldId + '/path';
  const game = await prisma.educationalGameVersion.findFirstOrThrow({ where: { gameId } });
  const stageVersion = await call('POST', base + '/games/' + gameId + '/versions', 'admin', {
    stageOnly: true,
    content: game.content,
    reward: { xp: 9, coins: 2, coursePoints: 3 },
  });
  assert.equal(stageVersion.statusCode, 201);
  await reviewGame(gameId, 2);
  await call('POST', base + '/games/' + gameId + '/versions/2/publish', 'admin');
  const versionId = stageVersion.json().data.id;
  const meta = {
    title: 'Path',
    titleEn: 'Path',
    description: '',
    descriptionEn: '',
    order: 0,
    image: '',
    objective: '',
    difficulty: '',
    published: true,
  };
  const stage = (key: string, needs: string[] = [], mode = 'ALL') => ({
    ...meta,
    key,
    versionId,
    region: 'zone',
    instructions: '',
    instructionsEn: '',
    needs,
    mode,
    required: key !== 'extra',
  });
  const plan = {
    revision: 0,
    world: meta,
    regions: [{ ...meta, key: 'zone' }],
    stages: [
      stage('entry'),
      stage('left', ['entry']),
      stage('right', ['entry']),
      stage('either', ['left', 'right'], 'ANY'),
      stage('both', ['left', 'right']),
      stage('extra'),
    ],
  };
  const post = (value: unknown) => call('POST', path + '/publish', 'admin', value);
  assert.equal((await call('POST', path + '/publish', 'student', plan)).statusCode, 403);
  for (const invalid of [
    [stage('x', ['x'])],
    [stage('x', ['unknown'])],
    [stage('x', ['y']), stage('y', ['x'])],
    [stage('x', ['y']), { ...stage('y'), published: false }],
  ]) {
    assert.equal((await post({ ...plan, stages: invalid })).statusCode, 400);
  }
  const published = await post(plan);
  assert.equal(published.statusCode, 200, published.body);
  assert.equal((await post(plan)).statusCode, 409);
  const launch = (stageKey?: string) =>
    call('POST', base + '/games/' + gameId + '/attempts', 'student', stageKey ? { stageKey } : {});
  const get = async () => (await call('GET', path, 'student')).json().data;
  const legacy = await launch();
  assert.equal(
    (
      await prisma.educationalGameAttempt.findUniqueOrThrow({
        where: { id: legacy.json().data.attemptId },
      })
    ).versionId,
    game.id
  );
  assert.equal((await launch('left')).statusCode, 403);
  const [one, two] = await Promise.all([launch('entry'), launch('entry')]);
  assert.equal(one.statusCode, 201, one.body);
  assert.equal(one.json().data.attemptId, two.json().data.attemptId);
  assert.equal((await get()).continuation, 'entry');
  const action = (name: string) =>
    call('POST', base + '/attempts/' + one.json().data.attemptId + '/' + name, 'student', {});
  assert.equal((await action('activity')).statusCode, 200);
  assert.equal((await action('pause')).statusCode, 200);
  assert.equal((await action('activity')).statusCode, 409);
  assert.equal((await launch('entry')).json().data.attemptId, one.json().data.attemptId);
  assert.equal((await action('resume')).statusCode, 200);
  await prisma.studentGameTimeInterval.updateMany({
    where: { attemptId: legacy.json().data.attemptId, endedAt: null },
    data: { startedAt: new Date(Date.now() - 90000), lastActivity: new Date() },
  });
  await prisma.parentChildControl.upsert({
    where: { studentId: student.id },
    create: { studentId: student.id, dailyGameMinutes: 1 },
    update: { dailyGameMinutes: 1 },
  });
  assert.equal((await action('activity')).statusCode, 403);
  assert.equal((await get()).stages[0].reason, 'TIME');
  await prisma.parentChildControl.update({
    where: { studentId: student.id },
    data: { dailyGameMinutes: null },
  });
  const where = { courseId_studentId: { studentId: student.id, courseId } };
  await prisma.enrollment.update({ where, data: { status: 'CANCELLED' } });
  assert.equal((await action('activity')).statusCode, 404);
  assert.equal((await get()).stages[0].reason, 'COURSE');
  await prisma.enrollment.update({ where, data: { status: 'ACTIVE' } });
  const revised = await post({
    ...plan,
    revision: 1,
    stages: [{ ...plan.stages[0], versionId: game.id }, ...plan.stages.slice(1)],
  });
  assert.equal(revised.statusCode, 200, revised.body);
  assert.equal((await launch('entry')).json().data.attemptId, one.json().data.attemptId);
  assert.equal(
    (
      await prisma.educationalGameAttempt.findUniqueOrThrow({
        where: { id: one.json().data.attemptId },
      })
    ).versionId,
    versionId
  );
  assert.equal((await post({ ...plan, revision: 2 })).statusCode, 200);
  const play = async (key: string) => {
    const start = await launch(key);
    assert.equal(start.statusCode, 201, start.body);
    const { attemptId, content } = start.json().data;
    const url = base + '/attempts/' + attemptId;
    const token = content.items[0].options.find((o: { label: string }) => o.label === 'ب').token;
    assert.equal(
      (await call('POST', url + '/answers', 'student', { itemId: 'letter', response: token }))
        .statusCode,
      200
    );
    const end = await call('POST', url + '/complete', 'student', {});
    assert.equal(end.statusCode, 200, end.body);
    assert.equal((await call('POST', url + '/complete', 'student', {})).json().data.earned.xp, 0);
  };
  await play('entry');
  await play('left');
  assert.equal((await launch('both')).statusCode, 403);
  await play('either');
  await play('right');
  await play('both');
  await play('entry');
  const map = await get();
  assert.equal(map.stages[0].best.score, 4);
  assert.equal(map.stages[0].completed, true);
  assert.equal(
    await prisma.adventureMilestone.count({ where: { studentId: student.id, worldId } }),
    3
  );
  assert.equal(map.progress[0].count, 5);
  assert.ok(map.progress[1].earned);
  assert.equal(
    await prisma.studentRewardEvent.count({
      where: { sourceKey: 'game_complete:' + student.id + ':' + gameId },
    }),
    1
  );
  assert.equal(
    (await post({ ...plan, revision: 3, stages: [...plan.stages, stage('another')] })).statusCode,
    200
  );
  assert.ok((await get()).progress[0].earned);
  await prisma.course.update({
    where: { id: courseId },
    data: { subscriptionEndsAt: new Date(0) },
  });
  assert.equal((await launch('entry')).statusCode, 403);
  assert.ok((await get()).progress[0].earned);
  assert.equal((await get()).stages[0].reason, 'COURSE');
});
test('E7 server activity union clips cross-day overlaps and expired leases', async () => {
  const { activeMilliseconds } = await import('../apps/api/src/lib/parent-game-time');
  const row = (start: number, last: number, end?: number) => ({
    startedAt: new Date(start),
    lastActivity: new Date(last),
    endedAt: end === undefined ? null : new Date(end),
  });
  assert.equal(
    activeMilliseconds(
      [row(0, 5000), row(2000, 3000), row(40000, 40000, 42000)],
      new Date(1000),
      new Date(60000),
      80000
    ),
    21000
  );
  assert.equal(activeMilliseconds([row(0, 0)], new Date(20000), new Date(60000), 50000), 0);
});

test('E7 mapping grants require an intersection even when both courses are active', async () => {
  const { eligibleGameCourses } = await import('../apps/api/src/lib/game-eligibility');
  const a = { courseId: 'a' },
    b = { courseId: 'b' },
    game = { assignments: [a] },
    held = new Set(['a', 'b']);
  assert.deepEqual(eligibleGameCourses(game, [b], held), []);
  assert.deepEqual(eligibleGameCourses(game, [b, a], held), ['a']);
  assert.deepEqual(eligibleGameCourses(game, [a, b], new Set(['b'])), []);
  const assignment = { studentId: 'owner', session: { ...b, individualStudentId: 'owner' } };
  const academic = { ...game, teacherAssignments: [assignment] };
  assert.deepEqual(eligibleGameCourses(academic, [b], held, 'other'), []);
  assert.deepEqual(eligibleGameCourses(academic, [b], held, 'owner'), ['b']);
  assert.deepEqual(eligibleGameCourses(academic, [b], held), []);
});

test('E7.3.1 only explicitly authored sentence orders qualify', async () => {
  const { parseGameContent, scoreGameAnswer } =
    await import('../apps/api/src/lib/educational-games');
  const { content } = await import('./engine-content');
  const type = 'SENTENCE_BUILDING';
  const parse = (acceptedOrders: string[][]) =>
    parseGameContent({ type, items: [{ ...content(type), acceptedOrders }] }, type);
  assert.equal(scoreGameAnswer(parse([]), 'first', ['b', 'a']).correct, false);
  assert.equal(scoreGameAnswer(parse([['b', 'a']]), 'first', ['b', 'a']).correct, true);
  assert.throws(() => parse([['a', 'a']]));
  assert.throws(() => parse([['a', 'unknown']]));
});
for (const group of ['classic', 'spatial', 'scenes'])
  test(
    'E7.3 ' +
      group +
      ' staged templates reject forged input, retain incorrect answers and protect history',
    async () => {
      const { content, spatialFixture, sceneFixture } = await import('./engine-content');
      const { EducationalGameType } = await import('@prisma/client');
      const { parsePresentation } = await import('../apps/api/src/lib/game-play');
      await freshStudentExperienceActors();
      const student = await prisma.studentProfile.findUniqueOrThrow({
        where: { userId: actors.student.id },
      });
      const courseId = (
        await createCourse({
          title: 'Engine stages',
          description: 'Test course for stages',
          price: 0,
        })
      ).json().data.id;
      await prisma.enrollment.create({ data: { studentId: student.id, courseId } });
      const world = await prisma.educationalGameWorld.create({
        data: {
          slug: 'engine-' + randomUUID(),
          title: 'Test',
          description: 'Test',
          publishedAt: new Date(),
          allowedLevels: ['beginner'],
          courses: { create: { courseId } },
        },
      });
      const meta = {
        title: 'Path',
        titleEn: 'Path',
        description: '',
        descriptionEn: '',
        order: 0,
        image: '',
        objective: '',
        difficulty: '',
        published: true,
      };
      let revision = 0;
      const batches = { classic: [], spatial: [], scenes: [] } as Record<
        string,
        Array<import('@prisma/client').EducationalGameType>
      >;
      for (const engine of Object.values(EducationalGameType))
        batches[
          ['INTERACTIVE_STORY', 'TREASURE_HUNT'].includes(engine)
            ? 'scenes'
            : ['LANGUAGE_MAZE', 'WORD_RACING'].includes(engine)
              ? 'spatial'
              : 'classic'
        ].push(engine);
      for (const type of batches[group]) {
        const spatial = type === 'LANGUAGE_MAZE' || type === 'WORD_RACING';
        const game = await prisma.educationalGame.create({
          data: {
            type,
            worldId: world.id,
            title: type,
            description: 'Test',
            instructions: 'Test',
            createdById: actors.admin.id,
            assignments: { create: { courseId, assignedById: actors.admin.id } },
            versions: {
              create: {
                version: 1,
                publishedAt: new Date(),
                stageOnly: true,
                content:
                  type === 'INTERACTIVE_STORY' || type === 'TREASURE_HUNT'
                    ? sceneFixture(type)
                    : spatial
                      ? spatialFixture(type)
                      : { type, items: [content(type)] },
                rewardXp: 5,
                rewardCoins: 2,
                rewardCoursePoints: 1,
              },
            },
          },
          include: { versions: true },
        });
        const key = type.toLowerCase(),
          versionId = game.versions[0].id;
        const base = '/api/game-city';
        const published = await call(
          'POST',
          base + '/worlds/' + world.id + '/path/publish',
          'admin',
          {
            world: meta,
            regions: [],
            revision: revision++,
            stages: [
              {
                ...meta,
                key,
                versionId,
                required: true,
                region: null,
                needs: [],
                mode: 'ALL',
                instructions: '',
                instructionsEn: '',
              },
            ],
          }
        );
        assert.equal(published.statusCode, 200, published.body);
        const launch = () =>
          call('POST', base + '/games/' + game.id + '/attempts', 'student', { stageKey: key });
        const [one, two] = await Promise.all([launch(), launch()]);
        assert.equal(one.statusCode, 201, one.body);
        const id = one.json().data.attemptId;
        assert.equal(two.json().data.attemptId, id);
        const url = base + '/attempts/' + id;
        const post = (action: string, body: unknown = {}) =>
          call('POST', url + '/' + action, 'student', body);
        assert.equal((await post('complete')).statusCode, 409);
        assert.equal((await post('pause')).statusCode, 200);
        assert.equal((await launch()).json().data.attemptId, id);
        assert.equal((await post('resume')).statusCode, 200);
        const saved = await prisma.educationalGameAttempt.findUniqueOrThrow({ where: { id } });
        const view = parsePresentation(saved.presentation).items.first;
        const answer = (response: unknown) => post('answers', { itemId: 'first', response });
        assert.equal((await answer(randomUUID())).statusCode, 400);
        let score = 0;
        if (type === 'INTERACTIVE_STORY' || type === 'TREASURE_HUNT') {
          assert.ok(view.kind === 'choice');
          const action = (revision: number, target: string, mode = 'discover') =>
            post('spatial', { revision, kind: 'explore', target, mode });
          const answerScene = (revision: number, id: string) =>
            post('spatial', {
              revision,
              kind: 'solve',
              itemId: 'first',
              response: view.options.find((o) => o.optionId === id)!.token,
            });
          const initialScene = one.json().data.scene;
          assert.equal(initialScene.objects[0].clue, '');
          assert.equal(initialScene.objects[0].item, undefined);
          assert.equal(initialScene.journal.length, 0);
          assert.equal((await action(0, 'shell')).statusCode, 409);
          assert.equal((await action(0, 'garden', 'travel')).statusCode, 409);
          assert.equal((await answerScene(0, 'a')).statusCode, 409);
          const race = await Promise.all([action(0, 'note'), action(0, 'note')]);
          assert.deepEqual(race.map((r) => r.statusCode).sort(), [200, 409]);
          assert.equal((await action(1, 'note')).statusCode, 409);
          assert.equal((await answerScene(1, 'b')).json().data.correct, false);
          assert.equal((await answerScene(2, 'a')).json().data.correct, true);
          assert.equal((await action(3, 'sea', 'travel')).statusCode, 409);
          assert.equal(
            (
              await action(
                3,
                type === 'TREASURE_HUNT' ? 'shell' : 'garden',
                type === 'TREASURE_HUNT' ? 'discover' : 'travel'
              )
            ).statusCode,
            200
          );
          const restored = (await call('GET', url, 'student')).json().data.scene;
          assert.equal(restored.open, true);
          if (type === 'INTERACTIVE_STORY')
            assert.deepEqual(
              restored.journal.map((o: { id: string }) => o.id),
              ['note']
            );
          score = 3;
        } else if (spatial) {
          assert.ok(view.kind === 'choice');
          const move = (revision: number, steps: string[]) =>
            post('spatial', { kind: 'move', revision, steps });
          const solve = (revision: number, choice: string) =>
            post('spatial', {
              kind: 'solve',
              revision,
              itemId: 'first',
              response: view.options.find((o) => o.optionId === choice)!.token,
            });
          assert.equal((await move(0, ['left'])).statusCode, 409);
          assert.equal((await move(0, ['right', 'right'])).statusCode, 409);
          assert.equal((await solve(0, 'a')).statusCode, 409);
          assert.equal(
            (await post('spatial', { kind: 'move', revision: 0, steps: ['right'], at: 4 }))
              .statusCode,
            400
          );
          const pair = await Promise.all([move(0, ['right']), move(0, ['right'])]);
          assert.deepEqual(pair.map((r) => r.statusCode).sort(), [200, 409]);
          assert.equal((await solve(1, 'b')).json().data.correct, false);
          assert.equal((await solve(2, 'a')).json().data.correct, true);
          assert.equal((await solve(2, 'a')).statusCode, 409);
          assert.equal((await post('complete')).statusCode, 409);
          assert.equal(
            (
              await move(
                3,
                type === 'WORD_RACING' ? ['right', 'right'] : ['right', 'right', 'right']
              )
            ).json().data.state.at,
            4
          );
          score = 3;
        } else if (view.kind === 'match') {
          const [a, b] = view.pairs;
          const pair = async (wordToken: string, imageToken: string) => {
            if (type === 'MEMORY_MATCHING')
              for (const token of [wordToken, imageToken])
                assert.equal((await post('flip', { itemId: 'first', token })).statusCode, 200);
            return answer({ wordToken, imageToken });
          };
          assert.equal((await pair(a.wordToken, b.imageToken)).json().data.correct, false);
          if (type === 'MEMORY_MATCHING') {
            assert.equal(
              (await answer({ wordToken: a.wordToken, imageToken: b.imageToken })).statusCode,
              400
            );
            assert.equal((await pair(a.wordToken, a.imageToken)).json().data.correct, true);
            score += 3;
          }
          assert.equal((await pair(b.wordToken, b.imageToken)).json().data.correct, true);
          score += 3;
        } else {
          const wrong =
            view.kind === 'choice'
              ? view.options.find((o) => o.optionId === 'b')!.token
              : ['b', 'a'].map((k) => view.tokens.find((o) => o.sourceId === k)!.token);
          for (const r of await Promise.all([answer(wrong), answer(wrong)]))
            assert.equal(r.json().data.correct, false);
        }
        assert.equal((await call('GET', url, 'student')).json().data.score, score);
        const [done, repeated] = await Promise.all([post('complete'), post('complete')]);
        assert.equal(done.json().data.score, score);
        assert.equal(repeated.json().data.score, score);
        assert.equal(
          await prisma.studentRewardEvent.count({
            where: { sourceKey: 'game_complete:' + student.id + ':' + game.id },
          }),
          1
        );
        await prisma.course.update({
          where: { id: courseId },
          data: { subscriptionEndsAt: new Date(0) },
        });
        assert.equal((await launch()).statusCode, 403);
        assert.equal((await call('GET', url + '/result', 'student')).json().data.score, score);
        await prisma.course.update({ where: { id: courseId }, data: { subscriptionEndsAt: null } });
      }
    }
  );

for (const type of ['LANGUAGE_MAZE', 'WORD_RACING', 'INTERACTIVE_STORY', 'TREASURE_HUNT'] as const)
  test(
    (['INTERACTIVE_STORY', 'TREASURE_HUNT'].includes(type) ? 'E7.3.3 ' : 'E7.3.2 ') +
      type +
      ' authoring, three layouts, recovery, time and assessed retakes',
    async () => {
      const scene = type === 'INTERACTIVE_STORY' || type === 'TREASURE_HUNT';
      const { sceneFixture, spatialFixture } = await import('./engine-content');
      await freshStudentExperienceActors();
      const student = await prisma.studentProfile.findUniqueOrThrow({
        where: { userId: actors.student.id },
      });
      const courseId = (
        await createCourse({ title: 'Spatial games', description: 'Engine test course', price: 0 })
      ).json().data.id;
      await prisma.enrollment.create({ data: { courseId, studentId: student.id } });
      const world = await prisma.educationalGameWorld.create({
        data: {
          slug: 'map-' + randomUUID(),
          title: 'Test',
          description: 'Test',
          publishedAt: new Date(),
          allowedLevels: ['beginner'],
          courses: { create: { courseId } },
        },
      });
      const base = '/api/game-city';
      const create = await call('POST', base + '/games', 'admin', {
        type,
        title: type,
        description: 'Test',
        instructions: 'Test',
        worldId: world.id,
      });
      assert.equal(create.statusCode, 201, create.body);
      const gameId = create.json().data.id,
        path = base + '/games/' + gameId;
      const start = (body: unknown) => call('POST', path + '/attempts', 'student', body);
      const first = scene ? sceneFixture(type) : spatialFixture(type);
      if (scene) {
        const sample = sceneFixture(type, 1);
        const [home, end] = sample.board.scenes;
        for (const scenes of [
          [{ ...home, routes: [{ ...home.routes[0], to: 'home' }] }, end],
          [{ ...home, objects: home.objects.map((o) => ({ ...o, x: 99 })) }, end],
          [home],
          [{ ...home, objects: [home.objects[0], home.objects[0]] }, end],
          [{ ...home, objects: [] }, end],
          [{ ...home, objects: home.objects.map((o) => ({ ...o, after: 'shell' })) }, end],
        ]) {
          const bad = await call('POST', path + '/versions', 'admin', {
            content: { ...sample, board: { ...sample.board, scenes } },
          });
          assert.equal(bad.statusCode, 400, bad.body);
        }
      }
      const preview = base + '/spatial/preview';
      assert.equal(
        (await call('POST', preview, 'student', { type, content: first })).statusCode,
        403
      );
      assert.equal(
        (await call('POST', preview, 'admin', { type, content: first })).statusCode,
        200
      );
      assert.equal(
        await prisma.educationalGameAttempt.count({ where: { version: { gameId } } }),
        0
      );
      for (const patch of [
        { rows: ['S##.E', '#####'] },
        { checks: [{ id: 'first', required: true, at: 88 }] },
        { gates: [{ id: 'bad', at: 2 }] },
        {
          checks: [{ id: 'first', required: true, at: 2 }],
          gates: [{ id: 'first', at: 1 }],
          rows: ['S...E', '#####'],
        },
        { rows: ['S.S.E', '.....'] },
      ]) {
        const res = await call('POST', path + '/versions', 'admin', {
          content: { ...first, board: { ...first.board, ...patch } },
        });
        assert.equal(res.statusCode, 400, res.body);
      }
      const play = async (
        data: {
          attemptId: string;
          content: {
            items: {
              options?: { token: string; label: string }[];
              tokens?: { token: string; text: string }[];
            }[];
          };
        },
        variant: number
      ) => {
        const url = base + '/attempts/' + data.attemptId;
        const act = (payload: unknown) => call('POST', url + '/spatial', 'student', payload);
        const right = { kind: 'move', revision: 0, steps: ['right'] };
        assert.equal((await call('POST', url + '/spatial', 'outsider', right)).statusCode, 404);
        if (scene) {
          let revision = 0;
          async function go(target: string, mode = 'discover') {
            const result = await act({ kind: 'explore', mode, target, revision: revision++ });
            assert.equal(result.statusCode, 200, result.body);
          }
          await go('note');
          const correct = data.content.items[0].options!.find((o) => o.label === 'بَ')!;
          assert.equal(
            (
              await act({
                kind: 'solve',
                itemId: 'first',
                revision: revision++,
                response: correct.token,
              })
            ).json().data.correct,
            true
          );
          await go('shell');
          if (type === 'INTERACTIVE_STORY' || variant)
            await go(variant === 1 && type === 'INTERACTIVE_STORY' ? 'sea' : 'garden', 'travel');
          if (variant === 2) {
            await go('sun');
            const response = ['هَذِهِ', 'شَمْسٌ'].map(
              (text) => data.content.items[1].tokens!.find((t) => t.text === text)!.token
            );
            assert.equal(
              (
                await act({ kind: 'solve', itemId: 'second', revision: revision++, response })
              ).json().data.correct,
              true
            );
            await go('sea', 'travel');
          }
          const result = await call('POST', url + '/complete', 'student', {});
          assert.equal(result.statusCode, 200, result.body);
          assert.equal(result.json().data.score, variant === 2 ? 6 : 3);
          return;
        }
        assert.equal((await act(right)).statusCode, 200);
        const item = data.content.items[0];
        const response = item.tokens
          ? ['هَذِهِ', 'شَمْسٌ'].map((text) => item.tokens!.find((t) => t.text === text)!.token)
          : item.options!.find((o) => o.label === 'بَ')!.token;
        const solved = await act({ kind: 'solve', revision: 1, itemId: 'first', response });
        assert.equal(solved.json().data.correct, true, solved.body);
        assert.equal((await call('GET', url, 'student')).json().data.state.revision, 2);
        const finish = await act({
          kind: 'move',
          revision: 2,
          steps:
            variant === 1
              ? ['down', 'right', 'right', 'right']
              : type === 'WORD_RACING'
                ? ['right', 'right']
                : ['right', 'right', 'right'],
        });
        assert.equal(finish.statusCode, 200, finish.body);
        const complete = await call('POST', url + '/complete', 'student', {});
        assert.equal(complete.statusCode, 200, complete.body);
        assert.equal(complete.json().data.score, 3);
      };
      let assignmentId = '',
        pinned = '';
      for (const variant of [0, 1, 2]) {
        const config = scene ? sceneFixture(type, variant) : spatialFixture(type, variant);
        if (!scene && variant === 2)
          config.items = [{ ...first.items[0], imageUrl: '/stitch/lesson_sun_3d.png' }];
        const draft = await call('POST', path + '/versions', 'admin', {
          content: config,
          reward: { xp: 2, coins: 1, coursePoints: 1 },
        });
        assert.equal(draft.statusCode, 201, draft.body);
        if (!variant) {
          pinned = draft.json().data.id;
          assert.equal((await start({})).statusCode, 404);
        }
        await reviewGame(gameId, variant + 1);
        const published = await call(
          'POST',
          path + '/versions/' + (variant + 1) + '/publish',
          'admin'
        );
        assert.equal(published.statusCode, 200, published.body);
        if (!variant) {
          await call('POST', path + '/assignments/' + courseId, 'admin');
          const session = await fixtureSession(courseId, 'Homework');
          const route = '/api/teacher/batch-b/sessions/' + session.id + '/games';
          assert.equal(
            (await call('POST', route, 'teacher', { gameId, mode: 'CLASSROOM' })).statusCode,
            400
          );
          const assigned = await call('POST', route, 'teacher', {
            gameId,
            mode: 'HOMEWORK',
            studentId: student.id,
            assessed: true,
            maxAttempts: 2,
          });
          assert.equal(assigned.statusCode, 201, assigned.body);
          assignmentId = (await call('GET', base + '/homework', 'student')).json().data[0]
            .assignmentId;
        }
        const launched = await start({ recover: true });
        assert.equal(launched.statusCode, 201, launched.body);
        await play(launched.json().data, variant);
      }
      assert.equal(
        await prisma.studentRewardEvent.count({
          where: { sourceKey: 'game_complete:' + student.id + ':' + gameId },
        }),
        1
      );
      const practice = await start({ recover: true });
      const attemptId = practice.json().data.attemptId;
      await prisma.parentChildControl.upsert({
        where: { studentId: student.id },
        create: { studentId: student.id, dailyGameMinutes: 1 },
        update: { dailyGameMinutes: 1 },
      });
      await prisma.studentGameTimeInterval.updateMany({
        where: { attemptId },
        data: { startedAt: new Date(Date.now() - 90000), lastActivity: new Date() },
      });
      assert.equal(
        (
          await call('POST', base + '/attempts/' + attemptId + '/spatial', 'student', {
            kind: 'move',
            revision: 0,
            steps: ['right'],
          })
        ).statusCode,
        403
      );
      for (const attemptNo of [1, 2]) {
        if (attemptNo === 2) {
          assert.equal((await start({ assignmentId, attemptNo })).statusCode, 403);
          assert.equal(
            (
              await call('POST', '/api/homework/academic/game/' + assignmentId, 'teacher', {
                action: 'AUTHORIZE',
                studentId: student.id,
                reason: 'Retake test',
              })
            ).statusCode,
            200
          );
        }
        const homework = await start({ assignmentId, attemptNo });
        assert.equal(homework.statusCode, 201, homework.body);
        const data = homework.json().data;
        assert.equal(data.assignmentId, assignmentId);
        assert.equal(
          (await prisma.educationalGameAttempt.findUniqueOrThrow({ where: { id: data.attemptId } }))
            .versionId,
          pinned
        );
        await play(data, 0);
      }
    }
  );

test('E7.4.1 library snapshots, import validation, review and protected asset delivery', async () => {
  await freshStudentExperienceActors();
  const { v2: cloud } = await import('cloudinary');
  const { Writable } = await import('node:stream');
  const { config } = await import('../apps/api/src/config');
  const { decodeAsset } = await import('../apps/api/src/lib/studio-media');
  const orig = { ...config },
    upload = cloud.uploader.upload_stream,
    sign = cloud.utils.private_download_url;
  const root = '/api/game-city/studio';
  const review = (id: string, status: string) =>
    call('POST', root + '/review', 'admin', { id, status, feedback: 'Local fixture' });
  const release = async (id: string) => {
    for (const state of ['REVIEW', 'APPROVED', 'PUBLISHED']) {
      const r = await review(id, state);
      assert.equal(r.statusCode, 200, r.body);
    }
  };
  const file = async (bytes: Buffer, rights = 'ORIGINAL', mime = 'image/png') => {
    const details = {
      title: 'Local picture',
      category: 'Object',
      metadata: {
        source: 'Local fixture',
        rights,
        license: '',
        use: 'test',
        evidence: 'isolated',
        alt: 'بَ',
        anchorX: 0.5,
        anchorY: 1,
        decorative: false,
        tags: 'test',
        transcript: 'بَ',
        language: 'ar',
      },
    };
    return app.inject({
      method: 'POST',
      url: root + '/assets',
      remoteAddress,
      headers: {
        authorization: 'Bearer ' + actors.admin.token,
        'content-type': 'multipart/form-data; boundary=bound',
      },
      payload: Buffer.concat([
        Buffer.from(
          '--bound\r\nContent-Disposition: form-data; name="details"\r\n\r\n' +
            JSON.stringify(details) +
            '\r\n--bound\r\nContent-Disposition: form-data; name="file"; filename="test.png"\r\nContent-Type: ' +
            mime +
            '\r\n\r\n'
        ),
        bytes,
        Buffer.from('\r\n--bound--\r\n'),
      ]),
    });
  };
  const data = await (
    await import('sharp')
  )
    .default({ create: { width: 2, height: 3, channels: 4, background: '#fff0' } })
    .png()
    .toBuffer();
  const wav = Buffer.alloc(60);
  wav.write('RIFF');
  wav.writeUInt32LE(52, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(16, 40);
  assert.equal((await decodeAsset(wav, 'audio/wav')).info.duration, 0.001);
  await assert.rejects(decodeAsset(wav.subarray(0, 48), 'audio/wav'));
  await assert.rejects(decodeAsset(data, 'image/jpeg'));
  Object.assign(config, {
    CLOUDINARY_API_KEY: 'local',
    CLOUDINARY_API_SECRET: 'local',
    CLOUDINARY_CLOUD_NAME: 'local',
  });
  Object.assign(cloud.uploader, {
    upload_stream: (
      opts: { public_id: string; resource_type: string; type: string; overwrite: boolean },
      cb: (e: null, val: object) => void
    ) =>
      new Writable({
        write(_c, _e, next) {
          next();
        },
        final(next) {
          assert.equal(opts.type, 'authenticated');
          assert.equal(opts.overwrite, false);
          cb(null, { ...opts, format: opts.resource_type === 'video' ? 'wav' : 'webp' });
          next();
        },
      }),
  });
  Object.assign(cloud.utils, { private_download_url: () => 'https://example.test/signed' });
  try {
    assert.equal((await file(Buffer.from('<svg/>'))).statusCode, 400);
    const bad = await file(data, 'UNKNOWN');
    assert.equal(bad.statusCode, 200, bad.body);
    await review(bad.json().data.id, 'REVIEW');
    assert.equal((await review(bad.json().data.id, 'APPROVED')).statusCode, 400);
    assert.equal((await review(bad.json().data.id, 'CHANGES')).statusCode, 200);
    const audio = await file(wav, 'ORIGINAL', 'audio/wav');
    assert.equal(audio.statusCode, 200, audio.body);
    await release(audio.json().data.id);
    const saved = await file(data);
    assert.equal(saved.statusCode, 200, saved.body);
    const asset = saved.json().data;
    assert.equal(asset.payload.width, 2);
    assert.equal((await call('GET', root + '/assets/' + asset.id, 'teacher')).statusCode, 403);
    assert.equal(
      (await call('GET', root + '/assets/' + asset.id, 'admin')).json().data,
      'https://example.test/signed'
    );
    await release(asset.id);
    const content = {
      type: 'LETTER_RECOGNITION',
      items: [
        {
          id: 'letter',
          prompt: 'بَ',
          points: 2,
          imageUrl: asset.payload.ref,
          options: [
            { id: 'a', label: 'بَ' },
            { id: 'b', label: 'بُ' },
          ],
          answerId: 'a',
        },
      ],
    };
    const document = {
      schema: 1,
      title: 'فَتْحَة',
      category: 'Letter',
      metadata: { level: 'Test' },
      kind: 'ACTIVITY',
      payload: content,
    };
    const exchange = (body: unknown) => call('POST', root + '/exchange', 'admin', body);
    assert.equal(
      (await exchange({ save: true, document: { ...document, schema: 2 } })).statusCode,
      400
    );
    assert.equal(
      (
        await exchange({
          save: true,
          document: {
            ...document,
            payload: {
              ...content,
              items: [{ ...content.items[0], imageUrl: 'https://localhost/p.png' }],
            },
          },
        })
      ).statusCode,
      400
    );
    assert.equal((await exchange({ save: false, document })).statusCode, 200);
    const keyed={...document,title:'Import probe',metadata:{importKey:'e743-review-probe'}};
    assert.equal((await exchange({save:false,document:keyed})).json().existing,undefined);
    const imported=(await exchange({save:true,document:keyed})).json().data;
    assert.equal(imported.status,'DRAFT');
    assert.equal((await exchange({save:true,document:keyed})).json().data.id,imported.id);
    assert.equal((await exchange({save:false,document:{...keyed,title:'Changed'}})).statusCode,409);
    assert.equal((await review(imported.id,'REVIEW')).statusCode,200);
    assert.equal((await review(imported.id,'APPROVED')).statusCode,400);
    assert.equal((await review(imported.id,'PUBLISHED')).statusCode,409);
    assert.equal((await exchange({save:false,document:{...keyed,metadata:{...keyed.metadata,curriculumNodeId:'missing'}}})).statusCode,400);
    const original = (await exchange({ save: true, document })).json().data;
    assert.equal(original.status, 'DRAFT');
    assert.equal((await review(original.id, 'PUBLISHED')).statusCode, 409);
    await release(original.id);
    const edit = await exchange({
      save: true,
      previous: original.id,
      document: { ...document, title: 'Revision' },
    });
    assert.equal(edit.json().data.revision, 2);
    assert.equal((await review(asset.id, 'ARCHIVED')).statusCode, 409);
    const listing = await call(
      'GET',
      root + '/?category=Letter&level=Test&q=' + encodeURIComponent(document.title),
      'admin'
    );
    assert.equal(listing.statusCode, 200, listing.body);
    assert.equal(listing.json().data.rows[0].payload.items[0].prompt, 'بَ');
    assert.equal((await call('GET', root + '/', 'student')).statusCode, 403);
    const world = await prisma.educationalGameWorld.create({
      data: {
        title: 'Studio',
        slug: 'studio-' + randomUUID(),
        description: 'Local',
        allowedLevels: ['beginner'],
      },
    });
    const game = await prisma.educationalGame.create({
      data: {
        title: 'Test',
        type: content.type,
        worldId: world.id,
        createdById: actors.admin.id,
        description: 'Test',
        instructions: 'Test',
      },
    });
    const path = '/api/game-city/games/' + game.id + '/versions';
    const draft = await call('POST', path, 'admin', {
      content,
      sources: [{ revisionId: original.id, itemId: 'letter' }],
    });
    assert.equal(draft.statusCode, 201, draft.body);
    assert.equal((await call('POST', path + '/1/publish', 'admin')).statusCode, 400);
    await reviewGame(game.id);
    assert.equal((await call('POST', path + '/1/publish', 'admin')).statusCode, 200);
    assert.equal((await review(original.id, 'ARCHIVED')).statusCode, 409);
    assert.deepEqual(
      (await call('GET', root + '/version/' + draft.json().data.id, 'admin')).json().data.payload,
      content
    );
    const count = await prisma.educationalGameAttempt.count();
    assert.equal((await call('POST', root + '/preview', 'student', content)).statusCode, 403);
    const result = await call('POST', root + '/preview', 'admin', content);
    assert.equal(result.statusCode, 200, result.body);
    assert.equal(result.json().data.content.items[0].imageUrl, 'https://example.test/signed');
    const { content: example, sceneFixture, spatialFixture } = await import('./engine-content');
    const { EducationalGameType } = await import('@prisma/client');
    for (const type of Object.values(EducationalGameType)) {
      const sample =
        type === 'INTERACTIVE_STORY' || type === 'TREASURE_HUNT'
          ? sceneFixture(type)
          : type === 'WORD_RACING' || type === 'LANGUAGE_MAZE'
            ? spatialFixture(type)
            : { type, items: [example(type)] };
      const config = JSON.parse(
        JSON.stringify(sample).replaceAll('/stitch/test-only.wav', audio.json().data.payload.ref)
      );
      const sim = await call('POST', root + '/preview', 'admin', config);
      assert.equal(sim.statusCode, 200, sim.body);
      const { presentation, content: view } = sim.json().data;
      if (type === 'LETTER_RECOGNITION') {
        const check = await call('POST', root + '/try', 'admin', {
          config,
          presentation,
          itemId: 'first',
          response: view.items[0].options.find((o: { label: string }) => o.label === 'بَ').token,
        });
        assert.equal(check.json().data.correct, true, check.body);
      }
    }
    assert.equal(await prisma.educationalGameAttempt.count(), count);
  } finally {
    Object.assign(config, orig);
    cloud.uploader.upload_stream = upload;
    cloud.utils.private_download_url = sign;
  }
});

test('adventurer initialization, equipment ownership, slot serialization and removal',async()=>{
 await freshStudentExperienceActors();
 const url='/api/student-experience/profile/adventurer';
 const userId=actors.student.id;
 const patch=(payload:object,account=userId)=>app.inject({url,method:'PATCH',remoteAddress,headers:{authorization:'Bearer '+actors.student.token,'x-appearance-account':account},payload});
 assert.equal((await call('GET',url,'parent')).statusCode,403);
 assert.equal((await patch({action:'choose',hero:'boy'},actors.outsider.id)).statusCode,409);
 assert.equal((await patch({action:'initialize',hero:'girl'})).json().data.hero,'girl');
 assert.equal((await patch({action:'initialize',hero:'boy'})).json().data.hero,'girl');
 assert.equal((await call('GET',url,'outsider')).json().data.hero,null);
 const {id:studentId}=await prisma.studentProfile.findUniqueOrThrow({where:{userId}});
 const items=await Promise.all(['teal','gold'].map(color=>prisma.studentCosmeticItem.create({data:{kind:'AVATAR',name:color,approved:true,imageUrl:'/game-art/v1/wardrobe-'+color+'.webp'}})));
 const equip=(itemId:string|null,slot='scarf')=>patch({action:'equip',slot,itemId});
 assert.equal((await equip(items[0].id)).statusCode,403);
 await prisma.studentCosmeticOwnership.createMany({data:items.map(item=>({studentId,itemId:item.id}))});
 assert.equal((await equip(items[0].id,'pin')).statusCode,403);
 const both=await Promise.all(items.map(item=>equip(item.id)));
 assert.deepEqual(both.map(res=>res.statusCode),[200,200]);
 const selected=()=>prisma.studentCosmeticOwnership.findMany({where:{studentId,adventureSlot:'scarf'}});
 assert.equal((await selected()).length,1);
 assert.equal((await equip(null)).statusCode,200);
 assert.equal((await selected()).length,0);
 await equip(items[0].id);
 await prisma.studentCosmeticOwnership.delete({where:{studentId_itemId:{studentId,itemId:items[0].id}}});
 assert.equal((await call('GET',url,'student')).json().data.items.some((item:{equipped:boolean})=>item.equipped),false);
 assert.equal((await patch({action:'reset'})).json().data.hero,'boy');
});
test('Pet layers require a live owned pet and a compatible owned product; evolution and revocation preserve history', async () => {
  await freshStudentExperienceActors();
  const student = await prisma.studentProfile.findUniqueOrThrow({
    where: { userId: actors.student.id },
  });
  const studentId = student.id;
  const definition = await prisma.petDefinition.create({
    data: {
      name: 'Local fox',
      description: 'fixture',
      published: true,
      imageUrl: '/game-art/pets/fox-0.webp',
    },
  });
  const definitionId = definition.id;
  const grant = { studentId, definitionId,reason:'Local verification' };
  assert.equal((await call('POST', '/api/pets/admin/grants', 'student', grant)).statusCode, 403);
  const petId = (await call('POST', '/api/pets/admin/grants', 'admin', grant)).json().data.id;
  const select = () => call('POST', '/api/pets/select', 'student', { definitionId });
  assert.equal((await select()).statusCode, 200);
  const items = await Promise.all(
    ['wardrobe-teal', 'travel-badge', 'interface-star'].map((name) =>
      prisma.rewardStoreItem.create({
        data: {
          kind: 'PET_ACCESSORY',
          name,
          description: 'local',
          imageUrl: '/game-art/v1/' + name + '.webp',
        },
      })
    )
  );
  const url = '/api/pets/' + petId + '/accessory';
  const equip = (itemId: string | null) => call('PATCH', url, 'student', { itemId });
  const read = async () => (await call('GET', '/api/pets/companion', 'student')).json().data;
  assert.equal((await equip(items[0].id)).statusCode, 403);
  await prisma.studentStoreOwnership.createMany({
    data: items.map((i) => ({ studentId, itemId: i.id })),
  });
  assert.equal((await call('PATCH', url, 'outsider', { itemId: items[0].id })).statusCode, 403);
  assert.equal((await call('GET', '/api/pets/companion', 'parent')).statusCode, 403);
  assert.equal((await equip(items[2].id)).statusCode, 403);
  const both = await Promise.all(items.slice(0, 2).map((i) => equip(i.id)));
  assert.equal((await read()).layers.length,2);
  assert.equal((await call("PATCH",url,"student",{itemId:items[0].id,slot:"badge"})).statusCode,403);
  assert.equal((await call("PATCH",url,"student",{itemId:null,slot:"collar"})).statusCode,200);
  assert.deepEqual((await read()).layers,[items[1].imageUrl]);
  assert.deepEqual(
    both.map((r) => r.statusCode),
    [200, 200]
  );
  assert.equal(
    await prisma.studentStoreSelection.count({ where: { studentId, kind: 'PET_ACCESSORY' } }),
    1
  );
  await equip(null);
  assert.equal((await read()).accessory, null);
  await equip(items[0].id);
  await prisma.petEvolutionStage.create({
    data: {
      definitionId,
      stage: 2,
      title: 'Growth',
      description: 'local',
      minimumXp: 1,
      published: true,
      imageUrl: '/game-art/pets/fox-5.webp',
    },
  });
  await prisma.studentProfile.update({ where: { id: studentId }, data: { totalPoints: 1 } });
  const grow = () =>
    call('POST', '/api/reward-collection/pets/' + petId + '/evolve', 'student', { targetStage: 2 });
  await Promise.all([grow(), grow()]);
  assert.equal((await read()).imageUrl, '/game-art/pets/fox-5.webp');
  assert.equal((await read()).accessory, null);
  assert.equal((await equip(items[0].id)).statusCode, 403);
  await equip(items[1].id);
  assert.equal((await read()).accessory, items[1].imageUrl);
  await prisma.studentStoreOwnership.delete({
    where: { studentId_itemId: { studentId, itemId: items[1].id } },
  });
  assert.equal((await read()).accessory, null);
  await prisma.studentPet.update({
    where: { id: petId },
    data: { selected: false, revokedAt: new Date() },
  });
  assert.equal(await read(), null);
  assert.equal((await select()).statusCode, 403);
  await call('POST', '/api/pets/admin/grants', 'admin', grant);
  await select();
  await grow();
  assert.equal((await read()).imageUrl, '/game-art/pets/fox-5.webp');
  assert.equal(await prisma.studentPetEvolution.count({ where: { petId } }), 1);
});
test('Local pet repurchase retains earned stage and refund serializes against accessory selection', async () => {
  await freshStudentExperienceActors();
  const { id: studentId } = await prisma.studentProfile.update({
    where: { userId: actors.student.id },
    data: { totalPoints: 2 },
  });
  await prisma.studentRewardEvent.create({
    data: { studentId, sourceKey: randomUUID(), event: 'test_approved_activity', coins: 60 },
  });
  const product = await prisma.rewardStoreItem.create({
    data: {
      kind: 'PET',
      name: 'Local pet',
      description: 'fixture',
      published: true,
      priceCoins: 10,
    },
  });
  const layer = await prisma.rewardStoreItem.create({
    data: {
      kind: 'PET_ACCESSORY',
      name: 'Local badge',
      description: 'fixture',
      published: true,
      priceCoins: 3,
      imageUrl: '/game-art/v1/travel-badge.webp',
    },
  });
  const { id: definitionId } = await prisma.petDefinition.create({
    data: {
      name: 'Local fox',
      description: 'fixture',
      imageUrl: '/game-art/pets/fox-0.webp',
      published: true,
      storeItemId: product.id,
      stages: {
        create: {
          stage: 2,
          minimumXp: 1,
          title: 'Local',
          description: 'fixture',
          imageUrl: '/game-art/pets/fox-5.webp',
          published: true,
          rewardCoins: 2,
        },
      },
    },
  });
  const buy = async (itemId: string) => {
    const res = await call('POST', '/api/reward-store/purchases', 'student', {
      itemId,
      idempotencyKey: randomUUID(),
    });
    assert.equal(res.statusCode, 201, res.body);
    return res.json().data.id;
  };
  const refund = (id: string) =>
    call('POST', '/api/reward-store/admin/purchases/' + id + '/refund', 'admin',{reason:'Local verification'});
  const select = () => call('POST', '/api/pets/select', 'student', { definitionId });
  const unavailable=await call('POST','/api/reward-store/purchases','student',{itemId:layer.id,idempotencyKey:randomUUID()});
  assert.equal(unavailable.statusCode,409);
  const purchase = await buy(product.id);
  const pin = await buy(layer.id);
  const petId = (await select()).json().data.id;
  const grow = () =>
    call('POST', '/api/reward-collection/pets/' + petId + '/evolve', 'student', { targetStage: 2 });
  const event = (await grow()).json().data;
  assert.equal(event.toStage, 2);
  const [returned, equipped] = await Promise.all([
    refund(pin),
    call('PATCH', '/api/pets/' + petId + '/accessory', 'student', { itemId: layer.id }),
  ]);
  assert.equal(returned.statusCode, 200);
  assert.ok([200, 403].includes(equipped.statusCode));
  assert.equal((await call('GET', '/api/pets/companion', 'student')).json().data.accessory, null);
  assert.equal((await refund(purchase)).statusCode, 200);
  assert.equal((await select()).statusCode, 403);
  const secondPurchase=await buy(product.id);
  const restored = (await select()).json().data;
  assert.equal(restored.id, petId);
  assert.equal(restored.stage, 2);
  assert.equal((await grow()).json().data.id, event.id);
  await prisma.petEvolutionStage.create({data:{definitionId,stage:3,title:'Local race',description:'Local',minimumXp:1,published:true,imageUrl:'/game-art/pets/fox-5.webp',rewardCoins:1}});
  const [replay,revoked,newStage]= await Promise.all([grow(),refund(secondPurchase),call('POST','/api/reward-collection/pets/'+petId+'/evolve','student',{targetStage:3})]);
  assert.ok([200,201,404].includes(newStage.statusCode),newStage.body);
  const advanced=Number(newStage.statusCode!==404);
  assert.equal(await prisma.studentPetEvolution.count({where:{petId,toStage:3}}),advanced);
  assert.equal(await prisma.studentRewardEvent.count({where:{sourceKey:'pet_evolution:'+petId+':3'}}),advanced);
  assert.ok([200,201,404].includes(replay.statusCode));
  assert.equal(revoked.statusCode,200);
  assert.equal((await select()).statusCode,403);
  assert.equal(await prisma.studentPetEvolution.count({where:{petId,toStage:2}}),1);
  assert.equal(await prisma.studentPetEvolution.count({where:{petId}}),1+advanced);
  assert.equal(
    await prisma.studentRewardEvent.count({
      where: { sourceKey: 'pet_evolution:' + petId + ':2' },
    }),
    1
  );
});
async function publishLinked(item:{id:string,kind:string,name:string,description:string,imageUrl:string,priceCoins:number,allowedLevels:string[]}){
 const {id,kind,name,description,imageUrl,priceCoins,allowedLevels}=item;
 const published=await call('PATCH','/api/reward-store/admin/items/'+id,'admin',{kind,name,description,imageUrl,priceCoins,allowedLevels,published:true});
 assert.equal(published.statusCode,200,published.body);
}
test('E754 orphan deliveries and invalid cosmetics leave no receipts or debits',async()=>{
 await freshStudentExperienceActors();
 const {id:studentId}=await prisma.studentProfile.findUniqueOrThrow({where:{userId:actors.student.id}});
 await prisma.studentRewardEvent.create({data:{studentId,sourceKey:randomUUID(),event:'test_approved_activity',coins:10}});
 for(const kind of ['PET','CARD','AVATAR','PET_ACCESSORY'] as const){
  const data={kind,name:kind,description:'Local orphan',published:true,priceCoins:5};
  assert.equal((await call('POST','/api/reward-store/admin/items','admin',data)).statusCode,400);
  const {id:itemId}=await prisma.rewardStoreItem.create({data});
  const res=await call('POST','/api/reward-store/purchases','student',{itemId,idempotencyKey:randomUUID()});
  assert.equal(res.statusCode,409,res.body);
  assert.equal(await prisma.studentStorePurchase.count({where:{studentId,itemId}}),0);
  assert.equal(await prisma.studentStoreOwnership.count({where:{studentId,itemId}}),0);
 }
 assert.equal(await prisma.studentRewardEvent.count({where:{studentId,event:'store_purchase'}}),0);
 const {id:itemId}=await prisma.rewardStoreItem.create({data:{kind:'CELEBRATION',name:'Fixture',description:'Local',published:true,priceCoins:5}});
 const buy=()=>call('POST','/api/reward-store/purchases','student',{itemId,idempotencyKey:key});
 const key=randomUUID();
 const results=await Promise.all([buy(),buy()]);
 assert.deepEqual(results.map(x=>x.statusCode),[201,201]);
 const purchase=results[0].json().data;
 assert.equal(results[1].json().data.id,purchase.id);
 await prisma.rewardStoreItem.update({where:{id:itemId},data:{priceCoins:7}});
 const refund=()=>call('POST','/api/reward-store/admin/purchases/'+purchase.id+'/refund','admin',{reason:'Original paid value'});
 const refunds=await Promise.all([refund(),refund()]);
 assert.deepEqual(refunds.map(x=>x.statusCode).sort(),[200,409]);
 assert.equal((await prisma.studentRewardEvent.findUniqueOrThrow({where:{id:refunds.find(x=>x.statusCode===200)!.json().data.refundEventId}})).coins,5);
 assert.equal(await prisma.auditEvent.count({where:{action:'VIRTUAL_REFUND',targetId:purchase.id,actorId:actors.admin.id}}),1);
});

test('E754 two PIN returns isolate delegated companions and appearance',async()=>{
 await freshStudentExperienceActors();
 const {id:parentId}=await prisma.parentProfile.findUniqueOrThrow({where:{userId:actors.parent.id}});
 const password='Local!'+randomUUID()+'Aa9';
 await prisma.user.update({where:{id:actors.parent.id},data:{passwordHash:await (await import('bcryptjs')).default.hash(password,4)}});
 assert.equal((await call('PUT','/api/parent/pin','parent',{pin:'246813',password})).statusCode,200);
 const origin='http://localhost:3000';
 let headers:Record<string,string>={origin,authorization:'Bearer '+actors.parent.token};
 const cookie=(cookies:string[],name:string)=>cookies.find(x=>x.startsWith(name+'='))!.split(';')[0];
 for(const [key,hero,name] of [['student','girl','Rima'],['outsider','boy','Badr']] as const){
 const userId=actors[key].id;
 const {id:studentId}=await prisma.studentProfile.update({where:{userId},data:{parentId,adventurer:hero}});
 const {id:definitionId}=await prisma.petDefinition.create({data:{name,description:'Local fixture',imageUrl:'/stitch/pet_rabbit_3d.png',published:true}});
 await prisma.studentPet.create({data:{studentId,definitionId,name,selected:true,source:'GRANT',grantedById:actors.admin.id}});
 const switched=await app.inject({method:'POST',url:'/api/parent/switch/'+studentId,headers});
 assert.equal(switched.statusCode,200,switched.body);
 const jar=switched.headers['set-cookie'] as string[];
 const read=async(url:string)=>(await app.inject({method:'GET',url,headers:{origin,cookie:cookie(jar,'midad_session')}})).json().data;
 assert.equal((await read('/api/pets/companion')).name,name);
 assert.equal((await read('/api/student-experience/room')).userId,userId);assert.equal((await read('/api/student-experience/room')).pet.name,name);
 assert.equal((await read('/api/student-experience/profile/adventurer')).hero,hero);
 const back=await app.inject({method:'POST',url:'/api/parent/return',headers:{origin,cookie:cookie(jar,'midad_parent_delegation')},payload:{pin:'246813'}});
 assert.equal(back.statusCode,200,back.body);
 headers={origin,cookie:cookie(back.headers['set-cookie'] as string[],'midad_session')};
 }
});
test('E754 academy wall time round trip preserves seconds, offsets and DST folds',async()=>{
 const {challengeWall,challengeInstant}=await import('../apps/web/src/components/admin/challengeTime');
 const iso='2026-12-31T22:05:17.567Z';
 assert.equal(challengeWall(iso,'Asia/Riyadh'),'2027-01-01T01:05');
 assert.equal(challengeInstant('2027-01-01T01:05','Asia/Riyadh',iso),iso);
 assert.equal(challengeInstant('2027-01-01T01:06','Asia/Riyadh',iso),'2026-12-31T22:06:00.000Z');
 assert.throws(()=>challengeInstant('2026-03-08T02:15','America/New_York'));
 assert.throws(()=>challengeInstant('2026-11-01T01:30','America/New_York'));
});
test('E754 stale prices and concurrent identity changes cannot misdeliver or spend twice',async()=>{
 await freshStudentExperienceActors();
 const {id:studentId}=await prisma.studentProfile.findUniqueOrThrow({where:{userId:actors.student.id}});
 await prisma.studentRewardEvent.create({data:{studentId,sourceKey:randomUUID(),event:'test_approved_activity',coins:15}});
 const base={name:'Local',description:'Local preview',kind:'CELEBRATION' as const,published:true,priceCoins:10};
 const item=await prisma.rewardStoreItem.create({data:base});
 const path='/api/reward-store/admin/items/'+item.id;
 const buy=()=>call('POST','/api/reward-store/purchases','student',{itemId:item.id,expectedVersion:item.updatedAt.toISOString(),idempotencyKey:randomUUID()});
 const [sale,edit]=await Promise.all([buy(),call('PATCH',path,'admin',{...base,kind:'CARD',published:false})]);
 assert.ok([200,409].includes(edit.statusCode),edit.body);
 if(edit.statusCode===200){
 assert.equal(sale.statusCode,404);
 assert.equal(await prisma.studentStorePurchase.count({where:{studentId}}),0);
 }else{
 assert.equal(sale.statusCode,201,sale.body);
 assert.equal((await prisma.rewardStoreItem.findUniqueOrThrow({where:{id:item.id}})).kind,'CELEBRATION');
 }
 const changed=await prisma.rewardStoreItem.create({data:base});
 await prisma.rewardStoreItem.update({where:{id:changed.id},data:{priceCoins:2,updatedAt:new Date(changed.updatedAt.getTime()+5000)}});
 const stale=await call('POST','/api/reward-store/purchases','student',{itemId:changed.id,expectedVersion:changed.updatedAt.toISOString(),idempotencyKey:randomUUID()});
 assert.equal(stale.statusCode,409);
 assert.equal(await prisma.studentStoreOwnership.count({where:{studentId,itemId:changed.id}}),0);
 assert.equal((await call('GET','/api/reward-store/admin/history?studentId='+studentId,'admin')).statusCode,200);
 assert.equal((await call('GET','/api/reward-store/admin/history?studentId='+studentId,'parent')).statusCode,403);
});

test('E755 private display validates ownership, serializes edits and clears refunded art',async()=>{
 await freshStudentExperienceActors();
 const url='/api/student-experience/room';
 const account=actors.student.id;
 const {id:studentId}=await prisma.studentProfile.findUniqueOrThrow({where:{userId:account}});
 const first=await call('GET',url,'student');
 assert.equal(first.statusCode,200,first.body);
 assert.equal(await prisma.studentRoom.count({where:{studentId}}),0);
 const draft={...first.json().data.saved,account};
 for(const method of ['GET','PATCH'] as const)assert.equal((await call(method,url,'admin',method==='PATCH'?draft:undefined)).statusCode,403);
 assert.equal((await call('PATCH',url,'outsider',draft)).statusCode,403);
 assert.equal((await call('GET',url+'/decorations','student')).statusCode,403);
 assert.equal((await call('GET',url+'/decorations','admin')).json().data.length,6);
 const kind='BACKGROUND';
 const imageUrl='/game-art/v1/objects-book.webp';
 const {id:desk}=await prisma.studentCosmeticItem.create({data:{name:'Local book',kind,imageUrl,approved:true}});
 const {id:shelf}=await prisma.studentCosmeticItem.create({data:{name:'Local key',kind,imageUrl:'/game-art/v1/objects-key.webp',approved:true}});
 await prisma.studentCosmeticOwnership.create({data:{studentId,itemId:shelf}});
 const save=(data:object)=>call('PATCH',url,'student',{...draft,...data});
 assert.equal((await save({desk})).statusCode,403);
 assert.equal((await save({desk:shelf})).statusCode,403);
 await prisma.studentRewardEvent.create({data:{studentId,sourceKey:randomUUID(),event:'test_approved_activity',coins:10}});
 const {id:itemId}=await prisma.rewardStoreItem.create({data:{kind,name:'Room book',description:'Local only',published:true,priceCoins:5,cosmeticItemId:desk}});
 const buy=await call('POST','/api/reward-store/purchases','student',{itemId,idempotencyKey:randomUUID()});
 assert.ok(buy.statusCode<300,buy.body);
 const bought=await prisma.studentStorePurchase.findFirstOrThrow({where:{studentId,itemId}});
 const count=()=>prisma.studentRewardEvent.count({where:{studentId}});
 const before=await count();
 const edits=await Promise.all([save({desk,shelf}),save({desk,shelf})]);
 assert.deepEqual(edits.map(r=>r.statusCode).sort(),[200,409],edits.map(r=>r.body).join());
 assert.equal(await count(),before);
 const get=async()=>(await call('GET',url,'student')).json().data.saved;
 const saved=await get();
 assert.equal(saved.desk,desk);
 assert.equal((await call('GET',url,'outsider')).json().data.saved.desk,null);
 const [refund,edit]=await Promise.all([call('POST','/api/reward-store/admin/purchases/'+bought.id+'/refund','admin',{reason:'Local verification'}),save(saved)]);
 assert.equal(refund.statusCode,200,refund.body);
 assert.ok([200,409].includes(edit.statusCode));
 const final=await get();
 assert.equal(final.shelf,shelf);assert.equal(final.desk,null);
 assert.equal((await save({...final,desk})).statusCode,403);
});

test('E756 outfit replacement, simultaneous grants, equip vs refund and purchase retries',async()=>{
 await freshStudentExperienceActors();
 const userId=actors.student.id;
 const {id:studentId}=await prisma.studentProfile.findUniqueOrThrow({where:{userId}});
 const url='/api/student-experience/profile/adventurer';
 const patch=(slot:string,itemId:string)=>app.inject({url,method:'PATCH',remoteAddress,headers:{authorization:'Bearer '+actors.student.token,'x-appearance-account':userId},payload:{action:'equip',slot,itemId}});
 const cloth=async(name:string)=>prisma.studentCosmeticItem.create({data:{kind:'AVATAR',name,approved:true,imageUrl:'/game-art/v1/wardrobe-'+name+'.webp'}});
 const shirt=await cloth('shirt'),outfit=await cloth('tunic');
 const grant=()=>call('POST','/api/student-experience/cosmetics/'+shirt.id+'/grants','admin',{studentId,reason:'Local verification'});
 const grants=await Promise.all([grant(),grant()]);
 assert.ok(grants.every(g=>g.statusCode<500),grants[0].body);
 assert.equal(await prisma.studentCosmeticOwnership.count({where:{studentId,itemId:shirt.id}}),1);
 assert.equal((await patch('shirt',shirt.id)).statusCode,200);
 assert.equal((await patch('shoes',shirt.id)).statusCode,403);
 await prisma.studentRewardEvent.create({data:{studentId,sourceKey:randomUUID(),event:'test_approved_activity',coins:10}});
 const {id:itemId}=await prisma.rewardStoreItem.create({data:{kind:'AVATAR',cosmeticItemId:outfit.id,name:'Tunic',description:'Local test',published:true,priceCoins:10}});
 const idempotencyKey=randomUUID();
 const buy=()=>call('POST','/api/reward-store/purchases','student',{itemId,idempotencyKey});
 const [a,b]=await Promise.all([buy(),buy()]);
 assert.equal(a.statusCode,201,a.body);assert.equal(b.statusCode,201,b.body);
 const id=a.json().data.id;
 assert.equal(b.json().data.id,id);
 assert.equal(await prisma.studentStorePurchase.count({where:{studentId,itemId}}),1);
 const wear=()=>patch('outfit',outfit.id);
 assert.equal((await wear()).statusCode,200);
 assert.equal(await prisma.studentCosmeticOwnership.count({where:{studentId,adventureSlot:'shirt'}}),0);
 const refund=()=>call('POST','/api/reward-store/admin/purchases/'+id+'/refund','admin',{reason:'Local verification'});
 const [r,e,again]=await Promise.all([refund(),wear(),buy()]);
 assert.equal(r.statusCode,200,r.body);
 assert.ok([200,403].includes(e.statusCode));assert.ok([201,409].includes(again.statusCode));
 assert.equal(await prisma.studentCosmeticOwnership.count({where:{studentId,itemId:outfit.id}}),0);
 assert.equal((await prisma.studentRewardEvent.aggregate({where:{studentId},_sum:{coins:true}}))._sum.coins,10);
 assert.equal(await prisma.studentCosmeticOwnership.count({where:{studentId,itemId:shirt.id}}),1);
});
