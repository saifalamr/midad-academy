import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { randomBytes, createHash } from 'node:crypto';
import nodemailer from 'nodemailer';
import { config } from '../config';
import { clearSessionCookie, setSessionCookie, validBrowserOrigin } from '../lib/session-cookie';
import { newSecret, encryptSecret, decryptSecret, matchingStep, newRecoveryCodes, recoveryHash, recoveryFormatValid } from '../lib/staff-mfa';
import { audit } from '../lib/academy-operations';
import { readSessionCookie } from '../lib/session-cookie';
import { canReadClassroom } from '../lib/access';

const emailSchema = z.string().trim().toLowerCase().email();
const tokenHash = (value: string) => createHash('sha256').update(value).digest('hex');
// Scope credential attempts to the account after body parsing. The global IP
// limiter still bounds identifier rotation without blocking other families
// behind the same reverse proxy.
const credentialRateKey = (request: FastifyRequest) => {
  const email = (request.body as { email?: unknown } | null)?.email;
  if (typeof email !== 'string' || !email.trim() || email.length > 254)
    return `ip:${request.ip}`;
  return `account:${tokenHash(email.trim().toLowerCase())}`;
};

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: emailSchema,
  // Accept any case, normalise to uppercase to match Prisma enum
  role: z
    .string()
    .transform((r) => r.toUpperCase())
    .pipe(z.enum(['TEACHER', 'STUDENT', 'PARENT'])),
  password: z.string().min(10, 'Password must be at least 10 characters').max(128),
  inviteCode: z.string().optional(),
  whatsappOptIn: z.boolean().default(false),
  whatsappPhone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/, 'أدخل رقم واتساب دوليًا مثل +905001234567')
    .optional(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(254),
  password: z.string().min(1).max(128),
  remember: z.boolean().optional(),
});

// Fields that are safe to return — never include passwordHash
const safeUserSelect = {
  id: true,
  name: true,
  email: true,
  username: true,
  whatsappPhone: true,
  role: true,
  avatarUrl: true,
  createdAt: true,
} as const;

