import Fastify, { type FastifyRequest, type FastifyReply } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyJwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import { ZodError } from 'zod';
import { config, validateConfig } from './config';
import { prisma } from './lib/prisma';
import { healthRoutes } from './routes/health';
import { authRoutes } from './routes/auth';
import { courseRoutes } from './routes/courses';
import { lessonRoutes } from './routes/lessons';
import { learningRoutes } from './routes/learning';
import { contentRoutes } from './routes/content';
import { quizRoutes } from './routes/quiz';
import { studentRoutes } from './routes/students';
import { studentExperienceRoutes } from './routes/studentExperience';
import { gameCityRoutes } from './routes/gameCity';
import { gamePlayRoutes } from './routes/gamePlay';
import { gameCityCommunityRoutes } from './routes/gameCityCommunity';
import { rewardStoreRoutes } from './routes/rewardStore';
import { petRoutes } from './routes/pets';
import { rewardCollectionRoutes } from './routes/rewardCollection';
import { rewardInventoryRoutes } from './routes/rewardInventory';
import { teacherRoutes } from './routes/teacher';
import { teacherBatchBRoutes } from './routes/teacher-batch-b';
import { teacherBatchCRoutes } from './routes/teacher-batch-c';
import { teacherBatchDRoutes } from './routes/teacher-batch-d';
import { uploadRoutes } from './routes/upload';
import { enrollmentRoutes } from './routes/enrollments';
import { parentRoutes } from './routes/parent';
import { paymentRoutes } from './routes/payments';
import { sessionRoutes } from './routes/sessions';
import { accountRoutes } from './routes/account';
import { startWhiteboardWebSocketServer } from './ws-server';
import { rateLimitKey } from './lib/rate-limit';
import { notificationRoutes } from './routes/notifications';
import { homeworkAudioRoutes } from './routes/homework-audio';
import { homeworkRoutes } from './routes/homework';
import { writingRoutes } from './routes/writing';
import { academyRoutes } from './routes/academy';
import { placementRoutes } from './routes/placement';
import { adminRoutes } from './routes/admin';
import { bootstrapAdmin } from './lib/bootstrap-admin';
import { recoverStaging } from './lib/recover-staging';
import { prepareReview } from './lib/prepare-review';
import { readSessionCookie, validBrowserOrigin } from './lib/session-cookie';

