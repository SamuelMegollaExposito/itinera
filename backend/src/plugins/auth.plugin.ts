import fastifyJwt from '@fastify/jwt';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { UnauthorizedError } from '../shared/errors/app-error';

/** Options of {@link authPlugin}. */
export interface AuthPluginOptions {
  secret: string;
  expiresIn: string;
}

/**
 * @description Registers `@fastify/jwt` and decorates the instance with an
 * `authenticate` hook. Wrapped with `fastify-plugin` so the decorators are
 * visible outside this plugin's encapsulation context.
 * @param app - Fastify instance.
 * @param options - JWT secret and token lifetime.
 */
async function authPlugin(app: FastifyInstance, options: AuthPluginOptions): Promise<void> {
  await app.register(fastifyJwt, {
    secret: options.secret,
    sign: { expiresIn: options.expiresIn },
  });

  app.decorate('authenticate', async (request) => {
    try {
      // Reads "Authorization: Bearer <token>", verifies the signature and
      // expiry, then stores the payload in `request.user`.
      await request.jwtVerify();
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }
  });

  // Public endpoints that personalise the response when a token is present
  // (e.g. "liked by me" flags in the feed). A *present but invalid* token is still rejected.
  app.decorate('optionalAuthenticate', async (request) => {
    if (!request.headers.authorization) return;
    try {
      await request.jwtVerify();
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }
  });
}

export default fp(authPlugin, { name: 'auth-plugin' });
