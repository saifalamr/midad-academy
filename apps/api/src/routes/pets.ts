import { accessories, petSlot, appearance, earnedArt, cub, adult } from './petAppearance';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

const id = z.string().cuid();
const mediaUrl = z
  .string()
  .max(2048)
  .refine(
    (value) =>
      value.startsWith('https://') ||
      value.startsWith('/stitch/') ||
      value === cub ||
      value === adult
  );
const petInput = z
  .object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().min(1).max(1000),
    imageUrl: mediaUrl,
    habitatUrl: mediaUrl.nullable().optional(),
    starterEligible: z.boolean(),
    published: z.boolean(),
    storeItemId: id.nullable().optional(),
  })
  .strict();
class PetError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export async function petRoutes(app: FastifyInstance) {
  async function studentFor(
    request: { user: { id: string; role: string } },
    reply: { code: (status: number) => { send: (body: object) => unknown } }
  ) {
    if (request.user.role !== 'STUDENT') {
      reply.code(403).send({ error: 'Student access required' });
      return null;
    }
    const student = await prisma.studentProfile.findUnique({
      where: { userId: request.user.id },
      select: { id: true, totalPoints: true },
    });
    if (!student) {
      reply.code(404).send({ error: 'Student profile not found' });
      return null;
    }
    return student;
  }
  async function progress(studentId: string) {
    const [lessons, achievements, student] = await Promise.all([
      prisma.learningState.count({ where: { studentId, completedAt: { not: null } } }),
      prisma.achievement.count({ where: { studentId } }),
      prisma.studentProfile.findUniqueOrThrow({
        where: { id: studentId },
        select: { totalPoints: true },
      }),
    ]);
    return { completedLessons: lessons, achievements, lifetimeXp: student.totalPoints };
  }
  async function checkedStoreItem(storeItemId: string | null | undefined) {
    if (!storeItemId) return true;
    const item = await prisma.rewardStoreItem.findUnique({
      where: { id: storeItemId },
      select: { kind: true },
    });
    return item?.kind === 'PET';
  }
  app.get('/catalog', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentFor(request, reply);
    if (!student) return;
    const [definitions, owned, claim, totals] = await Promise.all([
      prisma.petDefinition.findMany({
        where: {
          OR: [
            { published: true },
            { studentPets: { some: { studentId: student.id, revokedAt: null } } },
          ],
        },
        include: {
          storeItem: { select: { priceCoins: true, published: true, allowedLevels: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.studentPet.findMany({
        where: { studentId: student.id, revokedAt: null },
        select: {
          definitionId: true,
          id: true,
          name: true,
          selected: true,
          stage: true,
          definition: { select: { imageUrl: true } },
          ...earnedArt,
        },
      }),
      prisma.studentPetStarterClaim.findUnique({ where: { studentId: student.id } }),
      prisma.studentRewardEvent.aggregate({
        where: { studentId: student.id },
        _sum: { coins: true },
      }),
    ]);
    const level = (
      await prisma.studentProfile.findUniqueOrThrow({
        where: { id: student.id },
        select: { level: true },
      })
    ).level;
    const layers = await accessories(prisma, student.id, '', true);
    return {
      data: {
        starterClaimed: Boolean(claim),
        balance: totals._sum.coins ?? 0,
        pets: definitions.map((definition) => {
          const pet = owned.find((row) => row.definitionId === definition.id);
          return {
            id: definition.id,
            name: definition.name,
            description: definition.description,
            imageUrl: pet ? appearance(pet) : definition.imageUrl,
            stage: pet?.stage,
            archived: !definition.published,
            accessory: pet?.selected ? layers[0]?.imageUrl : null,
            layers: pet?.selected ? layers.map((i) => i.imageUrl) : [],
            habitatUrl: definition.habitatUrl,
            starterEligible: definition.starterEligible,
            owned: Boolean(pet),
            selected: Boolean(pet?.selected),
            studentPetId: pet?.id ?? null,
            customName: pet?.name ?? null,
            storeItemId: definition.storeItemId,
            priceCoins: definition.storeItem?.published ? definition.storeItem.priceCoins : null,
            locked: Boolean(
              definition.storeItem?.allowedLevels.length &&
              !definition.storeItem.allowedLevels.includes(level)
            ),
          };
        }),
      },
    };
  });
  app.post('/starter', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentFor(request, reply);
    if (!student) return;
    const { definitionId } = z.object({ definitionId: id }).strict().parse(request.body);
    const snapshot = await progress(student.id);
    try {
      const pet = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${student.id} FOR UPDATE`;
        if (await tx.studentPetStarterClaim.findUnique({ where: { studentId: student.id } }))
          throw new PetError(409, 'Starter pet already claimed');
        const definition = await tx.petDefinition.findFirst({
          where: { id: definitionId, published: true, starterEligible: true },
        });
        if (!definition) throw new PetError(404, 'Starter pet unavailable');
        if (
          await tx.studentPet.findUnique({
            where: { studentId_definitionId: { studentId: student.id, definitionId } },
          })
        )
          throw new PetError(409, 'Pet already owned');
        await tx.studentPet.updateMany({
          where: { studentId: student.id, selected: true },
          data: { selected: false },
        });
        const created = await tx.studentPet.create({
          data: {
            studentId: student.id,
            definitionId,
            source: 'STARTER',
            name: definition.name,
            selected: true,
            progressSnapshot: snapshot,
          },
        });
        await tx.studentPetStarterClaim.create({
          data: { studentId: student.id, petId: created.id },
        });
        return created;
      });
      return reply.code(201).send({ data: pet });
    } catch (error) {
      if (error instanceof PetError) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.post('/select', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentFor(request, reply);
    if (!student) return;
    const { definitionId } = z.object({ definitionId: id }).strict().parse(request.body);
    try {
      const pet = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${student.id} FOR UPDATE`;
        const definition = await tx.petDefinition.findUnique({ where: { id: definitionId } });
        if (!definition) throw new PetError(404, 'Pet not found');
        const owned = await tx.studentPet.findFirst({
          where: { studentId: student.id, definitionId, revokedAt: null },
        });
        if (!owned) throw new PetError(403, 'Owned pet required');
        await tx.studentPet.updateMany({
          where: { studentId: student.id, selected: true },
          data: { selected: false },
        });
        return tx.studentPet.update({ where: { id: owned.id }, data: { selected: true } });
      });
      return { data: pet };
    } catch (error) {
      if (error instanceof PetError) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.get('/companion', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentFor(request, reply);
    if (!student) return;
    reply.header('Cache-Control', 'private, no-store');
    const pet = await prisma.studentPet.findFirst({
      where: { studentId: student.id, selected: true, revokedAt: null },
      select: { name: true, stage: true, definition: { select: { imageUrl: true } }, ...earnedArt },
    });
    if (!pet) return { data: null };
    const imageUrl = appearance(pet);
    const layers = await accessories(prisma, student.id, imageUrl, true);
    const layer = layers.find((i) => i.equipped);
    return {
      data: {
        userId: request.user.id,
        name: pet.name,
        imageUrl,
        accessory: layer?.imageUrl ?? null,
        layers: layers.filter((i) => i.equipped).map((i) => i.imageUrl),
      },
    };
  });
  app.patch('/:petId/accessory', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentFor(request, reply);
    if (!student) return;
    const { petId } = z.object({ petId: id }).parse(request.params);
    const { itemId, slot } = z
      .object({ itemId: id.nullable(), slot: z.enum(['collar', 'badge']).optional() })
      .strict()
      .parse(request.body);
    const studentId = student.id;
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
      const pet = await tx.studentPet.findFirst({
        where: { id: petId, studentId, selected: true, revokedAt: null },
        include: { definition: true, ...earnedArt },
      });
      if (!pet) return null;
      const url = appearance(pet);
      const kind = 'PET_ACCESSORY' as const;
      const list = await accessories(tx, studentId, url);
      const target = list.find((i) => i.id === itemId && i.compatible);
      if (itemId && (!target || (slot && target.slot !== slot))) return null;
      const position = target?.slot ?? slot;
      // On the first edit carry a pre-upgrade scarf over from the shared slot.
      const previous = list.find((i) => i.selected && petSlot(i.imageUrl) === 'collar');
      const collarId = position === 'badge' ? previous?.id : position === 'collar' ? itemId : null;
      await tx.studentStoreOwnership.updateMany({
        where: { studentId, petSlot: 'collar' },
        data: { petSlot: null },
      });
      if (collarId)
        await tx.studentStoreOwnership.update({
          where: { studentId_itemId: { studentId, itemId: collarId } },
          data: { petSlot: 'collar' },
        });
      const badgeId =
        position === 'collar' ? list.find((i) => i.selected && i.slot === 'badge')?.id : itemId;
      if (badgeId)
        await tx.studentStoreSelection.upsert({
          where: { studentId_kind: { studentId, kind } },
          create: { studentId, kind, itemId: badgeId },
          update: { itemId: badgeId, selectedAt: new Date() },
        });
      else await tx.studentStoreSelection.deleteMany({ where: { studentId, kind } });
      return accessories(tx, studentId, url);
    });
    if (!result)
      return reply.code(403).send({ error: 'Active pet and compatible owned accessory required' });
    return { data: result };
  });
  app.get('/current', { preHandler: [app.authenticate] }, async (request, reply) => {
    const student = await studentFor(request, reply);
    if (!student) return;
    const pet = await prisma.studentPet.findFirst({
      where: { studentId: student.id, selected: true, revokedAt: null },
      include: { definition: true, ...earnedArt },
      orderBy: { acquiredAt: 'desc' },
    });
    if (!pet) return { data: null };
    const snapshot = await progress(student.id);
    await prisma.studentPet.update({ where: { id: pet.id }, data: { progressSnapshot: snapshot } });
    const imageUrl = appearance(pet);
    const current = { ...pet, evolutions: undefined };
    return {
      data: {
        ...current,
        definition: { ...pet.definition, imageUrl },
        accessories: await accessories(prisma, student.id, imageUrl),
        progressSnapshot: snapshot,
      },
    };
  });
  app.patch<{ Params: { petId: string } }>(
    '/:petId/name',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const student = await studentFor(request, reply);
      if (!student) return;
      const { name } = z
        .object({ name: z.string().trim().min(1).max(40) })
        .strict()
        .parse(request.body);
      const changed = await prisma.studentPet.updateMany({
        where: { id: id.parse(request.params.petId), studentId: student.id, revokedAt: null },
        data: { name },
      });
      if (!changed.count) return reply.code(404).send({ error: 'Owned pet not found' });
      return { data: { name } };
    }
  );
  app.post<{ Params: { petId: string } }>(
    '/:petId/interactions',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const student = await studentFor(request, reply);
      if (!student) return;
      const { kind } = z
        .object({ kind: z.enum(['PET', 'PLAY']) })
        .strict()
        .parse(request.body);
      const pet = await prisma.studentPet.findFirst({
        where: {
          id: id.parse(request.params.petId),
          studentId: student.id,
          selected: true,
          revokedAt: null,
        },
        select: { id: true },
      });
      if (!pet) return reply.code(403).send({ error: 'Selected owned pet required' });
      const interaction = await prisma.studentPetInteraction.create({
        data: { studentId: student.id, petId: pet.id, kind },
      });
      return reply
        .code(201)
        .send({ data: { id: interaction.id, kind, createdAt: interaction.createdAt } });
    }
  );
  app.get('/admin/definitions', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN')
      return reply.code(403).send({ error: 'Administrator access required' });
    return { data: await prisma.petDefinition.findMany({ orderBy: { createdAt: 'desc' } }) };
  });
  app.post('/admin/definitions', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN')
      return reply.code(403).send({ error: 'Administrator access required' });
    const body = petInput.parse(request.body);
    if (!(await checkedStoreItem(body.storeItemId)))
      return reply.code(400).send({ error: 'PET store item required' });
    return reply.code(201).send({
      data: await prisma.petDefinition.create({
        data: {
          ...body,
          storeItemId: body.storeItemId ?? null,
          habitatUrl: body.habitatUrl ?? null,
        },
      }),
    });
  });
  app.patch<{ Params: { definitionId: string } }>(
    '/admin/definitions/:definitionId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      if (request.user.role !== 'ADMIN')
        return reply.code(403).send({ error: 'Administrator access required' });
      const body = petInput.parse(request.body);
      if (!(await checkedStoreItem(body.storeItemId)))
        return reply.code(400).send({ error: 'PET store item required' });
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "PetDefinition" WHERE id=${id.parse(request.params.definitionId)} FOR UPDATE`;
        const current = await tx.petDefinition.findUnique({
          where: { id: id.parse(request.params.definitionId) },
          select: { storeItemId: true, _count: { select: { studentPets: true } } },
        });
        if (current && current.storeItemId !== (body.storeItemId ?? null)) {
          const purchases = current.storeItemId
            ? await tx.studentStorePurchase.count({
                where: { itemId: current.storeItemId },
              })
            : 0;
          if (current._count.studentPets || purchases)
            return reply.code(409).send({ error: 'Owned pet store link cannot change' });
        }
        const changed = await tx.petDefinition.updateMany({
          where: { id: id.parse(request.params.definitionId) },
          data: {
            ...body,
            storeItemId: body.storeItemId ?? null,
            habitatUrl: body.habitatUrl ?? null,
          },
        });
        if (!changed.count) return reply.code(404).send({ error: 'Pet definition not found' });
        return {
          data: await tx.petDefinition.findUniqueOrThrow({
            where: { id: request.params.definitionId },
          }),
        };
      });
    }
  );
  app.post('/admin/grants', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'ADMIN')
      return reply.code(403).send({ error: 'Administrator access required' });
    const { studentId, definitionId, reason } = z
      .object({
        studentId: id,
        definitionId: id,
        reason: z.string().trim().min(1).max(250),
      })
      .strict()
      .parse(request.body);
    try {
      const pet = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${studentId} FOR UPDATE`;
        if (!(await tx.studentProfile.findUnique({ where: { id: studentId } })))
          throw new PetError(404, 'Student not found');
        const definition = await tx.petDefinition.findFirst({
          where: { id: definitionId, published: true },
        });
        if (!definition) throw new PetError(404, 'Published pet not found');
        if (await tx.studentPet.findFirst({ where: { studentId, definitionId, revokedAt: null } }))
          throw new PetError(409, 'Pet already owned');
        const granted = await tx.studentPet.upsert({
          where: { studentId_definitionId: { studentId, definitionId } },
          create: {
            studentId,
            definitionId,
            source: 'GRANT',
            grantedById: request.user.id,
            name: definition.name,
          },
          update: {
            source: 'GRANT',
            grantedById: request.user.id,
            revokedAt: null,
            purchaseId: null,
          },
        });
        await tx.auditEvent.create({
          data: {
            actorId: request.user.id,
            action: 'PET_GRANTED',
            targetId: granted.id,
            details: { studentId, definitionId, reason: reason ?? null },
          },
        });
        return granted;
      });
      return reply.code(201).send({ data: pet });
    } catch (error) {
      if (error instanceof PetError) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
}
