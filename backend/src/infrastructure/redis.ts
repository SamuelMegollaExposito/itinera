import Redis from 'ioredis';

/**
 * @description Creates the shared Redis client used for caching.
 * `lazyConnect` defers the TCP connection until the first command so that
 * building the app (e.g. in tests) never needs a running Redis server.
 * @param redisUrl - Redis connection string (`redis://host:port`).
 * @returns An ioredis client.
 */
export function createRedisClient(redisUrl: string): Redis {
  return new Redis(redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
  });
}
