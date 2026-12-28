import {emit,rule} from '../lib/communication';
import {academyDefaultZone} from '../lib/deadline';
import { entitled } from '../lib/entitlement';
import { dashboardFinance } from '../lib/finance';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { audit } from '../lib/academy-operations';
import { httpError } from '../lib/access';

const announcementInput = z
  .object({
    audience: z.enum(['ACTIVE_PARENTS', 'TEACHERS', 'GROUP_PARENTS']),
    title: z.string().trim().min(3).max(160),
    body: z.string().trim().min(10).max(3000),
    href: z
      .string()
      .trim()
      .max(300)
      .refine(
        (value) => !value || /^\/(?!\/)[A-Za-z0-9/_?=&-]*$/.test(value),
        'Use an internal path'
      )
      .default(''),
  })
  .strict();
const templateInput = z
  .object({
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_]{3,60}$/),
    title: z.string().trim().min(3).max(160),
    body: z.string().trim().min(10).max(3000),
    channel: z.literal('IN_APP'),
    active: z.boolean(),
  })
  .strict();
const settingsInput = z
  .object({
    nameArabic: z.string().trim().min(3).max(160),
    timeZone: z.string().refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }),
    defaultLanguage: z.enum(['ar', 'en']),
    version: z.number().int().min(0),
  })
  .strict();

