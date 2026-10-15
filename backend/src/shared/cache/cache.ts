import type Redis from 'ioredis';

/**
 * @description Minimal key/value cache port. Values are JSON-serialisable.
 * Implementations must be *fail-open*: if the cache is down, reads behave as
 * misses and writes are ignored, so the API keeps working straight from PostgreSQL.
 */
export interface Cache {
  /** @returns The cached value or `null` on miss/error. */
  get<T>(key: string): Promise<T | null>;
  /** Stores `value` under `key` for `ttlSeconds`. */
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  /** Removes the given keys (missing keys are ignored). */
  del(...keys: string[]): Promise<void>;
  /** Atomically increments an integer counter and returns the new value. */
  incr(key: string): Promise<number>;
}

/** @description Redis implementation of {@link Cache}. */
export class RedisCache implements Cache {
  /**
   * @param redis - ioredis client.
   * @param onError - Called with any Redis failure (typically the request logger).
   */
  constructor(
    private readonly redis: Redis,
    private readonly onError: (error: unknown) => void = () => undefined,
  ) {}

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.redis.get(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch (error) {
      this.onError(error);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    try {
      // EX = expiry in seconds; Redis deletes the key automatically afterwards.
      await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error) {
      this.onError(error);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    try {
      await this.redis.del(...keys);
    } catch (error) {
      this.onError(error);
    }
  }

  async incr(key: string): Promise<number> {
    try {
      return await this.redis.incr(key);
    } catch (error) {
      this.onError(error);
      return Date.now(); // still produces a "new" version so stale entries are bypassed
    }
  }
}

/** @description Process-local cache used by tests (and handy for debugging). */
export class InMemoryCache implements Cache {
  private readonly store = new Map<string, { value: string; expiresAt: number }>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry || entry.expiresAt < Date.now()) return null;
    return JSON.parse(entry.value) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    this.store.set(key, {
      value: JSON.stringify(value),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async del(...keys: string[]): Promise<void> {
    keys.forEach((key) => this.store.delete(key));
  }

  async incr(key: string): Promise<number> {
    const next = ((await this.get<number>(key)) ?? 0) + 1;
    await this.set(key, next, 60 * 60 * 24 * 365);
    return next;
  }

  /** Number of live keys (test helper). */
  get size(): number {
    return this.store.size;
  }
}

/**
 * @description Cache-aside helper: returns the cached value or computes, stores and returns it.
 * @param cache - Cache implementation.
 * @param key - Cache key.
 * @param ttlSeconds - Time to live of a freshly computed value.
 * @param loader - Function that produces the value on a miss.
 * @returns The cached or freshly loaded value.
 */
export async function cached<T>(
  cache: Cache,
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const hit = await cache.get<T>(key);
  if (hit !== null) return hit;
  const value = await loader();
  await cache.set(key, value, ttlSeconds);
  return value;
}
