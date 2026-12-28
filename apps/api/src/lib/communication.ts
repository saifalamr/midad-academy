import type { Prisma, User } from '@prisma/client';
import { z } from 'zod';
import { academyDefaultZone } from './deadline';
import { entitled } from './entitlement';
import { config } from '../config';
import { audit } from './academy-operations';

export type Tx = Prisma.TransactionClient;
const texts = {
  WELCOME: ['مرحبًا بك في أكاديمية مداد', 'Welcome to MIDAD Academy'],
  ENROLLMENT: ['تم تأكيد التسجيل', 'Enrollment confirmed'],
  RENEWED: ['تجدد الاشتراك يدويًا', 'Manual renewal confirmed'],
  PAYMENT: ['تأكد استلام الدفعة', 'Payment confirmed'],
  RECEIPT: [
    'إيصال دفع عادي متاح وليس فاتورة ضريبية',
    'Ordinary receipt available. This is not a tax invoice.',
  ],
  REFUND: ['تأكد رد المبلغ', 'Refund confirmed'],
  REMINDER: ['تذكير بحصة قادمة', 'Upcoming lesson'],
  CHANGE: ['تغير موعد الحصة', 'Lesson schedule changed'],
  CANCEL: ['ألغيت الحصة', 'Lesson cancelled'],
  HOMEWORK: ['واجب جديد', 'New homework'],
  DEADLINE: ['تغير موعد الواجب', 'Homework deadline changed'],
  EXTEND: ['تم تمديد موعد الواجب', 'Homework deadline extended'],
  REOPEN: ['أعيد فتح الواجب', 'Homework reopened'],
  AUTHORIZE: ['سُمح بإعادة المحاولة', 'Retake authorized'],
  GRADE: ['نُشرت نتيجة معتمدة', 'An approved result was published'],
  GAME_GRADE: ['نُشرت نتيجة اللعبة المعتمدة', 'Assessed game result published'],
  REPORT: ['نُشر تقرير الحصة', 'Lesson report published'],
  EXPIRING: ['اقترب انتهاء الاشتراك', 'Subscription ending soon'],
  EXPIRED: ['انتهى الاشتراك', 'Subscription expired'],
  RENEWAL: ['نافذة التجديد اليدوي مفتوحة', 'Manual renewal window open'],
  ANNOUNCEMENT: ['إعلان جديد من الأكاديمية', 'New academy announcement'],
};
export type Kind = keyof typeof texts;
export const kinds = Object.keys(texts) as Kind[];
export const kindSchema = z.custom<Kind>(
  (v) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(texts, v)
);
const legacy = ['ENROLLMENT', 'REMINDER', 'GRADE', 'REPORT'];
const academic = [
  'HOMEWORK',
  'DEADLINE',
  'EXTEND',
  'REOPEN',
  'AUTHORIZE',
  'GRADE',
  'GAME_GRADE',
  'REPORT',
];
const optional = ['REMINDER', ...academic, 'ANNOUNCEMENT', 'EXPIRING', 'EXPIRED', 'RENEWAL'];
export const preferences = z
  .object({
    language: z.enum(['ar', 'en']).optional(),
    email: z.boolean().optional(),
    events: z.array(kindSchema).optional(),
  })
  .strict();
const copy = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .regex(/^[^<>{}\r\n]+$/);
const provider = z
  .string()
  .max(128)
  .regex(/^[a-z0-9_]*$/);
export const settingsSchema = z
  .object({
    inApp: z.boolean(),
    email: z.boolean(),
    whatsapp: z.boolean(),
    ar: copy,
    en: copy,
    templateAr: provider,
    templateEn: provider,
    minutes: z.number().int().positive().max(525600).nullable(),
    limit: z.number().int().min(1).max(10),
  })
  .strict();
