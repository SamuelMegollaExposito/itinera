import { describe, expect, it, vi } from 'vitest';
import { cached, InMemoryCache } from '../../src/shared/cache/cache';
import {
  CacheKeys,
  getFeedVersion,
  invalidateTrips,
  stableStringify,
} from '../../src/shared/cache/cache-keys';

describe('cache helpers', () => {
  it('cache-aside: loads once, then serves from cache', async () => {
    const cache = new InMemoryCache();
    const loader = vi.fn(async () => ({ value: 42 }));

    expect(await cached(cache, 'k', 60, loader)).toEqual({ value: 42 });
    expect(await cached(cache, 'k', 60, loader)).toEqual({ value: 42 });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('builds the same key for equivalent queries', () => {
    expect(stableStringify({ b: 2, a: 1, c: undefined })).toBe(stableStringify({ a: 1, b: 2 }));
  });

  it('invalidation bumps the feed version and drops trip details', async () => {
    const cache = new InMemoryCache();
    await cache.set(CacheKeys.tripDetail('t1'), { title: 'old' }, 60);
    const before = await getFeedVersion(cache);

    await invalidateTrips(cache, 't1');

    expect(await getFeedVersion(cache)).toBe(before + 1);
    expect(await cache.get(CacheKeys.tripDetail('t1'))).toBeNull();
    expect(CacheKeys.explore(1, { limit: 12 })).not.toBe(CacheKeys.explore(2, { limit: 12 }));
  });
});
