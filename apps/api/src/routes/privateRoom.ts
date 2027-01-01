import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { appearance, accessories, earnedArt } from './petAppearance';

const ref = z.string().cuid().nullable();
const layout = z
  .object({ desk: ref, shelf: ref, badge: ref, card: ref, revision: z.string().uuid().nullable() })
  .strict();
const change = layout.extend({ account: z.string().min(1).max(128) });
type Layout = z.infer<typeof layout>;
const empty: Layout = { desk: null, shelf: null, badge: null, card: null, revision: null };
function read(value: Prisma.JsonValue) {
  return layout.safeParse(value).data ?? empty;
}
export const decor = {
  desk: ['objects-book', 'travel-journal', 'travel-lens'],
  shelf: ['objects-key', 'travel-chest', 'travel-opened'],
};
export function roomSlot(url: string | null) {
  return (['desk', 'shelf'] as const).find((key) =>
    decor[key].some((id) => url === '/game-art/v1/' + id + '.webp')
  );
}
// Called with the same student lock and transaction as the ownership reversal.
export async function clearDisplay(
  tx: Prisma.TransactionClient,
  studentId: string,
  itemId: string,
  kind: 'card' | 'decoration'
) {
  const room = read((await tx.studentRoom.findUnique({ where: { studentId } }))?.layout ?? null);
  let changed = false;
  for (const key of kind === 'card' ? (['card'] as const) : (['desk', 'shelf'] as const)) {
    if (room[key] === itemId) {
      room[key] = null;
      changed = true;
    }
  }
  if (changed)
    await tx.studentRoom.update({
      where: { studentId },
      data: { layout: { ...room, revision: randomUUID() } },
    });
}
export function registerPrivateRoom(app: FastifyInstance) {
  app.get('/room/decorations', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN') return reply.code(403).send({ error: 'Admin only' });
    return {
      data: Object.entries(decor).flatMap(([slot, ids]) =>
        ids.map((id) => ({ slot, url: '/game-art/v1/' + id + '.webp' }))
      ),
    };
  });
  app.route({
    method: ['GET', 'PATCH'],
    url: '/room',
    preHandler: [app.authenticate],
    async handler(request, reply) {
      reply.header('Cache-Control', 'private, no-store');
      if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student only' });
      const userId = request.user.id;
      const input = request.method === 'PATCH' ? change.parse(request.body) : null;
      if (input && input.account !== userId)
        return reply.code(403).send({ error: 'Account changed' });
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE "userId"=${userId} FOR UPDATE`;
        const profile = await tx.studentProfile.findUnique({
          where: { userId },
          select: { id: true, totalPoints: true, privateRoom: true },
        });
        if (!profile) return { status: 404, error: 'Student unavailable' };
        const studentId = profile.id;
        const current = read(profile.privateRoom?.layout ?? null);
        if (input && input.revision !== current.revision)
          return { status: 409, error: 'Reload room' };
        const items = await tx.studentCosmeticOwnership.findMany({
          where: { studentId, item: { approved: true, kind: 'BACKGROUND' } },
          select: { item: { select: { id: true, name: true, imageUrl: true } } },
        });
        const decorations = items.flatMap(({ item }) => {
          const key = roomSlot(item.imageUrl);
          return key ? [{ ...item, slot: key }] : [];
        });
        const badges = (
          await tx.achievement.findMany({
            where: { studentId },
            select: {
              badge: { select: { id: true, name: true, description: true, iconUrl: true } },
            },
            orderBy: { earnedAt: 'desc' },
          })
        ).map(({ badge }) => ({ ...badge, imageUrl: badge.iconUrl }));
        const cards = (
          await tx.studentCollectibleCard.findMany({
            where: { studentId, revokedAt: null },
            select: {
              card: { select: { id: true, name: true, description: true, imageUrl: true } },
            },
            orderBy: { acquiredAt: 'desc' },
          })
        ).map((c) => c.card);
        const choices = {
          desk: decorations.filter((i) => i.slot === 'desk'),
          shelf: decorations.filter((i) => i.slot === 'shelf'),
          card: cards,
          badge: badges,
        };
        const saved = { ...current };
        for (const key of ['desk', 'shelf', 'card', 'badge'] as const) {
          const id = input ? input[key] : current[key];
          const valid = id === null || choices[key].some((x) => x.id === id);
          if (input && !valid) return { status: 403, error: 'Incompatible or unowned display' };
          saved[key] = valid ? id : null;
        }
        if (input) {
          saved.revision = randomUUID();
          await tx.studentRoom.upsert({
            where: { studentId },
            create: { studentId, layout: saved },
            update: { layout: saved },
          });
        }
        const rank = await tx.educationalRank.findFirst({
          where: { published: true, minimumXp: { lte: profile.totalPoints } },
          orderBy: { minimumXp: 'desc' },
          select: { name: true },
        });
        const active = await tx.studentPet.findFirst({
          where: { studentId, selected: true, revokedAt: null },
          select: {
            id: true,
            name: true,
            stage: true,
            definition: { select: { imageUrl: true } },
            ...earnedArt,
          },
        });
        const pet = active
          ? {
              id: active.id,
              name: active.name,
              stage: active.stage,
              imageUrl: appearance(active),
              layers: (await accessories(tx, studentId, appearance(active), true))
                .filter((i) => i.equipped)
                .map((i) => i.imageUrl),
            }
          : null;
        return {
          status: 200,
          data: { userId, saved, choices, pet, rank: rank?.name ?? null, xp: profile.totalPoints },
        };
      });
      return reply
        .code(result.status)
        .send('error' in result ? { error: result.error } : { data: result.data });
    },
  });
}
