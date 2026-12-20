import type { FastifyRequest, FastifyReply } from 'fastify';

// Extends @fastify/jwt so request.user is typed everywhere
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { id: string; email?: string; role: string; name?: string; version?: number; sessionId?: string; mfa?: boolean; remember?: boolean; purpose?: 'whiteboard' | 'parent-return' | 'mfa-setup' | 'mfa-challenge'; roomName?: string; parentId?: string; parentUserId?: string; parentVersion?: number; childId?: string };
    user: { id: string; email?: string; role: string; name?: string; version?: number; sessionId?: string; mfa?: boolean; remember?: boolean; purpose?: 'whiteboard' | 'parent-return' | 'mfa-setup' | 'mfa-challenge'; roomName?: string; parentId?: string; parentUserId?: string; parentVersion?: number; childId?: string };
  }
}

// Adds app.authenticate as a known method on every FastifyInstance
declare module 'fastify' {
  interface FastifyInstance {
    authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void>;
  }
}
