import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import type { Cache } from '../../shared/cache/cache';
import { cached } from '../../shared/cache/cache';
import { CacheKeys, CacheTtl, getFeedVersion } from '../../shared/cache/cache-keys';
import type { Page } from '../../shared/http/pagination';
import {
  cursorWhere,
  newestFirst,
  paginationQuerySchema,
  toPage,
} from '../../shared/http/pagination';
import type { TripSummaryDto, ViewerStateDto } from '../trips/trip.mapper';
import { toTripSummaryDto, tripSummaryInclude } from '../trips/trip.mapper';
import { withViewerState } from '../trips/trip-viewer';

/** Filters shared by the Explore and Following feeds. */
export const feedQuerySchema = paginationQuerySchema
  .extend({
    q: z.string().trim().min(1).max(80).optional(),
    tag: z.string().trim().toLowerCase().min(1).max(24).optional(),
    minDays: z.coerce.number().int().min(1).max(60).optional(),
    maxDays: z.coerce.number().int().min(1).max(60).optional(),
    minBudget: z.coerce.number().min(0).optional(),
    maxBudget: z.coerce.number().min(0).optional(),
  })
  .refine((q) => !q.minDays || !q.maxDays || q.minDays <= q.maxDays, {
    message: 'minDays must be <= maxDays',
    path: ['minDays'],
  })
  .refine(
    (q) => q.minBudget === undefined || q.maxBudget === undefined || q.minBudget <= q.maxBudget,
    {
      message: 'minBudget must be <= maxBudget',
      path: ['minBudget'],
    },
  );

export type FeedQuery = z.infer<typeof feedQuerySchema>;
export type FeedItem = TripSummaryDto & { viewer: ViewerStateDto };

/**
 * @description Discovery feeds.
 *
 * Caching strategy (Redis, cache-aside):
 * - **Explore** pages are identical for every visitor, so each (filters + cursor)
 *   combination is cached for 60 s under a *versioned* key. Any write to any trip
 *   bumps `feed:version`, so users never wait 60 s to see their own changes.
 * - **Popular** is cached for 5 minutes with the same versioning.
 * - **Following** is personal and therefore not cached.
 * - The personal `viewer` flags are always computed per request on top of the cached page.
 */
export class FeedService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cache: Cache,
  ) {}

  /** @returns A page of public trips matching the filters, newest first. */
  async explore(query: FeedQuery, userId: string | null): Promise<Page<FeedItem>> {
    const version = await getFeedVersion(this.cache);
    const page = await cached(this.cache, CacheKeys.explore(version, query), CacheTtl.explore, () =>
      this.findPage(this.filters(query), query),
    );
    return { ...page, items: await withViewerState(this.prisma, userId, page.items) };
  }

  /** @returns A page of public trips published by people the user follows. */
  async following(query: FeedQuery, userId: string): Promise<Page<FeedItem>> {
    const where: Prisma.TripWhereInput = {
      ...this.filters(query),
      owner: { followers: { some: { followerId: userId } } },
    };
    const page = await this.findPage(where, query);
    return { ...page, items: await withViewerState(this.prisma, userId, page.items) };
  }

  /** @returns The most liked public trips (cached for 5 minutes). */
  async popular(limit: number, userId: string | null): Promise<FeedItem[]> {
    const version = await getFeedVersion(this.cache);
    const items = await cached(
      this.cache,
      CacheKeys.popular(version, limit),
      CacheTtl.popular,
      async () => {
        const rows = await this.prisma.trip.findMany({
          where: { visibility: 'PUBLIC' },
          include: tripSummaryInclude,
          orderBy: [{ likesCount: 'desc' }, { createdAt: 'desc' }],
          take: limit,
        });
        return rows.map(toTripSummaryDto);
      },
    );
    return withViewerState(this.prisma, userId, items);
  }

  /** Translates the validated query string into a Prisma `where`. */
  private filters(query: FeedQuery): Prisma.TripWhereInput {
    const where: Prisma.TripWhereInput = { visibility: 'PUBLIC' };
    if (query.q) {
      // ILIKE '%q%' on the most useful text columns.
      where.OR = (['destination', 'country', 'title'] as const).map((field) => ({
        [field]: { contains: query.q, mode: 'insensitive' as const },
      }));
    }
    if (query.tag) where.tags = { has: query.tag };
    if (query.minDays || query.maxDays) {
      where.durationDays = { gte: query.minDays, lte: query.maxDays };
    }
    if (query.minBudget !== undefined || query.maxBudget !== undefined) {
      where.estimatedTotal = { gte: query.minBudget, lte: query.maxBudget };
    }
    return where;
  }

  private async findPage(
    where: Prisma.TripWhereInput,
    query: FeedQuery,
  ): Promise<Page<TripSummaryDto>> {
    const rows = await this.prisma.trip.findMany({
      where: { AND: [where, cursorWhere(query.cursor)] },
      include: tripSummaryInclude,
      orderBy: newestFirst,
      take: query.limit + 1,
    });
    return toPage(rows, query.limit, toTripSummaryDto);
  }
}