export async function authRoutes(app: FastifyInstance) {
  async function createLoginToken(user: { id: string; email: string; role: string; name: string; tokenVersion: number }, request: FastifyRequest, mfa = false) {
    const session = await prisma.userSession.create({ data: { userId: user.id, tokenVersion: user.tokenVersion, userAgent: String(request.headers['user-agent'] ?? '').slice(0, 256), expiresAt: new Date(Date.now() + 7 * 86400000) } });
    return app.jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name, version: user.tokenVersion, sessionId: session.id, ...(mfa ? { mfa: true } : {}) });
  }
  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('Cache-Control', 'no-store');
    return payload;
  });
  // ── POST /api/auth/register ────────────────────────────────────────────────
  // Creates a User + the matching role profile in one Prisma nested write.
  app.post('/register', { config: { rateLimit: { max: 5, timeWindow: '1 hour', hook: 'preHandler', keyGenerator: credentialRateKey } } }, async (request, reply) => {
    const body = registerSchema.parse(request.body);
    const browser = request.headers['x-midad-client'] === 'browser';
    if (browser && !validBrowserOrigin(request))
      return reply.status(403).send({ error: 'Invalid request origin' });

    if (body.role !== 'PARENT')
      return reply
        .status(403)
        .send({ error: 'التسجيل العام لولي الأمر فقط. حسابات الطلاب والمعلمين تنشئها الإدارة.' });
    if (!body.whatsappPhone) return reply.status(400).send({ error: 'رقم واتساب ولي الأمر مطلوب' });

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      return reply.status(409).send({ error: 'هذا البريد مسجل بالفعل. استخدم تسجيل الدخول أو استعادة كلمة المرور.' });
    }

    const passwordHash = await bcrypt.hash(body.password, 10);

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        whatsappPhone: body.whatsappPhone,
        whatsappOptIn: body.whatsappOptIn,
        passwordHash,
        role: body.role,
        parentProfile: { create: {} },
      },
      select: { ...safeUserSelect, tokenVersion: true },
    });
    const { tokenVersion, ...publicUser } = user;
    if (browser) {
      const token = await createLoginToken({ ...user, tokenVersion }, request);
      setSessionCookie(reply, token, true);
    }
    return reply.status(201).send({ data: publicUser });
  });

  // ── POST /api/auth/login ───────────────────────────────────────────────────
  // Returns a signed JWT valid for 7 days. Same error for bad email or bad
  // password so attackers can't enumerate registered accounts.
  app.post('/login', { config: { rateLimit: { max: 30, timeWindow: '15 minutes', hook: 'preHandler', keyGenerator: credentialRateKey } } }, async (request, reply) => {
    const body = loginSchema.parse(request.body);

    const user = await prisma.user.findUnique({
      where: body.email.includes('@') ? { email: body.email } : { username: body.email },
    });
    const passwordMatch = user ? await bcrypt.compare(body.password, user.passwordHash) : false;

    // Evaluate both branches before responding to prevent timing attacks
    if (!user || !passwordMatch) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }
    if (user.suspendedAt) return reply.status(403).send({ error: 'Account suspended. Contact the academy.' });

    if (user.role === 'TEACHER' || user.role === 'ADMIN') {
      const enrolled = !!(await prisma.staffMfa.findFirst({ where: { userId: user.id, enabledAt: { not: null } }, select: { userId: true } }));
      if (request.headers['x-midad-client'] === 'browser' && !validBrowserOrigin(request)) return reply.status(403).send({ error: 'Invalid request origin' });
      const ticket = app.jwt.sign({ id: user.id, role: user.role, version: user.tokenVersion, remember: body.remember !== false, purpose: enrolled ? 'mfa-challenge' : 'mfa-setup' }, { expiresIn: '10m' });
      if (request.headers['x-midad-client'] === 'browser') setSessionCookie(reply, ticket, false);
      await prisma.$transaction((tx) => audit(tx, user.id, `${user.role}_MFA_${enrolled ? 'CHALLENGE' : 'SETUP_REQUIRED'}`, user.id));
      return reply.send({ data: { mfaRequired: true, mode: enrolled ? 'challenge' : 'setup', ...((request.headers['x-midad-client'] === 'browser') ? {} : { ticket }) } });
    }

    if (request.headers['x-midad-client'] === 'browser' && !validBrowserOrigin(request)) return reply.status(403).send({ error: 'Invalid request origin' });
    const token = await createLoginToken(user, request);
    if (request.headers['x-midad-client'] === 'browser') {
      const remember = (request.body as { remember?: unknown }).remember !== false;
      setSessionCookie(reply, token, remember);
      return reply.send({ data: { user: { id: user.id, name: user.name, email: user.email, role: user.role } } });
    }
    return reply.send({
      data: {
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      },
    });
  });

  const mfaCode = z.object({ code: z.string().min(6).max(40) }).strict();
  async function pendingMfa(request: FastifyRequest, expected?: 'mfa-setup' | 'mfa-challenge') {
    const cookie = readSessionCookie(request);
    if (cookie && !request.headers.authorization) request.headers.authorization = `Bearer ${cookie}`;
    await request.jwtVerify();
    if (!['TEACHER', 'ADMIN'].includes(request.user.role) || !['mfa-setup', 'mfa-challenge'].includes(request.user.purpose ?? '') || (expected && request.user.purpose !== expected)) throw Object.assign(new Error('MFA ticket required'), { statusCode: 401 });
    const user = await prisma.user.findUnique({ where: { id: request.user.id }, select: { id: true, email: true, role: true, name: true, tokenVersion: true, suspendedAt: true } });
    if (!user || user.suspendedAt || user.role !== request.user.role || user.tokenVersion !== request.user.version) throw Object.assign(new Error('MFA ticket expired'), { statusCode: 401 });
    return user;
  }
  async function finishMfa(reply: FastifyReply, user: { id: string; email: string; role: string; name: string; tokenVersion: number }, request: FastifyRequest) {
    const token = await createLoginToken(user, request, true);
    if (request.headers['x-midad-client'] === 'browser') {
      setSessionCookie(reply, token, request.user.remember !== false);
      return { data: { user: { id: user.id, name: user.name, email: user.email, role: user.role } } };
    }
    return { data: { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } } };
  }
  app.post('/mfa/enroll', { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request, reply) => {
    if (readSessionCookie(request) && !validBrowserOrigin(request)) throw Object.assign(new Error('Invalid origin'), { statusCode: 403 });
    const user = await pendingMfa(request, 'mfa-setup');
    const existing = await prisma.staffMfa.findUnique({ where: { userId: user.id } });
    if (existing?.enabledAt) throw Object.assign(new Error('Already enrolled'), { statusCode: 409 });
    const secret = newSecret();
    await prisma.$transaction(async (tx) => {
      await tx.staffMfa.upsert({ where: { userId: user.id }, create: { userId: user.id, encryptedSecret: encryptSecret(secret), pendingExpiresAt: new Date(Date.now() + 10 * 60_000) }, update: { encryptedSecret: encryptSecret(secret), pendingExpiresAt: new Date(Date.now() + 10 * 60_000), lastUsedStep: -1 } });
      await audit(tx, user.id, `${user.role}_MFA_ENROLL_STARTED`, user.id);
    });
    reply.header('Cache-Control', 'no-store');
    return { data: { secret, otpauthUrl: `otpauth://totp/${encodeURIComponent(`MIDAD:${user.email}`)}?secret=${secret}&issuer=MIDAD&digits=6&period=30` } };
  });
  app.post('/mfa/confirm', { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request, reply) => {
    if (readSessionCookie(request) && !validBrowserOrigin(request)) throw Object.assign(new Error('Invalid origin'), { statusCode: 403 });
    const user = await pendingMfa(request, 'mfa-setup');
    const { code } = mfaCode.parse(request.body);
    const mfa = await prisma.staffMfa.findUnique({ where: { userId: user.id } });
    if (!mfa || mfa.enabledAt || !mfa.pendingExpiresAt || mfa.pendingExpiresAt < new Date()) throw Object.assign(new Error('Enrollment expired'), { statusCode: 409 });
    const step = matchingStep(decryptSecret(mfa.encryptedSecret), code);
    if (step === null) throw Object.assign(new Error('Invalid authenticator code'), { statusCode: 401 });
    const codes = newRecoveryCodes();
    await prisma.$transaction(async (tx) => {
      const updated = await tx.staffMfa.updateMany({ where: { userId: user.id, enabledAt: null, lastUsedStep: { lt: step }, pendingExpiresAt: { gt: new Date() } }, data: { enabledAt: new Date(), pendingExpiresAt: null, lastUsedStep: step } });
      if (!updated.count) throw Object.assign(new Error('Code already used'), { statusCode: 409 });
      await tx.staffRecoveryCode.createMany({ data: codes.map((value) => ({ userId: user.id, codeHash: recoveryHash(value) })) });
      await audit(tx, user.id, `${user.role}_MFA_ENABLED`, user.id);
    });
    return reply.send({ ...await finishMfa(reply, user, request), recoveryCodes: codes });
  });
  app.post('/mfa/verify', { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request, reply) => {
    if (readSessionCookie(request) && !validBrowserOrigin(request)) throw Object.assign(new Error('Invalid origin'), { statusCode: 403 });
    const user = await pendingMfa(request, 'mfa-challenge');
    const { code } = mfaCode.parse(request.body);
    const mfa = await prisma.staffMfa.findUnique({ where: { userId: user.id } });
    if (!mfa?.enabledAt) throw Object.assign(new Error('MFA not enrolled'), { statusCode: 409 });
    const step = matchingStep(decryptSecret(mfa.encryptedSecret), code);
    await prisma.$transaction(async (tx) => {
      if (step !== null) {
        const updated = await tx.staffMfa.updateMany({ where: { userId: user.id, lastUsedStep: { lt: step } }, data: { lastUsedStep: step } });
        if (!updated.count) throw Object.assign(new Error('Code already used'), { statusCode: 401 });
        await audit(tx, user.id, `${user.role}_MFA_VERIFIED`, user.id);
      } else if (recoveryFormatValid(code)) {
        const used = await tx.staffRecoveryCode.updateMany({ where: { userId: user.id, codeHash: recoveryHash(code), usedAt: null }, data: { usedAt: new Date() } });
        if (!used.count) throw Object.assign(new Error('Invalid recovery code'), { statusCode: 401 });
        await audit(tx, user.id, `${user.role}_MFA_RECOVERY_USED`, user.id);
      } else throw Object.assign(new Error('Invalid authenticator code'), { statusCode: 401 });
    });
    return reply.send(await finishMfa(reply, user, request));
  });

  // One-time exchange for sessions created before the cookie migration. The
  // browser deletes its old stored JWT after the response, successful or not.
  app.post('/session', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!validBrowserOrigin(request)) return reply.status(403).send({ error: 'Invalid request origin' });
    const bearer = request.headers.authorization?.replace(/^Bearer /, '');
    if (!bearer) return reply.status(401).send({ error: 'Unauthorized' });
    setSessionCookie(reply, bearer, (request.body as { remember?: unknown } | null)?.remember !== false);
    return reply.send({ data: { ok: true } });
  });

  app.post('/logout', async (request, reply) => {
    if (!validBrowserOrigin(request)) return reply.status(403).send({ error: 'Invalid request origin' });
    const raw = readSessionCookie(request) ?? request.headers.authorization?.replace(/^Bearer /, '');
    if (raw) {
      try {
        const payload = app.jwt.verify<{ id: string; sessionId?: string }>(raw);
        if (payload.sessionId) await prisma.userSession.updateMany({ where: { id: payload.sessionId, userId: payload.id, revokedAt: null }, data: { revokedAt: new Date() } });
      } catch { /* Clearing a stale cookie must still succeed. */ }
    }
    clearSessionCookie(reply);
    reply.header('Set-Cookie', [String(reply.getHeader('Set-Cookie')), `midad_parent_delegation=; Path=/api/parent; HttpOnly; SameSite=Lax${config.NODE_ENV === 'production' ? '; Secure' : ''}; Max-Age=0`]);
    return reply.send({ data: { ok: true } });
  });

  app.post('/whiteboard-ticket', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { roomName } = z.object({ roomName: z.string().regex(/^whiteboard-[a-zA-Z0-9_-]+$/) }).parse(request.body);
    if (!(await canReadClassroom(request.user, roomName.slice('whiteboard-'.length))))
      return reply.status(403).send({ error: 'Classroom access required' });
    const token = app.jwt.sign({
      id: request.user.id,
      role: request.user.role,
      version: request.user.version,
      purpose: 'whiteboard',
      roomName,
    }, { expiresIn: '10m' });
    return reply.send({ data: { token } });
  });

  // ── GET /api/auth/me ───────────────────────────────────────────────────────
  // Protected route. @fastify/jwt verifies the Bearer token in preHandler.
  // Returns a fresh DB fetch (not just the JWT payload) so profile changes
  // are always reflected.
  app.get('/me', { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
      select: {
        ...safeUserSelect,
        teacherProfile: true,
        studentProfile: {
          select: { id: true, userId: true, age: true, level: true, totalPoints: true, parentId: true, uiLanguage: true },
        },
        parentProfile: true,
      },
    });

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.send({ data: user });
  });

  app.post(
    '/change-password',
    { preHandler: [app.authenticate], config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      const { currentPassword, password } = z
        .object({
          currentPassword: z.string().min(1).max(128),
          password: z.string().min(10).max(128),
        })
        .parse(request.body);
      const user = await prisma.user.findUnique({ where: { id: request.user.id } });
      if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash)))
        return reply.status(401).send({ error: 'Invalid credentials' });
      const hash = await bcrypt.hash(password, 12);
      const changed = await prisma.$transaction(async (tx) => {
        const result = await tx.user.updateMany({
          where: { id: user.id, passwordHash: user.passwordHash },
          data: { passwordHash: hash, tokenVersion: { increment: 1 } },
        });
        if (result.count !== 1) return false;
        await tx.passwordReset.deleteMany({ where: { userId: user.id } });
        return true;
      });
      if (!changed) return reply.status(409).send({ error: 'Please log in again and retry' });
      clearSessionCookie(reply);
      return reply.send({ message: 'Password updated. Log in with your new password.' });
    }
  );

  app.post(
    '/forgot-password',
    { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      const { email } = z.object({ email: emailSchema }).parse(request.body);
      if (!config.SMTP_HOST || !config.MAIL_FROM)
        return reply
          .status(503)
          .send({ error: 'Email delivery is not configured. Contact the academy for help.' });
      const user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        const token = randomBytes(32).toString('hex');
        await prisma.$transaction([
          prisma.passwordReset.deleteMany({ where: { userId: user.id } }),
          prisma.passwordReset.create({
            data: {
              userId: user.id,
              tokenHash: tokenHash(token),
              expiresAt: new Date(Date.now() + 30 * 60_000),
            },
          }),
        ]);
        const url = `${config.FRONTEND_URL}/reset-password?token=${token}`;
        try {
          await nodemailer
            .createTransport({
              host: config.SMTP_HOST,
              port: config.SMTP_PORT,
              secure: config.SMTP_PORT === 465,
              ...(config.SMTP_USER
                ? { auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } }
                : {}),
            })
            .sendMail({
              from: config.MAIL_FROM,
              to: user.email,
              subject: 'Reset your Midad Academy password',
              text: `Reset your password using this link (valid for 30 minutes):\n${url}\nIf you did not request this, ignore this email.`,
            });
        } catch {
          request.log.error('Password reset email delivery failed');
        }
      }
      return reply.send({
        message: 'If this email is registered, a password reset link will be sent.',
      });
    }
  );

  app.post(
    '/reset-password',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      const { token, password } = z
        .object({ token: z.string().length(64), password: z.string().min(10).max(128) })
        .parse(request.body);
      const hash = await bcrypt.hash(password, 10);
      const changed = await prisma.$transaction(async (tx) => {
        const reset = await tx.passwordReset.findUnique({ where: { tokenHash: tokenHash(token) } });
        if (!reset || reset.expiresAt <= new Date()) return false;
        const claimed = await tx.passwordReset.deleteMany({
          where: { id: reset.id, expiresAt: { gt: new Date() } },
        });
        if (!claimed.count) return false;
        await tx.user.update({
          where: { id: reset.userId },
          data: { passwordHash: hash, tokenVersion: { increment: 1 } },
        });
        await tx.passwordReset.deleteMany({ where: { userId: reset.userId } });
        return true;
      });
      if (!changed)
        return reply.status(400).send({ error: 'This reset link is invalid or expired' });
      clearSessionCookie(reply);
      return reply.send({ message: 'Password updated. Log in with your new password.' });
    }
  );
}
