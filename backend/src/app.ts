import cors from '@fastify/cors';
import type { PrismaClient } from '@prisma/client';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import type { Env } from './config/env';
import { authRoutes } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import type { PasswordHasher } from './modules/auth/password-hasher';
import { BudgetService } from './modules/budget/budget.service';
import { feedRoutes } from './modules/feed/feed.routes';
import { FeedService } from './modules/feed/feed.service';
import type { HealthProbe } from './modules/health/health.routes';
import { healthRoutes } from './modules/health/health.routes';
import { socialRoutes } from './modules/social/social.routes';
import { SocialService } from './modules/social/social.service';
import { CollaboratorService } from './modules/trips/collaborator.service';
import { ForkService } from './modules/trips/fork.service';
import { ItineraryService } from './modules/trips/itinerary.service';
import { tripRoutes } from './modules/trips/trip.routes';
import { TripService } from './modules/trips/trip.service';
import { ProfileService } from './modules/users/profile.service';
import { userRoutes } from './modules/users/user.routes';
import type { UserRepository } from './modules/users/user.repository';
import { PrismaUserRepository } from './modules/users/user.repository';
import authPlugin from './plugins/auth.plugin';
import type { Cache } from './shared/cache/cache';
import { errorHandler } from './shared/errors/error-handler';

/**
 * @description Everything the application needs from the outside world.
 * Production wires PostgreSQL/Redis; tests wire a test database and an in-memory cache,
 * or fakes such as an in-memory user repository.
 */
export interface AppDependencies {
  env: Pick<Env, 'NODE_ENV' | 'JWT_SECRET' | 'JWT_EXPIRES_IN' | 'CORS_ORIGIN'>;
  prisma: PrismaClient;
  cache: Cache;
  passwordHasher: PasswordHasher;
  /** Optional override, defaults to the Prisma implementation. */
  userRepository?: UserRepository;
  healthProbes?: Record<string, HealthProbe>;
}

/**
 * @description Builds a fully configured Fastify instance without listening on a port.
 * This function is the *composition root* of the HTTP layer: it instantiates every
 * service with its dependencies (manual dependency injection) and mounts the routes.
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
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  await app.register(authPlugin, {
    secret: deps.env.JWT_SECRET,
    expiresIn: deps.env.JWT_EXPIRES_IN,
  });

  // ---- Services (use cases) ------------------------------------------
  const { prisma, cache } = deps;
  const authService = new AuthService(
    deps.userRepository ?? new PrismaUserRepository(prisma),
    deps.passwordHasher,
    { issue: (payload) => app.jwt.sign(payload) },
  );
  const tripService = new TripService(prisma, cache);
  const itineraryService = new ItineraryService(prisma, cache);
  const forkService = new ForkService(prisma, cache, tripService);
  const collaboratorService = new CollaboratorService(prisma, cache);
  const budgetService = new BudgetService(prisma);
  const socialService = new SocialService(prisma, cache);
  const profileService = new ProfileService(prisma);
  const feedService = new FeedService(prisma, cache);

  // ---- Routes (HTTP adapters) ----------------------------------------
  await app.register(healthRoutes, { prefix: '/api', probes: deps.healthProbes ?? {} });
  await app.register(authRoutes, { prefix: '/api/auth', authService });
  await app.register(userRoutes, { prefix: '/api/users', profileService, socialService });
  await app.register(feedRoutes, { prefix: '/api/feed', feedService });
  await app.register(tripRoutes, {
    prefix: '/api/trips',
    tripService,
    itineraryService,
    forkService,
    collaboratorService,
    budgetService,
  });
  await app.register(socialRoutes, { prefix: '/api/trips', socialService });

  return app;
}
