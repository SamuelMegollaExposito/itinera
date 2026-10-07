import { PrismaClient } from '@prisma/client';

/**
 * @description Creates the single PrismaClient used by the process.
 * PrismaClient owns a connection pool, so it must be shared, never created per request.
 * @param databaseUrl - PostgreSQL connection string.
 * @returns A configured PrismaClient instance (connects lazily on first query).
 */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: databaseUrl } },
    log: ['warn', 'error'],
  });
}
