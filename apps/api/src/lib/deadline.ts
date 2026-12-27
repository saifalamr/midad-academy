import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { httpError } from './access';

// Same default exposed by academy administration before the first settings save.
export const academyDefaultZone = 'Asia/Riyadh';
export const deadlineFields = {
  deadline: z
    .discriminatedUnion('mode', [
      z.object({ mode: z.literal('NONE') }),
      z.object({ mode: z.literal('DAY'), value: z.string().date() }),
      z.object({
        mode: z.literal('EXACT'),
        value: z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/),
      }),
    ])
    .optional(),
  latePolicy: z.enum(['ACCEPT', 'REJECT']).optional(),
};
type Input = z.infer<z.ZodObject<typeof deadlineFields>>;

export function academyInstant(value: string, zone: string) {
  const day = value.length === 10;
  const target = Date.parse(value + (day ? 'T00:00:00Z' : ':00Z'));
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0, value.length) !== value)
    throw httpError(400, 'تاريخ غير صالح');
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  function wall(ms: number) {
    const p = Object.fromEntries(format.formatToParts(ms).map(({ type, value }) => [type, value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  }
  const span = 36 * 3600000;
  if (day) {
    // Locate the last millisecond before the calendar advances, even across a missing midnight.
    let lo = target - span,
      hi = target + 2 * span;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (wall(mid) < target + 86400000) lo = mid;
      else hi = mid;
    }
    if (wall(lo) >= target) return new Date(lo);
  } else {
    const possible = new Set<number>();
    for (const sample of [target - span, target, target + span]) {
      const instant = target - (wall(sample) - sample);
      if (wall(instant) === target) possible.add(instant);
    }
    if (possible.size === 1) return new Date([...possible][0]);
  }
  throw httpError(
    400,
    'وقت غير موجود أو متكرر. اختر وقتًا آخر / Missing or repeated time. Choose another time.'
  );
}

export async function deadlineUpdate(
  tx: Prisma.TransactionClient,
  body: Input & { dueAt?: string | null }
) {
  const { deadline, latePolicy, dueAt } = body;
  if (!deadline)
    return {
      latePolicy,
      ...(dueAt === undefined
        ? {}
        : { dueAt: dueAt ? new Date(dueAt) : null, deadlineMode: null, deadlineZone: null }),
    };
  if (dueAt !== undefined) throw httpError(400, 'حدد موعدًا واحدًا');
  if (deadline.mode === 'NONE')
    return { latePolicy, dueAt: null, deadlineMode: null, deadlineZone: null };
  const settings = await tx.academySettings.findUnique({ where: { id: 'academy' } });
  const zone=settings?.timeZone??academyDefaultZone;
  return {
    latePolicy,
    dueAt: academyInstant(deadline.value, zone),
    deadlineMode: deadline.mode,
    deadlineZone: zone,
  };
}

export function classify(deadline: { dueAt: Date | null; latePolicy: string }, now: Date) {
  const late = !!deadline.dueAt && now > deadline.dueAt;
  if (late && deadline.latePolicy === 'REJECT')
    throw httpError(409, 'انتهى موعد التسليم / Deadline passed');
  return late;
}
