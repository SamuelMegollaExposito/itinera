import { buildApp } from './app';
import { loadEnv } from './config/env';
import { createPrismaClient } from './infrastructure/prisma';
import { createRedisClient } from './infrastructure/redis';
import { BcryptPasswordHasher } from './modules/auth/password-hasher';
import { PrismaUserRepository } from './modules/users/user.repository';

/**
 * @description Composition root and process entry point: loads configuration,
 * wires concrete infrastructure into the app, starts listening and installs
 * graceful shutdown handlers.
 */
async function main(): Promise<void> {
  const env = loadEnv();
  const prisma = createPrismaClient(env.DATABASE_URL);
  const redis = createRedisClient(env.REDIS_URL);

  const app = await buildApp({
    env,
    userRepository: new PrismaUserRepository(prisma),
    passwordHasher: new BcryptPasswordHasher(),
    healthProbes: {
      database: async () => (await prisma.$queryRaw`SELECT 1`) !== undefined,
      cache: async () => (await redis.ping()) === 'PONG',
    },
  });

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'Shutting down');
    await app.close();
    await prisma.$disconnect();
    redis.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