export async function adminBatchERoutes(app: FastifyInstance) {
  app.get('/batch-e/overview', async () => {
    const [
      requests,
      support,
      messages,
      announcements,
      templates,
      policy,
      settings,
      auditRows,
      metrics,
    ] = await Promise.all([
      prisma.academyServiceRequest.findMany({
        include: {
          student: {
            select: {
              user: { select: { name: true } },
              parent: { select: { user: { select: { name: true } } } },
            },
          },
          course: { select: { title: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.parentSupportTicket.findMany({
        include: { parent: { select: { user: { select: { name: true } } } } },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.parentTeacherMessage.findMany({
        select: {
          id: true,
          body: true,
          senderId: true,
          studentId: true,
          courseId: true,
          teacherId: true,
          createdAt: true,
          parent: { select: { user: { select: { name: true } } } },
          teacher: { select: { user: { select: { name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.adminAnnouncement.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
      prisma.adminNotificationTemplate.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
      prisma.academyPolicy.findUnique({ where: { id: 'academy' } }),
      prisma.academySettings.findUnique({ where: { id: 'academy' } }),
      prisma.auditEvent.findMany({
        include: { actor: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      Promise.all([
        prisma.enrollment.count({ where: { ...entitled() } }),
        prisma.classSession.count({ where: { status: 'COMPLETED' } }),
        prisma.classSession.count({ where: { status: 'SCHEDULED' } }),
        prisma.learningState.count({ where: { completedAt: { not: null } } }),
        prisma.educationalGameAttempt.count({ where: { status: 'COMPLETE' } }),
        prisma.teacherProgressReport.count({ where: { publishedAt: { not: null } } }),
      ]),
    ]);
    const { totals, refunded, net, monthly, discounts,timeZone } = await dashboardFinance();
    return {
      data: {
        finance: { totals, refunded, net, monthly, discounts,timeZone },
        requests,
        support,
        messages,
        announcements,
        templates,
        policy,
        settings: settings ?? {
          id: 'academy',
          nameArabic: 'أكاديمية مداد لتعليم العربية',
          timeZone: academyDefaultZone,
          defaultLanguage: 'ar',
          maintenanceEnabled: false,
          version: 0,
        },
        auditRows,
        metrics: {
          activeEnrollments: metrics[0],
          completedSessions: metrics[1],
          scheduledSessions: metrics[2],
          completedLearningStates: metrics[3],
          completedGameAttempts: metrics[4],
          publishedProgressReports: metrics[5],
        },
      },
    };
  });
  app.post('/batch-e/announcements', async (request, reply) => {
    const body = announcementInput.parse(request.body);
    const row = await prisma.$transaction(async (tx) => {
      const saved = await tx.adminAnnouncement.create({
        data: { ...body, createdById: request.user.id },
      });
      await audit(tx, request.user.id, 'ADMIN_ANNOUNCEMENT_DRAFTED', saved.id, {
        audience: body.audience,
      });
      return saved;
    });
    return reply.code(201).send({ data: row });
  });
  app.post<{ Params: { id: string } }>('/batch-e/announcements/:id/publish', async (request) => {
    // Serialize publication and notice creation. Replays never send duplicate notices.
    return {
      data: await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "AdminAnnouncement" WHERE id = ${request.params.id} FOR UPDATE`;
        const row = await tx.adminAnnouncement.findUnique({ where: { id: request.params.id } });
        if (!row) throw httpError(404, 'Announcement not found');
        if (row.status === 'PUBLISHED') return row;
        const users =
          row.audience === 'TEACHERS'
            ? await tx.teacherProfile.findMany({ select: { userId: true } })
            : await tx.parentProfile.findMany({
                where: {
                  children: {
                    some: {
                      enrollments: {
                        some: {
                          status: 'ACTIVE',
                          ...(row.audience === 'GROUP_PARENTS'
                            ? { course: { format: 'GROUP' } }
                            : {}),
                        },
                      },
                    },
                  },
                },
                select: { userId: true },
              });
        const userIds = [...new Set(users.map((user) => user.userId))];
        if (!userIds.length) throw httpError(409, 'No eligible recipients');
        const settings=await rule(tx,'ANNOUNCEMENT');
        if(settings.inApp)await tx.academyNotice.createMany({
          data: userIds.map((userId) => ({
            userId,
            title: row.title,
            body: row.body,
            href:
              row.href ||
              (row.audience === 'TEACHERS' ? '/teacher/notifications' : '/parent/notifications'),
          })),
        });
        if(settings.email||settings.whatsapp)for(const userId of userIds)await emit(tx,'ANNOUNCEMENT',row.id,{userId,existingNotice:true});
        const saved = await tx.adminAnnouncement.update({
          where: { id: row.id },
          data: { status: 'PUBLISHED', publishedAt: new Date(), recipientCount: userIds.length },
        });
        await audit(tx, request.user.id, 'ADMIN_ANNOUNCEMENT_PUBLISHED', row.id, {
          audience: row.audience,
          recipientCount: userIds.length,
        });
        return saved;
      }),
    };
  });
  app.post('/batch-e/templates', async (request, reply) => {
    const body = templateInput.parse(request.body);
    const saved = await prisma.$transaction(async (tx) => {
      const row = await tx.adminNotificationTemplate.create({ data: body });
      await audit(tx, request.user.id, 'ADMIN_NOTIFICATION_TEMPLATE_CREATED', row.id, {
        key: row.key,
      });
      return row;
    });
    return reply.code(201).send({ data: saved });
  });
  app.put<{ Params: { id: string } }>('/batch-e/templates/:id', async (request) => {
    const body = templateInput.parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        const current = await tx.adminNotificationTemplate.findUnique({
          where: { id: request.params.id },
        });
        if (!current) throw httpError(404, 'Template not found');
        const row = await tx.adminNotificationTemplate.update({
          where: { id: current.id },
          data: body,
        });
        await audit(tx, request.user.id, 'ADMIN_NOTIFICATION_TEMPLATE_UPDATED', row.id, {
          key: row.key,
          active: row.active,
        });
        return row;
      }),
    };
  });
  app.put('/batch-e/settings', async (request) => {
    const body = settingsInput.parse(request.body);
    return {
      data: await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(20261222)`;
        const current = await tx.academySettings.findUnique({ where: { id: 'academy' } });
        const { version, ...values } = body;
        if ((current?.version ?? 0) !== version)
          throw httpError(409, 'Settings changed; reload');
        const saved = await tx.academySettings.upsert({
          where: { id: 'academy' },
          create: values,
          update: { ...values, version: { increment: 1 } },
        });
        await audit(tx, request.user.id, 'ADMIN_ACADEMY_SETTINGS_UPDATED', saved.id, {
          before: current,
          after: values,
        });
        return saved;
      }),
    };
  });
  app.put('/batch-e/maintenance', async (request) => {
    const body = z.object({ enabled: z.boolean(), version: z.number().int().min(0) }).strict().parse(request.body);
    return { data: await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(20261222)`;
      const current = await tx.academySettings.findUnique({ where: { id: 'academy' } });
      if ((current?.version ?? 0) !== body.version) throw httpError(409, 'Settings changed; reload');
      const saved = await tx.academySettings.upsert({
        where: { id: 'academy' },
        create: { maintenanceEnabled: body.enabled },
        update: { maintenanceEnabled: body.enabled, version: { increment: 1 } },
      });
      await audit(tx, request.user.id, body.enabled ? 'ADMIN_MAINTENANCE_ENABLED' : 'ADMIN_MAINTENANCE_DISABLED', saved.id, { previous: current?.maintenanceEnabled ?? false });
      return saved;
    }) };
  });
}
