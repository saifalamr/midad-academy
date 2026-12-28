import type { Prisma, WhatsAppNotification } from '@prisma/client';
import { config } from '../config';
import { prisma } from './prisma';

type Tx = Prisma.TransactionClient;
export function notificationConfiguration() {
  const transport = !!(
    config.WHATSAPP_ACCESS_TOKEN &&
    /^\d+$/.test(config.WHATSAPP_PHONE_NUMBER_ID) &&
    /^v\d+\.\d+$/.test(config.WHATSAPP_API_VERSION)
  );
  return {
    enabled: config.WHATSAPP_ENABLED,
    transport,
    configured: transport && !!config.WHATSAPP_TEMPLATE_NAME,
    schedulerConfigured: config.NOTIFICATIONS_CRON_SECRET.length >= 32,
    setupChecks: [
      { label: 'تفعيل الإرسال', ready: config.WHATSAPP_ENABLED },
      { label: 'رمز وصول مزود واتساب', ready: !!config.WHATSAPP_ACCESS_TOKEN },
      { label: 'معرّف رقم المرسل', ready: /^\d+$/.test(config.WHATSAPP_PHONE_NUMBER_ID) },
      { label: 'إصدار واجهة المزود', ready: /^v\d+\.\d+$/.test(config.WHATSAPP_API_VERSION) },
      { label: 'اسم قالب الرسائل المعتمد', ready: !!config.WHATSAPP_TEMPLATE_NAME },
    ],
  };
}
import {
  emit,
  rule,
  forSession,
  permitted,
  render,
  providerName,
  kindSchema,
  contextSchema,
  type Kind,
  type Context,
} from './communication';
import { renewalEligible, entitled } from './entitlement';

import { sendTransactional, sendWhatsapp, type Outcome } from './notification-providers';

export async function queueFamilyNotification(
  tx: Tx,
  kind: 'REPORT' | 'GRADE' | 'ENROLLMENT',
  referenceId: string,
  studentId: string,
  extra: Context = {}
) {
  if (
    kind === 'GRADE' &&
    !(await tx.homeworkSubmission.findFirst({
      where: { id: referenceId, studentId, accepted: true, publishedAt: { not: null } },
    }))
  )
    return;
  await emit(tx, kind, referenceId, { studentId, ...extra });
}
export async function enqueueReminders(now = new Date()) {
  const minutes = (await rule(prisma, 'REMINDER')).minutes;
  if (minutes) {
    const sessions = await prisma.classSession.findMany({
      where: {
        status: 'SCHEDULED',
        scheduledAt: { gt: now, lte: new Date(+now + minutes * 60000) },
      },
    });
    for (const session of sessions)
      await prisma.$transaction(async (tx) => {
        const date = session.scheduledAt.toISOString();
        await forSession(tx, session.id, 'REMINDER', { date, revision: date });
      });
  }
  const expiring = await rule(prisma, 'EXPIRING');
  const renew = await prisma.communicationRule.findUnique({ where: { kind: 'RENEWAL' } });
  const expired = await prisma.communicationRule.findUnique({ where: { kind: 'EXPIRED' } });
  if (!expiring.minutes && !renew && !expired) return;
  const rows = await prisma.enrollment.findMany({
    where: {
      status: 'ACTIVE',
      enrolledAt: { lte: now },
      OR: [
        ...(renew ? [{ course: { renewalCourseId: { not: null } } }] : []),
        {
          course: {
            subscriptionEndsAt: {
              gte: expired?.updatedAt ?? now,
              lte: new Date(+now + (expiring.minutes ?? 0) * 60000),
            },
          },
        },
      ],
    },
    include: {
      course: { include: { renewalCourse: true } },
      renewals: { select: { status: true } },
    },
  });
  for (const row of rows) {
    const date = row.course.subscriptionEndsAt;
    const target = row.course.renewalCourse;
    if (row.renewals.some((r) => r.status === 'APPROVED')) continue;
    const c = { studentId: row.studentId, course: row.course.title };
    if (
      date &&
      ((date <= now && expired && date >= expired.updatedAt) ||
        (date > now && expiring.minutes && +date - +now <= expiring.minutes * 60000))
    )
      await prisma.$transaction((tx) =>
        emit(tx, date <= now ? 'EXPIRED' : 'EXPIRING', row.id, {
          ...c,
          date: date.toISOString(),
          revision: date.toISOString(),
        })
      );
    if (
      renew &&
      target &&
      renewalEligible(row, target, now) &&
      !row.renewals.some((r) => !['REJECTED', 'CANCELLED'].includes(r.status))
    )
      await prisma.$transaction((tx) => emit(tx, 'RENEWAL', row.id, { ...c, revision: target.id }));
  }
}

