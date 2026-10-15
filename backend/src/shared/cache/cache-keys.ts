import type { Cache } from './cache';

/**
 * @description Centralised cache key builders and TTLs.
 *
 * Feeds use *versioned keys*: every key embeds the current value of
 * `feed:version`. Invalidating every cached feed page is then a single
 * `INCR feed:version` - old pages are simply never read again and expire by TTL.
 */
export const CacheKeys = {
  feedVersion: 'feed:version',
  explore: (version: number, query: object): string =>
    `feed:explore:v${version}:${stableStringify(query)}`,
  popular: (version: number, limit: number): string => `feed:popular:v${version}:${limit}`,
  tripDetail: (tripId: string): string => `trip:detail:${tripId}`,
} as const;

export const CacheTtl = {
  explore: 60,
  popular: 300,
  tripDetail: 120,
} as const;

/** @returns The current feed version (0 when unset). */
export async function getFeedVersion(cache: Cache): Promise<number> {
  return (await cache.get<number>(CacheKeys.feedVersion)) ?? 0;
}

/**
 * @description Invalidates everything that may contain stale data about a trip:
 * its cached detail and every cached feed page.
 * @param cache - Cache implementation.
 * @param tripIds - Trips whose data changed.
 */
export async function invalidateTrips(cache: Cache, ...tripIds: string[]): Promise<void> {
  await cache.del(...tripIds.map(CacheKeys.tripDetail));
  await cache.incr(CacheKeys.feedVersion);
}

/** JSON.stringify with sorted keys and without undefined values, so equal queries share a key. */
export function stableStringify(value: object): string {
  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(Object.fromEntries(entries));
}
