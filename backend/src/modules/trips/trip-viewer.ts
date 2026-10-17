import type { PrismaClient } from '@prisma/client';
import type { ViewerStateDto } from './trip.mapper';

/**
 * @description Loads "liked/favorited by me" flags for many trips with two queries
 * (instead of two per trip, which would be the classic N+1 problem).
 * @param prisma - Prisma client.
 * @param userId - Current user, or `null` for anonymous visitors.
 * @param tripIds - Trips shown on the page.
 * @returns Map tripId → flags (all `false` for anonymous visitors).
 */
export async function loadViewerState(
  prisma: Pick<PrismaClient, 'like' | 'favorite'>,
  userId: string | null,
  tripIds: string[],
): Promise<Map<string, ViewerStateDto>> {
  const state = new Map<string, ViewerStateDto>(
    tripIds.map((id) => [id, { liked: false, favorited: false }]),
  );
  if (!userId || tripIds.length === 0) return state;

  const where = { userId, tripId: { in: tripIds } };
  const [likes, favorites] = await Promise.all([
    prisma.like.findMany({ where, select: { tripId: true } }),
    prisma.favorite.findMany({ where, select: { tripId: true } }),
  ]);
  for (const { tripId } of likes) {
    const entry = state.get(tripId);
    if (entry) entry.liked = true;
  }
  for (const { tripId } of favorites) {
    const entry = state.get(tripId);
    if (entry) entry.favorited = true;
  }
  return state;
}

/** @description Adds a `viewer` property to each item using {@link loadViewerState}. */
export async function withViewerState<T extends { id: string }>(
  prisma: Pick<PrismaClient, 'like' | 'favorite'>,
  userId: string | null,
  items: T[],
): Promise<(T & { viewer: ViewerStateDto })[]> {
  const state = await loadViewerState(
    prisma,
    userId,
    items.map((item) => item.id),
  );
  return items.map((item) => ({
    ...item,
    viewer: state.get(item.id) ?? { liked: false, favorited: false },
  }));
}
