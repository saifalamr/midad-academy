import type { FastifyRequest } from 'fastify';
import { prisma } from './prisma';

// Replacement credentials must be individually revocable just like the initial login.
export async function createSessionId(
  request: FastifyRequest,
  userId: string,
  tokenVersion: number,
  db: Pick<typeof prisma, 'userSession'> = prisma
) {
  const session = await db.userSession.create({
    data: {
      userId,
      tokenVersion,
      userAgent: String(request.headers['user-agent'] ?? '').slice(0, 256),
      expiresAt: new Date(Date.now() + 7 * 86400000),
    },
    select: { id: true },
  });
  return session.id;
}
