import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { BadRequestError, NotFoundError } from '../../shared/errors/app-error';
import type { Page } from '../../shared/http/pagination';
import { cursorWhere, newestFirst, toPage } from '../../shared/http/pagination';
import type { TripSummaryDto, UserSummaryDto, ViewerStateDto } from '../trips/trip.mapper';
import { toTripSummaryDto, tripSummaryInclude, userSummarySelect } from '../trips/trip.mapper';
import { withViewerState } from '../trips/trip-viewer';
import type { AccountDto } from './user.entity';
import { toAccountDto } from './user.entity';

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60),
    bio: z.string().trim().max(280).nullable(),
    avatarUrl: z.string().url().nullable(),
    homeCity: z.string().trim().max(80).nullable(),
  })
  .partial();

export interface ProfileDto extends UserSummaryDto {
  bio: string | null;
  homeCity: string | null;
  joinedAt: string;
  stats: { followers: number; following: number; publishedTrips: number; likesReceived: number };
  viewer: { isSelf: boolean; isFollowing: boolean };
}

/**
 * @description Public profiles and the follow graph.
 */
export class ProfileService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * @description Public profile with social counters.
   * @param username - Handle from the URL.
   * @param viewerId - Current user or `null`.
   * @throws {NotFoundError} When the user does not exist.
   */
  async getProfile(username: string, viewerId: string | null): Promise<ProfileDto> {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      include: { _count: { select: { followers: true, following: true } } },
    });
    if (!user) throw new NotFoundError('User');

    const [published, likes, follow] = await Promise.all([
      this.prisma.trip.count({ where: { ownerId: user.id, visibility: 'PUBLIC' } }),
      this.prisma.trip.aggregate({
        where: { ownerId: user.id, visibility: 'PUBLIC' },
        _sum: { likesCount: true },
      }),
      viewerId
        ? this.prisma.follow.findUnique({
            where: { followerId_followingId: { followerId: viewerId, followingId: user.id } },
          })
        : null,
    ]);

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      homeCity: user.homeCity,
      joinedAt: user.createdAt.toISOString(),
      stats: {
        followers: user._count.followers,
        following: user._count.following,
        publishedTrips: published,
        likesReceived: likes._sum.likesCount ?? 0,
      },
      viewer: { isSelf: viewerId === user.id, isFollowing: follow !== null },
    };
  }

  /** @description Updates the authenticated user's own profile. */
  async updateProfile(
    userId: string,
    input: z.infer<typeof updateProfileSchema>,
  ): Promise<AccountDto> {
    const user = await this.prisma.user.update({ where: { id: userId }, data: input });
    return toAccountDto(user);
  }

  /**
   * @description Trips listed on a profile: public ones, or all owned ones when
   * the viewer is looking at their own profile.
   */
  async listUserTrips(
    username: string,
    viewerId: string | null,
    page: { cursor?: string; limit: number },
  ): Promise<Page<TripSummaryDto & { viewer: ViewerStateDto }>> {
    const user = await this.findUserOrThrow(username);
    const rows = await this.prisma.trip.findMany({
      where: {
        ownerId: user.id,
        ...(viewerId === user.id ? {} : { visibility: 'PUBLIC' as const }),
        ...cursorWhere(page.cursor),
      },
      include: tripSummaryInclude,
      orderBy: newestFirst,
      take: page.limit + 1,
    });
    const result = toPage(rows, page.limit, toTripSummaryDto);
    return { ...result, items: await withViewerState(this.prisma, viewerId, result.items) };
  }

  /**
   * @description Follows or unfollows a user. Idempotent.
   * @throws {BadRequestError} When trying to follow yourself.
   * @returns The new state and the target's follower count.
   */
  async setFollow(
    followerId: string,
    username: string,
    follow: boolean,
  ): Promise<{ following: boolean; followersCount: number }> {
    const target = await this.findUserOrThrow(username);
    if (target.id === followerId) throw new BadRequestError('You cannot follow yourself');

    if (follow) {
      await this.prisma.follow.createMany({
        data: [{ followerId, followingId: target.id }],
        skipDuplicates: true,
      });
    } else {
      await this.prisma.follow.deleteMany({ where: { followerId, followingId: target.id } });
    }
    const followersCount = await this.prisma.follow.count({ where: { followingId: target.id } });
    return { following: follow, followersCount };
  }

  /** @returns Up to 100 followers of a user, most recent first. */
  async listFollowers(username: string): Promise<UserSummaryDto[]> {
    const user = await this.findUserOrThrow(username);
    const rows = await this.prisma.follow.findMany({
      where: { followingId: user.id },
      include: { follower: { select: userSummarySelect } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((row) => row.follower);
  }

  /** @returns Up to 100 users followed by a user, most recent first. */
  async listFollowing(username: string): Promise<UserSummaryDto[]> {
    const user = await this.findUserOrThrow(username);
    const rows = await this.prisma.follow.findMany({
      where: { followerId: user.id },
      include: { following: { select: userSummarySelect } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((row) => row.following);
  }

  private async findUserOrThrow(username: string): Promise<{ id: string }> {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: { id: true },
    });
    if (!user) throw new NotFoundError('User');
    return user;
  }
}
