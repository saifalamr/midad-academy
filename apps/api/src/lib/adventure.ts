import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { httpError } from './access';
import { eligibleGameCourses } from './game-eligibility';
import { entitled } from './entitlement';
import { parseGameContent } from './educational-games';

type Tx = Prisma.TransactionClient;
const key = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,79}$/);
const text = z.string().trim().max(1000);
const meta = z
  .object({
    title: text,
    titleEn: text,
    description: text,
    descriptionEn: text,
    image: z
      .string()
      .max(2048)
      .regex(/^(https:\/\/|\/stitch\/|$)/),
    objective: text,
    difficulty: text,
    order: z.number().int().nonnegative(),
    published: z.boolean(),
  })
  .strict();
const named = meta.extend({ key, title: text.min(1) });
const regionDef = named.extend({ mapSlot: z.number().int().min(1).max(100).optional() });
const stage = named.extend({
  versionId: z.string().cuid(),
  region: key.nullable(),
  instructions: text,
  instructionsEn: text,
  required: z.boolean(),
  mode: z.enum(['ALL', 'ANY']),
  needs: z.array(key),
});
export const definition = z
  .object({
    revision: z.number().int().nonnegative(),
    world: meta,
    regions: z.array(regionDef),
    stages: z.array(stage),
  })
  .strict();
type Definition = z.infer<typeof definition>;
type Stage = z.infer<typeof stage>;
export const empty = {
  revision: 0,
  world: {
    title: '',
    titleEn: '',
    image: '',
    description: '',
    descriptionEn: '',
    difficulty: '',
    objective: '',
    order: 0,
    published: false,
  },
  regions: [],
  stages: [],
};