async function valid(item: WhatsAppNotification, kind: Kind, c: Context, now: Date) {
  const { referenceId: id, studentId } = item;
  if (kind === 'WELCOME') return true;
  if (kind === 'ANNOUNCEMENT') {
    const row = await prisma.adminAnnouncement.findFirst({ where: { id, status: 'PUBLISHED' } });
    if (!row) return false;
    if (row.audience === 'TEACHERS')
      return !!(await prisma.teacherProfile.findUnique({
        where: { userId: item.recipientUserId },
      }));
    return !!(await prisma.enrollment.findFirst({
      where: {
        ...entitled(now),
        student: { parent: { userId: item.recipientUserId } },
        ...(row.audience === 'GROUP_PARENTS' ? { course: { format: 'GROUP' } } : {}),
      },
    }));
  }
  if (kind === 'PAYMENT' || kind === 'REFUND' || kind === 'RECEIPT') return true; // immutable confirmed event
  if (!studentId) return false;
  if (kind === 'REPORT')
    return !!(await prisma.sessionReport.findFirst({
      where: { id, studentId, publishedAt: { not: null } },
    }));
  if (kind === 'GRADE')
    return !!(await prisma.homeworkSubmission.findFirst({
      where: { id, studentId, accepted: true, publishedAt: { not: null } },
    }));
  if (kind === 'GAME_GRADE')
    return !!(await prisma.educationalGameAttempt.findFirst({
      where: { id, studentId, accepted: true, publishedAt: { not: null }, status: 'COMPLETE' },
    }));
  if (['ENROLLMENT', 'RENEWED', 'EXPIRING', 'EXPIRED', 'RENEWAL'].includes(kind)) {
    const e = await prisma.enrollment.findFirst({
      where: { id, studentId, status: 'ACTIVE', enrolledAt: { lte: now } },
      include: { course: { include: { renewalCourse: true } }, renewals: true },
    });
    if (!e) return false;
    c.course = e.course.title;
    if (e.renewals.some((a) => a.status === 'APPROVED')) return false;
    if (kind === 'RENEWAL')
      return (
        renewalEligible(e, e.course.renewalCourse, now) &&
        e.course.renewalCourseId === c.revision &&
        !e.renewals.some((a) => !['REJECTED', 'CANCELLED'].includes(a.status))
      );
    const end = e.course.subscriptionEndsAt;
    if (kind === 'EXPIRED' || kind === 'EXPIRING')
      return !!end && end.toISOString() === c.date && (kind === 'EXPIRED' ? end <= now : end > now);
    return !end || end > now;
  }
  const game = c.game
    ? await prisma.teacherGameAssignment.findFirst({ where: { id, mode: 'HOMEWORK' } })
    : null;
  if (c.game && (!game || (game.studentId && game.studentId !== studentId))) return false;
  const session = await prisma.classSession.findUnique({
    where: { id: game?.sessionId ?? id },
    include: { homework: true, course: true },
  });
  if (
    !session ||
    (session.individualStudentId && session.individualStudentId !== studentId) ||
    !(await prisma.enrollment.findFirst({
      where: { studentId, courseId: session.courseId, ...entitled(now) },
    }))
  )
    return false;
  c.course = session.course.title;
  if (kind === 'CANCEL') return session.status === 'CANCELLED';
  if (kind === 'REMINDER' || kind === 'CHANGE') {
    if (c.date && session.scheduledAt.toISOString() !== c.date) return false;
    c.date = session.scheduledAt.toISOString();
    return (
      session.status === 'SCHEDULED' &&
      session.scheduledAt > now &&
      (!session.course.subscriptionEndsAt ||
        session.scheduledAt < session.course.subscriptionEndsAt)
    );
  }
  if (!game && !session.homework?.publishedAt) return false;
  const permission = await prisma.academicPermission.findFirst({
    where: { studentId, ...(game ? { assignmentId: id } : { sessionId: id }) },
  });
  if (kind === 'AUTHORIZE')
    return (
      !!permission &&
      String(permission.allowedThrough) === c.revision &&
      (game ?? session.homework)!.maxAttempts > 1 &&
      permission.allowedThrough > 1 &&
      (!permission.expiresAt || permission.expiresAt > now)
    );
  if (kind === 'EXTEND' || kind === 'REOPEN')
    return (
      permission?.dueAt?.toISOString() === c.date && !!permission?.dueAt && permission.dueAt > now
    );
  const due = (game ?? session.homework)?.dueAt;
  if (kind === 'DEADLINE' && session.homework?.version.toString() !== c.revision) return false;
  if (kind === 'HOMEWORK') c.date = due?.toISOString();
  return !c.date || due?.toISOString() === c.date;
}

