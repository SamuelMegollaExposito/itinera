import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import type { Cache } from '../../shared/cache/cache';
import { invalidateTrips } from '../../shared/cache/cache-keys';
import { ForbiddenError, NotFoundError } from '../../shared/errors/app-error';
import type { Page } from '../../shared/http/pagination';
import { cursorWhere, newestFirst, toPage } from '../../shared/http/pagination';
import { authorizeTrip } from '../trips/trip-access';
import type { TripSummaryDto, UserSummaryDto, ViewerStateDto } from '../trips/trip.mapper';
import { toTripSummaryDto, tripSummaryInclude, userSummarySelect } from '../trips/trip.mapper';
import { withViewerState } from '../trips/trip-viewer';

export const commentSchema = z.object({ body: z.string().trim().min(1).max(1000) });

export interface CommentDto {
  id: string;
  body: string;
  createdAt: string;
  author: UserSummaryDto;
  canDelete: boolean;
}

/**
 * @description Social interactions on trips: likes, favourites (saved trips) and comments.
 *
 * Like/unlike and favourite/unfavourite are **idempotent**: liking twice is not an
 * error and never double counts. The denormalised `likesCount` / `commentsCount`
 * are updated in the same transaction as the row they count.
 */
export class SocialService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cache: Cache,
  ) {}

  /**
   * @description Likes (`liked = true`) or unlikes a trip.
   * @returns The new state and the up-to-date counter.
   * @throws {NotFoundError} When the trip is not visible to the user.
   */
  async setLike(
    tripId: string,
    userId: string,
    liked: boolean,
  ): Promise<{ liked: boolean; likesCount: number }> {
    await authorizeTrip(this.prisma, tripId, userId, 'view');
    const likesCount = await this.prisma.$transaction(async (tx) => {
      // createMany + skipDuplicates → INSERT ... ON CONFLICT DO NOTHING; `count` tells us
      // whether a row was really inserted, so the counter only moves when state changes.
      const { count } = liked
        ? await tx.like.createMany({ data: [{ tripId, userId }], skipDuplicates: true })
        : await tx.like.deleteMany({ where: { tripId, userId } });
      const trip =
        count > 0
          ? await tx.trip.update({
              where: { id: tripId },
              data: { likesCount: { increment: liked ? 1 : -1 } },
              select: { likesCount: true },
            })
          : await tx.trip.findUniqueOrThrow({
              where: { id: tripId },
              select: { likesCount: true },
            });
      return trip.likesCount;
    });
    await invalidateTrips(this.cache, tripId);
    return { liked, likesCount };
  }

  /** @description Saves (`favorited = true`) or un-saves a trip. Idempotent. */
  async setFavorite(
    tripId: string,
    userId: string,
    favorited: boolean,
  ): Promise<{ favorited: boolean }> {
    await authorizeTrip(this.prisma, tripId, userId, 'view');
    if (favorited) {
      await this.prisma.favorite.createMany({ data: [{ tripId, userId }], skipDuplicates: true });
    } else {
      await this.prisma.favorite.deleteMany({ where: { tripId, userId } });
    }
    return { favorited };
  }

  /**
   * @description The user's saved trips that are still visible to them, most recently saved first.
   * Paginated by the favourite's own `(createdAt, tripId)`.
   */
  async listFavorites(
    userId: string,
    page: { cursor?: string; limit: number },
  ): Promise<Page<TripSummaryDto & { viewer: ViewerStateDto }>> {
    const rows = await this.prisma.favorite.findMany({
      where: {
        userId,
        trip: { OR: [{ visibility: 'PUBLIC' }, { collaborators: { some: { userId } } }] },
        ...(page.cursor ? favoriteCursor(page.cursor) : {}),
      },
      include: { trip: { include: tripSummaryInclude } },
      orderBy: [{ createdAt: 'desc' }, { tripId: 'desc' }],
      take: page.limit + 1,
    });
    const result = toPage(
      rows.map((row) => ({ ...row, id: row.tripId })),
      page.limit,
      (row) => toTripSummaryDto(row.trip),
    );
    return { ...result, items: await withViewerState(this.prisma, userId, result.items) };
  }

  /** @returns A page of comments, newest first. Requires `view` on the trip. */
  async listComments(
    tripId: string,
    userId: string | null,
    page: { cursor?: string; limit: number },
  ): Promise<Page<CommentDto>> {
    const { access } = await authorizeTrip(this.prisma, tripId, userId, 'view');
    const rows = await this.prisma.comment.findMany({
      where: { tripId, ...cursorWhere(page.cursor) },
      include: { author: { select: userSummarySelect } },
      orderBy: newestFirst,
      take: page.limit + 1,
    });
    return toPage(rows, page.limit, (row) => ({
      id: row.id,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
      author: row.author,
      canDelete: row.authorId === userId || access.canManage,
    }));
  }

  /** @description Adds a comment and bumps `commentsCount` atomically. */
  async addComment(tripId: string, userId: string, body: string): Promise<CommentDto> {
    await authorizeTrip(this.prisma, tripId, userId, 'view');
    const comment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: { tripId, authorId: userId, body },
        include: { author: { select: userSummarySelect } },
      });
      await tx.trip.update({ where: { id: tripId }, data: { commentsCount: { increment: 1 } } });
      return created;
    });
    await invalidateTrips(this.cache, tripId);
    return {
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
      author: comment.author,
      canDelete: true,
    };
  }

  /**
   * @description Deletes a comment. Allowed for its author and for the trip owner (moderation).
   * @throws {ForbiddenError} For anyone else.
   */
  async deleteComment(tripId: string, commentId: string, userId: string): Promise<void> {
    const { access } = await authorizeTrip(this.prisma, tripId, userId, 'view');
    const comment = await this.prisma.comment.findFirst({ where: { id: commentId, tripId } });
    if (!comment) throw new NotFoundError('Comment');
    if (comment.authorId !== userId && !access.canManage) throw new ForbiddenError();

    await this.prisma.$transaction([
      this.prisma.comment.delete({ where: { id: commentId } }),
      this.prisma.trip.update({ where: { id: tripId }, data: { commentsCount: { decrement: 1 } } }),
    ]);
    await invalidateTrips(this.cache, tripId);
  }
}

/** Keyset condition on (createdAt, tripId) for favourites. */
function favoriteCursor(cursor: string) {
  const { OR } = cursorWhere(cursor);
  return {
    OR: (OR ?? []).map((condition) =>
      'id' in condition
        ? { createdAt: condition.createdAt, tripId: condition.id }
        : { createdAt: condition.createdAt },
    ),
  };
}