export type Settings = z.infer<typeof settingsSchema>;
export type Context = {
  studentId?: string;
  userId?: string;
  date?: string;
  amount?: string;
  currency?: string;
  course?: string;
  revision?: string;
  existingNotice?: boolean;
  game?: boolean;
};
export const contextSchema = z.object({
  studentId: z.string().optional(),
  userId: z.string().optional(),
  date: z.string().datetime().optional(),
  amount: z.string().optional(),
  currency: z.string().optional(),
  course: z.string().optional(),
  revision: z.string().optional(),
  existingNotice: z.boolean().optional(),
  game: z.boolean().optional(),
});
export function defaults(kind: Kind): Settings {
  return {
    ar: texts[kind][0],
    en: texts[kind][1],
    inApp: true,
    email: false,
    whatsapp: legacy.includes(kind),
    templateAr: '',
    templateEn: '',
    minutes: kind === 'REMINDER' ? 10 : null,
    limit: 5,
  };
}
export async function rule(tx: Tx, kind: Kind) {
  const r = await tx.communicationRule.findUnique({ where: { kind } });
  return r ? settingsSchema.parse(r.settings) : defaults(kind);
}
export function providerName(kind: Kind, s: Settings, lang: 'ar' | 'en') {
  const name = lang === 'ar' ? s.templateAr : s.templateEn;
  return (
    name ||
    (legacy.includes(kind) && config.WHATSAPP_TEMPLATE_LANGUAGE.split('_')[0] === lang
      ? config.WHATSAPP_TEMPLATE_NAME
      : '')
  );
}
export function permitted(user: User, kind: Kind, channel: string) {
  const pref = preferences.parse(user.communication ?? {});
  if (
    channel === 'WHATSAPP' &&
    (!user.whatsappOptIn || !/^\+?[1-9]\d{7,14}$/.test(user.whatsappPhone ?? ''))
  )
    return false;
  if (channel === 'WHATSAPP' && ['PAYMENT', 'REFUND'].includes(kind))
    return pref.events?.includes(kind) ?? false;
  if (!optional.includes(kind)) return true;
  if (channel === 'EMAIL' && !pref.email) return false;
  return pref.events?.includes(kind) ?? (channel === 'WHATSAPP' && legacy.includes(kind));
}
export async function render(tx: Tx, kind: Kind, user: User, s: Settings, c: Context) {
  const academy = await tx.academySettings.findUnique({ where: { id: 'academy' } });
  const pref = preferences.parse(user.communication ?? {});
  const lang =
    pref.language ??
    (user.role === 'STUDENT'
      ? (await tx.studentProfile.findUnique({ where: { userId: user.id } }))?.uiLanguage === 'en'
        ? 'en'
        : 'ar'
      : undefined) ??
    (academy?.defaultLanguage === 'en' ? 'en' : 'ar');
  const zone = academy?.timeZone ?? academyDefaultZone;
  const date = c.date
    ? new Intl.DateTimeFormat(lang + '-u-ca-gregory', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: zone,
      }).format(new Date(c.date)) +
      ' ' +
      zone
    : '';
  const money =
    c.amount && c.currency
      ? new Intl.NumberFormat(lang, { style: 'currency', currency: c.currency }).format(
          Number(c.amount)
        )
      : '';
  const title = s[lang];
  const body = [title, c.course, date, money].filter(Boolean).join(' · ');
  const href =
    user.role === 'STUDENT'
      ? academic.includes(kind) && kind !== 'REPORT'
        ? '/student/homework'
        : '/student'
      : user.role === 'PARENT'
        ? kind === 'ENROLLMENT'
          ? '/academy'
          : academic.includes(kind) && kind !== 'REPORT'
            ? '/parent/homework'
            : '/parent'
        : user.role === 'TEACHER'
          ? '/teacher'
          : '/admin';
  return { lang, title, body, href };
}
export async function emit(tx: Tx, kind: Kind, referenceId: string, c: Context) {
  const child = c.studentId
    ? await tx.studentProfile.findUnique({
        where: { id: c.studentId },
        include: { user: true, parent: { include: { user: true } } },
      })
    : null;
  const recipient = c.studentId
    ? child?.parent?.user
    : c.userId
      ? await tx.user.findUnique({ where: { id: c.userId } })
      : null;
  if (c.userId && recipient?.id !== c.userId) return;
  const s = await rule(tx, kind);
  const identity = [kind, referenceId, c.studentId, c.revision].filter(Boolean).join(':');
  if (child && s.inApp && !c.existingNotice && !['PAYMENT', 'REFUND', 'RECEIPT'].includes(kind)) {
    const { title, body, href } = await render(tx, kind, child.user, s, c);
    await tx.studentNotification.createMany({
      data: { eventKey: identity, studentId: child.id, title, body, href },
      skipDuplicates: true,
    });
  }
  if (
    !recipient ||
    recipient.suspendedAt ||
    recipient.role === 'STUDENT' ||
    (c.studentId && recipient.role !== 'PARENT') ||
    (c.userId && c.userId !== recipient.id)
  )
    return;
  const userId = recipient.id;
  if (s.inApp && !c.existingNotice) {
    const { title, body, href } = await render(tx, kind, recipient, s, c);
    await tx.academyNotice.createMany({
      data: { eventKey: identity + ':' + userId, userId, title, body, href },
      skipDuplicates: true,
    });
  }
  for (const channel of ['EMAIL', 'WHATSAPP']) {
    if (
      channel === 'EMAIL'
        ? !s.email
        : !s.whatsapp || ['WELCOME', 'RECEIPT'].includes(kind) || recipient.role !== 'PARENT'
    )
      continue;
    const key =
      channel === 'WHATSAPP' && legacy.includes(kind) && !c.revision
        ? (kind === 'REMINDER' ? identity : kind + ':' + referenceId) + ':' + userId
        : channel + ':' + identity + ':' + userId;
    const allowed = permitted(recipient, kind, channel);
    await tx.whatsAppNotification.createMany({
      data: {
        key,
        kind,
        referenceId,
        channel,
        recipientUserId: userId,
        studentId: c.studentId,
        context: c,
        status: allowed ? 'PENDING' : 'SKIPPED',
      },
      skipDuplicates: true,
    });
  }
}
export async function forSession(
  tx: Tx,
  id: string,
  kind: Kind,
  c: Context = {},
  reference = id,
  target?: string
) {
  const session = await tx.classSession.findUnique({ where: { id } });
  if (!session || (target && session.individualStudentId && target !== session.individualStudentId))
    return;
  const rows = await tx.enrollment.findMany({
    where: {
      courseId: session.courseId,
      ...entitled(),
      studentId: target ?? session.individualStudentId ?? undefined,
      student: { user: { suspendedAt: null } },
    },
  });
  for (const e of rows) await emit(tx, kind, reference, { ...c, studentId: e.studentId });
}
export async function savePreferences(
  tx: Tx,
  id: string,
  changes: Partial<Pick<User, 'name' | 'whatsappOptIn' | 'whatsappPhone'>>,
  options?: z.infer<typeof preferences>
) {
  const phoneChanged =
    changes.whatsappPhone !== undefined &&
    (await tx.user.findUniqueOrThrow({ where: { id }, select: { whatsappPhone: true } }))
      .whatsappPhone !== changes.whatsappPhone;
  const user = await tx.user.update({
    where: { id },
    data: { ...changes, ...(options ? { communication: options } : {}) },
  });
  const pending = await tx.whatsAppNotification.findMany({
    where: { recipientUserId: id, status: 'PENDING' },
  });
  for (const row of pending) {
    if (
      (phoneChanged && row.channel === 'WHATSAPP') ||
      !permitted(user, kindSchema.parse(row.kind), row.channel)
    )
      await tx.whatsAppNotification.updateMany({
        where: { id: row.id, status: 'PENDING' },
        data: { status: 'SKIPPED' },
      });
  }
  await audit(tx, id, 'COMMUNICATION_PREFERENCES', id, {
    whatsapp: user.whatsappOptIn,
    ...options,
  });
  return {
    name: user.name,
    email: user.email,
    whatsappPhone: user.whatsappPhone,
    whatsappOptIn: user.whatsappOptIn,
    communication: user.communication,
  };
}
export async function financialEvent(
  tx: Tx,
  kind: 'PAYMENT' | 'REFUND' | 'RECEIPT',
  payment: {
    userId: string;
    applicationId: string | null;
    currency: string;
    requiresReview: boolean;
  },
  reference: string,
  amount: string
) {
  if (payment.requiresReview && kind !== 'REFUND') return;
  const payer = await tx.user.findUniqueOrThrow({
    where: { id: payment.userId },
    select: { role: true, studentProfile: { select: { id: true } } },
  });
  const application = payment.applicationId
    ? await tx.courseApplication.findUnique({ where: { id: payment.applicationId } })
    : null;
  await emit(tx, kind, reference, {
    userId: payer.role === 'STUDENT' ? undefined : payment.userId,
    studentId: application?.studentId ?? payer.studentProfile?.id,
    currency: payment.currency,
    amount,
  });
}