export async function buildApp() {
  validateConfig();
  const app = Fastify({ logger: config.NODE_ENV === 'test'?false:{serializers:{req:(req)=>({method:req.method,url:req.url?.split('?')[0]})}}, bodyLimit: 1024 * 1024 });
  // ── Security middleware ──────────────────────────────────────────────────
  await app.register(helmet);
  await app.register(cors, {
    origin: (origin, callback) => {
      const allowed = config.CORS_ORIGIN;
      // No origin header → same-origin / non-browser clients (curl, health checks).
      if (!origin || allowed.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['Authorization'],
    preflight: true,
    strictPreflight: false,
    // Return 200 (not the default 204) for OPTIONS preflight so legacy/strict
    // browser stacks (some Edge/Safari/SmartTV builds) don't choke on it.
    optionsSuccessStatus: 200,
  });
  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
    keyGenerator: (request) =>
      rateLimitKey(request, (token) => app.jwt.verify<{ id: string }>(token)),
  });
  await app.register(multipart, { limits: { fileSize: 25 * 1024 * 1024 } });

  // ── JWT ─────────────────────────────────────────────────────────────────
  // Registered at root level so app.authenticate is visible to all routes.
  await app.register(fastifyJwt, {
    secret: config.JWT_SECRET,
    sign: { expiresIn: '7d' },
  });

  // Reusable preHandler — attach to any route that needs authentication.
  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    const cookie = readSessionCookie(request);
    const auth = request.headers.authorization;
    // The browser no longer has a bearer token. Ignore the old client-side
    // placeholder while old screens are migrated; never accept arbitrary bad
    // bearer headers as a fallback to a cookie.
    const cookieAuth = !!cookie && (!auth || auth === 'Bearer cookie');
    if (cookieAuth) {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !validBrowserOrigin(request))
        return void reply.status(403).send({ error: 'Invalid request origin' });
      request.headers.authorization = `Bearer ${cookie}`;
    }
    try {
      await request.jwtVerify();
    } catch {
      return void reply.status(401).send({ error: 'Unauthorized — invalid or missing token' });
    }
    if (request.user.purpose)
      return void reply.status(401).send({ error: 'This ticket cannot access the API' });
    if (['TEACHER', 'ADMIN'].includes(request.user.role) && request.user.mfa !== true)
      return void reply.status(401).send({ error: 'Staff two-factor verification required' });
    // A database outage is a server error, not a reason to invalidate a valid login.
    const user = await prisma.user.findUnique({ where: { id: request.user.id } });
    if (
      !user ||
      user.role !== request.user.role ||
      user.tokenVersion !== (request.user.version ?? 0) ||
      user.suspendedAt !== null
    ) {
      return void reply
        .status(401)
        .send({ error: 'Your session has expired. Please log in again.' });
    }
    if (request.user.sessionId) {
      const session = await prisma.userSession.findUnique({ where: { id: request.user.sessionId }, select: { userId: true, revokedAt: true, expiresAt: true } });
      if (!session || session.userId !== user.id || session.revokedAt || session.expiresAt <= new Date())
        return void reply.status(401).send({ error: 'Your session has expired. Please log in again.' });
    }
    if (['TEACHER', 'ADMIN'].includes(user.role) && !(await prisma.staffMfa.findFirst({ where: { userId: user.id, enabledAt: { not: null } }, select: { userId: true } })))
      return void reply.status(401).send({ error: 'Staff two-factor enrollment required' });
  });

  // Gate protected traffic at the API boundary, including routes whose UI is
  // still cached in an open browser. Read the persisted switch on every request
  // so disabling maintenance takes effect without restarting any instance.
  app.addHook('onRequest', async (request, reply) => {
    if (request.method === 'OPTIONS' || !request.url.startsWith('/api/')) return;
    const path = request.url.split('?')[0];
    const publicPaths = new Set([
      '/api/health', '/api/ready', '/api/system/status', '/api/academy/policy',
      '/api/auth/login', '/api/auth/logout', '/api/auth/me', '/api/auth/session',
      '/api/auth/forgot-password', '/api/auth/reset-password',
      '/api/auth/mfa/enroll', '/api/auth/mfa/confirm', '/api/auth/mfa/verify',
    ]);
    if (publicPaths.has(path) || (request.method === 'GET' && path === '/api/courses/catalog')) return;
    // Provider callbacks must keep processing verified payments and session
    // events during a web maintenance window.
    if (path === '/api/notifications/whatsapp/webhook' || path === '/api/payments/webhook' || path === '/api/sessions/webhook') return;
    const settings = await prisma.academySettings.findUnique({
      where: { id: 'academy' }, select: { maintenanceEnabled: true },
    });
    if (!settings?.maintenanceEnabled) return;
    const token = readSessionCookie(request) || request.headers.authorization?.replace(/^Bearer /, '');
    if (token) {
      try {
        const claims = app.jwt.verify<{ role?: string; mfa?: boolean; purpose?: string }>(token);
        if (claims.role === 'ADMIN' && claims.mfa === true && !claims.purpose) {
          await app.authenticate(request, reply);
          if (!reply.sent && request.user.role === 'ADMIN') return;
          if (reply.sent) return;
        }
      } catch { /* A bad token cannot bypass maintenance. */ }
    }
    return reply.status(503).header('Retry-After', '60').header('Cache-Control', 'no-store').send({
      code: 'MAINTENANCE_MODE', error: 'The academy is temporarily unavailable',
    });
  });

  app.get('/api/system/status', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const settings = await prisma.academySettings.findUnique({
      where: { id: 'academy' }, select: { maintenanceEnabled: true, defaultLanguage: true },
    });
    return { data: {
      maintenance: settings?.maintenanceEnabled ?? false,
      defaultLanguage: settings?.defaultLanguage === 'en' ? 'en' : 'ar',
    } };
  });

  // ── Global error handler ────────────────────────────────────────────────
  // Turns Zod validation failures into 400 responses with field-level detail.
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: 'Validation failed',
        issues: error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    app.log.error(error);
    const failure = error as { statusCode?: number; message?: string; code?: string };
    if (failure.code === 'P2002')
      return void reply.status(409).send({ error: 'This record already exists' });
    const statusCode = failure.statusCode ?? 500;
    reply.status(statusCode).send({
      error:
        statusCode >= 500
          ? 'An unexpected server error occurred'
          : (failure.message ?? 'Invalid request'),
    });
  });

  // Legacy administration actions are logged without request bodies or credentials.
  app.addHook('onResponse', async (request, reply) => {
    if (
      request.user?.role !== 'ADMIN' ||
      !(
        request.url.startsWith('/api/admin/') ||
        request.url.startsWith('/api/game-city/worlds') ||
        request.url.startsWith('/api/game-city/games') ||
        request.url.startsWith('/api/game-city/studio') ||
        request.url.startsWith('/api/game-city/audio') ||
        request.url.startsWith('/api/game-city/challenges') ||
        request.url.startsWith('/api/game-city/settings') ||
        request.url.startsWith('/api/reward-store/admin/') ||
        request.url.startsWith('/api/reward-collection/admin/') ||
        request.url.startsWith('/api/reward-inventory/admin/') ||
        request.url.startsWith('/api/pets/admin/') ||
        request.url.startsWith('/api/student-experience/cosmetics') ||
        request.url.startsWith('/api/student-experience/reward-rules/')
      ) ||
      ['GET', 'HEAD', 'OPTIONS'].includes(request.method) ||
      reply.statusCode >= 400
    )
      return;
    try {
      await prisma.auditEvent.create({
        data: {
          actorId: request.user.id,
          action: `${request.method} ${request.routeOptions.url}`,
          targetId: request.url.split('?')[0],
          details: {},
        },
      });
    } catch {
      app.log.error('Could not persist legacy administration audit event');
    }
  });

  // ── Routes ───────────────────────────────────────────────────────────────
  await app.register(writingRoutes, { prefix: '/api/writing' });
  await app.register(academyRoutes, { prefix: '/api/academy' });
  await app.register(placementRoutes, { prefix: '/api/placement' });
  await app.register(healthRoutes, { prefix: '/api' });
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(accountRoutes, { prefix: '/api/account' });
  await app.register(homeworkRoutes, { prefix: '/api/homework' });
  await app.register(homeworkAudioRoutes, { prefix: '/api/homework-audio' });
  await app.register(notificationRoutes, { prefix: '/api/notifications' });
  await app.register(adminRoutes, { prefix: '/api/admin' });
  await app.register(courseRoutes, { prefix: '/api/courses' });
  await app.register(lessonRoutes, { prefix: '/api/lessons' });
  await app.register(learningRoutes, { prefix: '/api/learning' });
  await app.register(contentRoutes, { prefix: '/api/content' });
  await app.register(quizRoutes, { prefix: '/api/quiz' });
  await app.register(studentRoutes, { prefix: '/api/students' });
  await app.register(studentExperienceRoutes, { prefix: '/api/student-experience' });
  await app.register(gameCityRoutes, { prefix: '/api/game-city' });
  await app.register(gamePlayRoutes, { prefix: '/api/game-city' });
  await app.register(gameCityCommunityRoutes, { prefix: '/api/game-city' });
  await app.register(rewardStoreRoutes, { prefix: '/api/reward-store' });
  await app.register(petRoutes, { prefix: '/api/pets' });
  await app.register(rewardCollectionRoutes, { prefix: '/api/reward-collection' });
  await app.register(rewardInventoryRoutes, { prefix: '/api/reward-inventory' });
  await app.register(teacherRoutes, { prefix: '/api/teacher' });
  await app.register(teacherBatchBRoutes, { prefix: '/api/teacher/batch-b' });
  await app.register(teacherBatchCRoutes, { prefix: '/api/teacher/batch-c' });
  await app.register(teacherBatchDRoutes, { prefix: '/api/teacher/batch-d' });
  await app.register(uploadRoutes, { prefix: '/api/upload' });
  await app.register(enrollmentRoutes, { prefix: '/api/enrollments' });
  await app.register(parentRoutes, { prefix: '/api/parent' });
  await app.register(sessionRoutes, { prefix: '/api/sessions' });
  await app.register(paymentRoutes, { prefix: '/api/payments' });

  return app;
}

async function bootstrap() {
  validateConfig();
  await bootstrapAdmin(prisma);
  await recoverStaging(prisma);
  const reviewSetup = await prepareReview(prisma);
  if (reviewSetup.status !== 'disabled')
    console.log('Preview review preparation:', JSON.stringify(reviewSetup));
  const app = await buildApp();
  await app.listen({ port: config.PORT, host: config.HOST });
  const whiteboard = startWhiteboardWebSocketServer(app.server, app);
  const shutdown = async () => {
    await whiteboard.close();
    await app.close();
    await prisma.$disconnect();
  };
  process.once('SIGTERM', () => {
    void shutdown();
  });
  process.once('SIGINT', () => {
    void shutdown();
  });
}

if (require.main === module)
  bootstrap().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