export function emailReady() {
  return !!(
    config.TRANSACTIONAL_EMAIL_ENABLED &&
    config.SMTP_HOST &&
    config.MAIL_FROM &&
    (!config.SMTP_USER || config.SMTP_PASSWORD)
  );
}
async function deliver(item: WhatsAppNotification, now: Date): Promise<Outcome> {
  const kind = kindSchema.parse(item.kind);
  const s = await rule(prisma, kind);
  const user = await prisma.user.findUnique({ where: { id: item.recipientUserId } });
  if (
    !user ||
    user.suspendedAt ||
    user.role === 'STUDENT' ||
    (item.channel === 'EMAIL' ? !s.email : !s.whatsapp) ||
    !permitted(user, kind, item.channel)
  )
    return { status: 'SKIPPED' };
  const child = item.studentId
    ? await prisma.studentProfile.findFirst({
        where: { id: item.studentId, parent: { userId: user.id }, user: { suspendedAt: null } },
        include: { user: true },
      })
    : null;
  if (item.studentId && (!child || user.role !== 'PARENT')) return { status: 'SKIPPED' };
  const c = contextSchema.parse(item.context ?? {});
  if (!(await valid(item, kind, c, now))) return { status: 'CANCELLED' };
  if (kind === 'REMINDER' || kind === 'EXPIRING') {
    if (!s.minutes || !c.date || Date.parse(c.date) - +now > s.minutes * 60000)
      return { status: 'CANCELLED' };
  }
  const { lang, title, body, href } = await render(prisma, kind, user, s, c);
  const link = config.FRONTEND_URL.replace(/\/$/, '') + href;
  if (item.channel === 'EMAIL') return sendTransactional(user.email, title, body, link, lang);
  const name = providerName(kind, s, lang);
  if (!name) return { status: 'SKIPPED' };
  return sendWhatsapp(user.whatsappPhone!.replace(/^\+/, ''), name, lang, item.id, [
    child?.user.name ?? user.name,
    c.course ?? 'MIDAD',
    body,
    link,
  ]);
}
export async function dispatchNotifications(now = new Date()) {
  const state = notificationConfiguration();
  await enqueueReminders(now);
  await prisma.whatsAppNotification.updateMany({
    where: { status: 'SENDING', lockedAt: { lt: new Date(+now - 120000) } },
    data: { status: 'UNKNOWN', lastError: 'Interrupted dispatch' },
  });
  let processed = 0;
  const channels = [
    ...(state.enabled && state.transport ? ['WHATSAPP'] : []),
    ...(emailReady() ? ['EMAIL'] : []),
  ];
  if (!channels.length) return { ...state, processed };
  for (let i = 0; i < 10; i++) {
    const item = await prisma.$transaction(async (tx) => {
      const candidate = await tx.whatsAppNotification.findFirst({
        where: { status: 'PENDING', availableAt: { lte: now }, channel: { in: channels } },
        orderBy: [{ availableAt: 'asc' }, { id: 'asc' }],
      });
      if (!candidate) return null;
      const claim = await tx.whatsAppNotification.updateMany({
        where: { id: candidate.id, status: 'PENDING', attempts: candidate.attempts },
        data: { status: 'SENDING', attempts: { increment: 1 }, lockedAt: new Date() },
      });
      if (!claim.count) return null;
      await tx.auditEvent.create({
        data: {
          targetId: candidate.id,
          action: 'NOTIFICATION_CLAIM',
          details: { channel: candidate.channel, attempt: candidate.attempts + 1 },
        },
      });
      return tx.whatsAppNotification.findUniqueOrThrow({ where: { id: candidate.id } });
    });
    if (!item) break;
    processed++;
    let outcome: Outcome;
    try {
      outcome = await deliver(item, new Date());
    } catch {
      outcome = { status: 'UNKNOWN' };
    }
    const limit = (await rule(prisma, kindSchema.parse(item.kind))).limit;
    const retry = outcome.retryable && item.attempts < limit;
    const legacySkip =
      item.channel === 'WHATSAPP' &&
      outcome.status === 'CANCELLED' &&
      ['REMINDER', 'ENROLLMENT', 'REPORT', 'GRADE'].includes(item.kind);
    const status = retry ? 'PENDING' : legacySkip ? 'SKIPPED' : outcome.status;
    await prisma.$transaction(async (tx) => {
      await tx.whatsAppNotification.updateMany({
        where: { id: item.id, status: 'SENDING', attempts: item.attempts },
        data: {
          status,
          providerId: outcome.providerId,
          retryable: !!outcome.retryable,
          acceptedAt: status === 'ACCEPTED' ? new Date() : undefined,
          lastError:
            outcome.status === 'FAILED'
              ? 'Provider rejection'
              : outcome.status === 'UNKNOWN'
                ? 'Unconfirmed transport outcome'
                : '',
          availableAt: new Date(Date.now() + Math.min(3600, 60 * 2 ** item.attempts) * 1000),
        },
      });
      await tx.auditEvent.create({
        data: {
          targetId: item.id,
          action: 'NOTIFICATION_ATTEMPT',
          details: {
            attempt: item.attempts,
            channel: item.channel,
            status: outcome.status,
            requeued: !!retry,
          },
        },
      });
    });
  }
  return { ...state, processed };
}
