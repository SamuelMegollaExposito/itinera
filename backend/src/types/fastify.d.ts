import type { FastifyReply, FastifyRequest } from 'fastify';
import type { TokenPayload } from '../modules/auth/auth.service';

// Module augmentation: teaches TypeScript about the properties our plugins add.
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: TokenPayload;
    user: TokenPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    /** preHandler hook that rejects requests without a valid Bearer token. */
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    /** preHandler hook that verifies a Bearer token only when one is sent. */
    optionalAuthenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
