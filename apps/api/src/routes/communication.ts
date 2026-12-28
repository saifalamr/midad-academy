import type { FastifyInstance } from 'fastify';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { httpError } from '../lib/access';
import { audit } from '../lib/academy-operations';
import { kinds, kindSchema, settingsSchema, rule, providerName } from '../lib/communication';
import { emailReady, notificationConfiguration } from '../lib/notifications';

export async function communicationRoutes(app: FastifyInstance) {
  app.get('/rules', { preHandler: [app.authenticate] }, async (req) => {
    if (req.user.role !== 'ADMIN') throw httpError(403, 'Admin only');
    const rules = await Promise.all(
      kinds.map(async (kind) => {
        const s = await rule(prisma, kind);
        return {
          kind,
          ...s,
          arConfigured: !!providerName(kind, s, 'ar'),
          enConfigured: !!providerName(kind, s, 'en'),
        };
      })
    );
    const history = await prisma.auditEvent.findMany({
      where: {
        action: {
          in: [
            'COMMUNICATION_RULE',
            'NOTIFICATION_RETRY',
            'NOTIFICATION_ATTEMPT',
            'WHATSAPP_STATUS',
          ],
        },
      },
      select: { id: true, action: true, targetId: true, createdAt: true, details: true },
      take: 50,
      orderBy: { createdAt: 'desc' },
    });
    return {
      data: {
        rules,
        history,
        email: emailReady(),
        webhook: !!(config.WHATSAPP_APP_SECRET && config.WHATSAPP_VERIFY_TOKEN),
        whatsapp:
          notificationConfiguration().transport &&
          rules.some((s) => s.whatsapp && (s.arConfigured || s.enConfigured)) &&
          config.WHATSAPP_ENABLED,
      },
    };
  });
  app.put<{ Params: { kind: string } }>(
    '/rules/:kind',
    { preHandler: [app.authenticate] },
    async (req) => {
      if (req.user.role !== 'ADMIN') throw httpError(403, 'Admin only');
      const kind = kindSchema.parse(req.params.kind);
      const settings = settingsSchema.parse(req.body);
      if (
        (['WELCOME', 'RECEIPT'].includes(kind) && settings.whatsapp) ||
        (settings.minutes && !['REMINDER', 'EXPIRING'].includes(kind))
      )
        throw httpError(400, 'Unsupported channel or timing');
      await prisma.$transaction(async (tx) => {
        await tx.communicationRule.upsert({
          where: { kind },
          create: { kind, settings },
          update: { settings },
        });
        await tx.whatsAppNotification.updateMany({
          where: {
            kind,
            status: 'PENDING',
            channel: {
              in: [
                ...(!settings.email ? ['EMAIL'] : []),
                ...(!settings.whatsapp ? ['WHATSAPP'] : []),
              ],
            },
          },
          data: { status: 'SKIPPED' },
        });
        await audit(tx, req.user.id, 'COMMUNICATION_RULE', kind, {
          email: settings.email,
          whatsapp: settings.whatsapp,
          inApp: settings.inApp,
          limit: settings.limit,
          minutes: settings.minutes,
        });
      });
      return { data: settings };
    }
  );
  app.post<{ Params: { id: string } }>(
    '/retry/:id',
    { preHandler: [app.authenticate] },
    async (req) => {
      if (req.user.role !== 'ADMIN') throw httpError(403, 'Admin only');
      const id = z.string().cuid().parse(req.params.id);
      await prisma.$transaction(async (tx) => {
        const item = await tx.whatsAppNotification.findUnique({ where: { id } });
        if (!item || item.attempts >= (await rule(tx, kindSchema.parse(item.kind))).limit)
          throw httpError(409, 'Retry limit');
        const saved = await tx.whatsAppNotification.updateMany({
          where: { id, status: 'FAILED', retryable: true, attempts: item.attempts },
          data: { status: 'PENDING', retryable: false },
        });
        if (!saved.count) throw httpError(409, 'Retry unavailable');
        await audit(tx, req.user.id, 'NOTIFICATION_RETRY', id);
      });
      return { data: { queued: true } };
    }
  );
  await app.register(async (hooks) => {
    hooks.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, body, done) =>
      done(null, body)
    );
    hooks.get('/whatsapp/webhook', async (req, reply) => {
      const q = req.query as Record<string, string>;
      if (
        !config.WHATSAPP_VERIFY_TOKEN ||
        q['hub.mode'] !== 'subscribe' ||
        q['hub.verify_token'] !== config.WHATSAPP_VERIFY_TOKEN ||
        !/^\d+$/.test(q['hub.challenge'])
      )
        return reply.code(403).send();
      return reply.type('text/plain').send(q['hub.challenge']);
    });
    hooks.post('/whatsapp/webhook', async (req, reply) => {
      const signature = req.headers['x-hub-signature-256'];
      if (
        !config.WHATSAPP_APP_SECRET ||
        !config.WHATSAPP_PHONE_NUMBER_ID ||
        typeof signature !== 'string' ||
        !/^sha256=[a-f0-9]{64}$/.test(signature) ||
        !Buffer.isBuffer(req.body)
      )
        return reply.code(401).send();
      const mac = createHmac('sha256', config.WHATSAPP_APP_SECRET).update(req.body).digest();
      if (!timingSafeEqual(mac, Buffer.from(signature.slice(7), 'hex')))
        return reply.code(401).send();
      const payload = z
        .object({
          object: z.literal('whatsapp_business_account'),
          entry: z.array(
            z.object({
              changes: z.array(
                z.object({
                  field: z.string(),
                  value: z.object({
                    metadata: z.object({ phone_number_id: z.string() }),
                    statuses: z
                      .array(
                        z.object({
                          id: z.string().min(1),
                          status: z.string(),
                          biz_opaque_callback_data: z.string().optional(),
                        })
                      )
                      .optional(),
                  }),
                })
              ),
            })
          ),
        })
        .parse(JSON.parse(req.body.toString()));
      for (const entry of payload.entry)
        for (const change of entry.changes) {
          if (
            change.field !== 'messages' ||
            change.value.metadata.phone_number_id !== config.WHATSAPP_PHONE_NUMBER_ID
          )
            continue;
          for (const event of change.value.statuses ?? []) {
            const delivered = ['delivered', 'read'].includes(event.status);
            if (!delivered && event.status !== 'failed') continue;
            await prisma.$transaction(async (tx) => {
              const matches = await tx.whatsAppNotification.findMany({
                where: { channel: 'WHATSAPP', providerId: event.id },
                take: 2,
              });
              // Cloud API can echo this opaque outbox ID before the HTTP response or after a timeout.
              if (!matches.length && event.biz_opaque_callback_data) {
                const bound = await tx.whatsAppNotification.updateMany({
                  where: {
                    id: event.biz_opaque_callback_data,
                    channel: 'WHATSAPP',
                    providerId: null,
                    status: { in: ['UNKNOWN', 'SENDING'] },
                    attempts: { gt: 0 },
                  },
                  data: { providerId: event.id, status: 'ACCEPTED', acceptedAt: new Date() },
                });
                if (bound.count)
                  matches.push(
                    await tx.whatsAppNotification.findUniqueOrThrow({
                      where: { id: event.biz_opaque_callback_data },
                    })
                  );
              }
              if (
                matches.length !== 1 ||
                (event.biz_opaque_callback_data && event.biz_opaque_callback_data !== matches[0].id)
              )
                return;
              const id = matches[0].id;
              const status = delivered ? 'DELIVERED' : 'FAILED';
              const updated = await tx.whatsAppNotification.updateMany({
                where: { id, status: { in: delivered ? ['ACCEPTED', 'FAILED'] : ['ACCEPTED'] } },
                data: {
                  status,
                  deliveredAt: delivered ? new Date() : null,
                  retryable: false,
                  lastError: delivered ? '' : 'Provider delivery failure',
                },
              });
              if (updated.count)
                await tx.auditEvent.create({
                  data: { targetId: id, action: 'WHATSAPP_STATUS', details: { status } },
                });
            });
          }
        }
      return { ok: true };
    });
  });
}