function fail(reason: string) {
  throw httpError(400, reason);
}
export function visible(s: Stage, d: Definition) {
  return s.published && (!s.region || d.regions.some((r) => r.key === s.region && r.published));
}
export function validateGraph(d: Definition) {
  const stages = new Map(d.stages.map((s) => [s.key, s]));
  const slots = d.regions.flatMap((r) => (r.mapSlot ? [r.mapSlot] : []));
  if (new Set(slots).size !== slots.length) fail('Duplicate map position / موضع مكرر على الخريطة');
  const regions = new Set(d.regions.map((r) => r.key));
  if (stages.size !== d.stages.length || regions.size !== d.regions.length)
    fail('Duplicate key / معرّف مكرر');
  const remaining = new Map<string, number>(),
    children = new Map<string, string[]>();
  for (const s of d.stages) {
    if (s.region && !regions.has(s.region)) fail('Unknown region / منطقة غير موجودة: ' + s.key);
    if (s.published && !visible(s, d)) fail('Unpublished region / منطقة غير منشورة: ' + s.key);
    if (new Set(s.needs).size !== s.needs.length)
      fail('Duplicate prerequisite / شرط مكرر: ' + s.key);
    remaining.set(s.key, s.needs.length);
    for (const parent of s.needs) {
      const ref = stages.get(parent);
      if (!ref || s.key === parent || (s.published && !ref.published))
        fail('Invalid or unpublished prerequisite / شرط غير متاح: ' + s.key);
      const next = children.get(parent) ?? [];
      next.push(s.key);
      children.set(parent, next);
    }
  }
  const ready = d.stages.filter((s) => !s.needs.length).map((s) => s.key);
  for (const id of ready)
    for (const next of children.get(id) ?? []) {
      const count = remaining.get(next)! - 1;
      remaining.set(next, count);
      if (!count) ready.push(next);
    }
  if (ready.length !== stages.size) fail('Circular prerequisites / شروط دائرية');
  if (d.world.published && !d.stages.some((s) => s.published))
    fail('Publish an entry stage / انشر مرحلة بداية');
  return ready;
}
export async function latest(tx: Tx, worldId: string) {
  const row = await tx.adventurePath.findFirst({
    where: { worldId },
    orderBy: { revision: 'desc' },
    include: { stages: true },
  });
  if (!row) return definition.parse(empty);
  return definition.parse({
    ...z.object({ world: meta, regions: z.array(regionDef) }).parse(row.metadata),
    revision: row.revision,
    stages: row.stages.map((s) => s.settings),
  });
}
export async function lockWorld(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "EducationalGameWorld" WHERE id=${id} FOR UPDATE`;
}
export async function validatePath(
  tx: Tx,
  worldId: string,
  d: Definition,
  override?: string[],
  withdraw?: string
) {
  const order = validateGraph(d);
  const world = await tx.educationalGameWorld.findUniqueOrThrow({
    where: { id: worldId },
    include: { courses: true },
  });
  const links = override?.map((courseId) => ({ courseId })) ?? world.courses;
  const versions = await tx.educationalGameVersion.findMany({
    where: { id: { in: d.stages.map((s) => s.versionId) }, game: { worldId } },
    include: { game: { include: { assignments: true } } },
  });
  const previous = await tx.adventureStage.findMany({
    where: { path: { worldId } },
    select: { key: true, version: { select: { gameId: true } } },
  });
  const original = new Map(previous.map((v) => [v.key, v.version.gameId]));
  const reachable = new Map<string, Set<string>>();
  for (const id of order) {
    const s = d.stages.find((s) => s.key === id)!;
    const v = versions.find((v) => v.id === s.versionId);
    if (!v || (original.has(id) && original.get(id) !== v.gameId))
      throw httpError(400, 'Unknown game or changed identity / لعبة غير صالحة: ' + id);
    if (!s.published || !d.world.published) continue;
    if (!world.publishedAt || !v.publishedAt || v.gameId === withdraw)
      fail('Unpublished content / محتوى غير منشور: ' + id);
    parseGameContent(v.content, v.game.type);
    const courses = eligibleGameCourses(
      v.game,
      links,
      new Set(links.map((c) => c.courseId))
    ).filter(
      (c) =>
        !s.needs.length ||
        s.needs[s.mode === 'ALL' ? 'every' : 'some']((n) => reachable.get(n)?.has(c))
    );
    if (!courses.length) fail('No reachable course path / لا يوجد مسار متاح للدورة: ' + id);
    reachable.set(id, new Set(courses));
  }
}
export function unlocked(s: Stage, done: Set<string>) {
  return (
    done.has(s.key) ||
    !s.needs.length ||
    s.needs[s.mode === 'ALL' ? 'every' : 'some']((k) => done.has(k))
  );
}
export async function history(tx: Tx, worldId: string, studentId: string) {
  const attempts = await tx.educationalGameAttempt.findMany({
    where: { studentId, stage: { path: { worldId } } },
    orderBy: { startedAt: 'desc' },
    select: {
      stage: { select: { key: true } },
      courseId: true,
      versionId: true,
      id: true,
      score: true,
      maxScore: true,
      completedAt: true,
      status: true,
      pausedAt: true,
    },
  });
  const done = new Set(attempts.filter((a) => a.status === 'COMPLETE').map((a) => a.stage!.key));
  return { attempts, done };
}
export async function allowedStage(tx: Tx, worldId: string, studentId: string, stageKey: string) {
  const d = await latest(tx, worldId);
  const s = d.stages.find((s) => s.key === stageKey);
  if (
    !s ||
    !d.world.published ||
    !visible(s, d) ||
    !unlocked(s, (await history(tx, worldId, studentId)).done)
  )
    throw httpError(403, 'Stage locked / المرحلة مقفلة');
  return tx.adventureStage.findFirstOrThrow({
    where: { path: { worldId, revision: d.revision }, key: stageKey },
  });
}
export function groups(d: Definition) {
  return [null, ...d.regions.filter((r) => r.published).map((r) => r.key)].map((region) => ({
    scope: region ? 'region:' + region : 'world',
    keys: d.stages
      .filter((s) => visible(s, d) && s.required && (!region || s.region === region))
      .map((s) => s.key),
  }));
}
export async function recordProgress(tx: Tx, worldId: string, studentId: string) {
  const d = await latest(tx, worldId);
  const { done } = await history(tx, worldId, studentId);
  const scopes = groups(d).filter((g) => g.keys.length && g.keys.every((k) => done.has(k)));
  if (scopes.length)
    await tx.adventureMilestone.createMany({
      data: scopes.map((g) => ({ worldId, studentId, scope: g.scope, revision: d.revision })),
      skipDuplicates: true,
    });
}
export async function mapFor(
  tx: Tx,
  studentId: string,
  level: string,
  worldId: string,
  limited: boolean
) {
  const d = await latest(tx, worldId);
  const world = await tx.educationalGameWorld.findFirst({
    where: { id: worldId, publishedAt: { not: null } },
    include: { courses: true },
  });
  if (!world || !d.world.published) throw httpError(404, 'Path unavailable');
  const { attempts, done } = await history(tx, worldId, studentId);
  const milestones = await tx.adventureMilestone.findMany({ where: { studentId, worldId } });
  const held = new Set(
    (await tx.enrollment.findMany({ where: { studentId, ...entitled() } })).map((e) => e.courseId)
  );
  const versions = await tx.educationalGameVersion.findMany({
    where: {
      id: { in: d.stages.map((s) => s.versionId) },
      publishedAt: { not: null },
      game: { worldId },
    },
    include: { game: { include: { assignments: true } } },
  });
  const stages = d.stages
    .filter((s) => visible(s, d))
    .sort((a, b) => a.order - b.order)
    .map((s) => {
      const version = versions.find((v) => v.id === s.versionId);
      const courses = version ? eligibleGameCourses(version.game, world.courses, held) : [];
      const runs = attempts.filter((a) => a.stage!.key === s.key);
      const finished = runs.filter((a) => a.status === 'COMPLETE');
      const best = finished
        .filter((a) => a.versionId === s.versionId)
        .sort((a, b) => b.score - a.score)[0];
      const reason = !version
        ? 'CONTENT'
        : !world.allowedLevels.includes(level)
          ? 'LEVEL'
          : !courses.length
            ? 'COURSE'
            : limited
              ? 'TIME'
              : !unlocked(s, done)
                ? 'PATH'
                : null;
      const resume = runs.find((a) => a.status === 'IN_PROGRESS' && courses.includes(a.courseId));
      return {
        ...s,
        gameId: version?.gameId,
        game: version?.game.title,
        completed: done.has(s.key),
        completedAt: finished.at(-1)?.completedAt,
        best: best ? { score: best.score, max: best.maxScore } : null,
        reason,
        missing: reason === 'PATH' ? s.needs.filter((k) => !done.has(k)) : [],
        resume: !reason ? resume?.id : null,
        instructions: reason ? '' : s.instructions,
        instructionsEn: reason ? '' : s.instructionsEn,
      };
    });
  const progress = groups(d).map((g) => ({
    scope: g.scope,
    total: g.keys.length,
    count: g.keys.filter((k) => done.has(k)).length,
    earned: milestones.find((m) => m.scope === g.scope)?.createdAt,
  }));
  const available = stages.filter((s) => !s.reason);
  return {
    world: d.world,
    regions: d.regions.filter((r) => r.published).sort((a, b) => a.order - b.order),
    stages,
    progress,
    continuation:
      attempts.map((a) => available.find((s) => s.resume === a.id)).find(Boolean)?.key ??
      available.find((s) => !s.completed)?.key,
  };
}
