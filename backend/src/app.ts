import cors from '@fastify/cors';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import type { Env } from './config/env';
import { authRoutes } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import type { PasswordHasher } from './modules/auth/password-hasher';
import type { HealthProbe } from './modules/health/health.routes';
import { healthRoutes } from './modules/health/health.routes';
import type { UserRepository } from './modules/users/user.repository';
import authPlugin from './plugins/auth.plugin';
import { errorHandler } from './shared/errors/error-handler';

/**
 * @description Everything the application needs from the outside world.
 * This is the composition root's contract: production wires Prisma/Redis
 * implementations, tests wire in-memory fakes.
 */
export interface AppDependencies {
  env: Pick<Env, 'NODE_ENV' | 'JWT_SECRET' | 'JWT_EXPIRES_IN' | 'CORS_ORIGIN'>;
  userRepository: UserRepository;
  passwordHasher: PasswordHasher;
  healthProbes?: Record<string, HealthProbe>;
}

/**
 * @description Builds a fully configured Fastify instance without listening on a port.
 * Keeping construction separate from `listen()` lets tests drive the app
 * in-process with Supertest or `app.inject()`.
 * @param deps - Injected dependencies.
 * @returns A ready-to-use Fastify instance.
 */
export async function buildApp(deps: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      deps.env.NODE_ENV === 'test'
        ? false
        : deps.env.NODE_ENV === 'development'
          ? { transport: { target: 'pino-pretty' } }
          : true,
  });

  app.setErrorHandler(errorHandler);

  await app.register(cors, {
    origin: deps.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
    credentials: true,
  });
  await app.register(authPlugin, {
    secret: deps.env.JWT_SECRET,
    expiresIn: deps.env.JWT_EXPIRES_IN,
  });

  const authService = new AuthService(deps.userRepository, deps.passwordHasher, {
    issue: (payload) => app.jwt.sign(payload),
  });

  await app.register(healthRoutes, { prefix: '/api', probes: deps.healthProbes ?? {} });
  await app.register(authRoutes, { prefix: '/api/auth', authService });

  return app;
}
