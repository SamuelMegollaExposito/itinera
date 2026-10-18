import type { PrismaClient } from '@prisma/client';
import type { Cache } from '../../shared/cache/cache';
import { cached } from '../../shared/cache/cache';
import { CacheKeys, CacheTtl, invalidateTrips } from '../../shared/cache/cache-keys';
import { NotFoundError } from '../../shared/errors/app-error';
import type { Page } from '../../shared/http/pagination';
import { cursorWhere, newestFirst, toPage } from '../../shared/http/pagination';
import type { TripAccess } from './trip-access';
import { authorizeTrip } from './trip-access';
import { loadViewerState } from './trip-viewer';
import type { TripDetailDto, TripSummaryDto, ViewerStateDto } from './trip.mapper';
import {
  toTripDetailDto,
  toTripSummaryDto,
  tripDetailInclude,
  tripSummaryInclude,
} from './trip.mapper';
import type { CreateTripInput, UpdateTripInput } from './trip.schemas';

/** Trip detail as seen by a specific user. */
export interface TripView extends TripDetailDto {
  viewer: ViewerStateDto & Omit<TripAccess, 'canView'>;
}

/** Item of "my trips": summary plus my role in it. */
export type MyTripDto = TripSummaryDto & { role: TripAccess['role'] };

/**
 * @description Use cases for the trip aggregate root: create, read, update, delete
 * and list the trips a user belongs to. Day/activity editing lives in
 * {@link ItineraryService}.
 */
export class TripService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cache: Cache,
  ) {}

  /**
   * @description Creates a trip owned by `userId` with `dayCount` empty days.
   * The owner is also stored as an `OWNER` collaborator so membership queries are uniform.
   * @param userId - Authenticated user.
   * @param input - Validated trip data.
   * @returns The new trip as seen by its owner.
   */
  async create(userId: string, input: CreateTripInput): Promise<TripView> {
    const { dayCount, startDate, ...fields } = input;
    const trip = await this.prisma.trip.create({
      data: {
        ...fields,
        startDate: startDate ? new Date(startDate) : null,
        ownerId: userId,
        durationDays: dayCount,
        collaborators: { create: { userId, role: 'OWNER' } },
        days: {
          create: Array.from({ length: dayCount }, (_, index) => ({
            dayNumber: index + 1,
            title: `Day ${index + 1}`,
          })),
        },
      },
    });
    await invalidateTrips(this.cache, trip.id);
    return this.getView(trip.id, userId);
  }

  /**
   * @description Returns a trip with its days and activities, plus viewer flags.
   * Public trip details are cached in Redis (the viewer flags are added per request,
   * so one cached entry serves every user).
   * @param tripId - Trip id.
   * @param userId - Current user or `null`.
   * @returns The trip view.
   * @throws {NotFoundError} When missing or private and not shared with the user.
   */
  async getView(tripId: string, userId: string | null): Promise<TripView> {
    const { trip, access } = await authorizeTrip(this.prisma, tripId, userId, 'view');

    const load = async (): Promise<TripDetailDto> => {
      const record = await this.prisma.trip.findUnique({
        where: { id: tripId },
        include: tripDetailInclude,
      });
      if (!record) throw new NotFoundError('Trip');
      return toTripDetailDto(record);
    };
    const detail =
      trip.visibility === 'PUBLIC'
        ? await cached(this.cache, CacheKeys.tripDetail(tripId), CacheTtl.tripDetail, load)
        : await load();

    const state = await loadViewerState(this.prisma, userId, [tripId]);
    return {
      ...detail,
      viewer: {
        ...(state.get(tripId) ?? { liked: false, favorited: false }),
        role: access.role,
        canEdit: access.canEdit,
        canManage: access.canManage,
      },
    };
  }

  /**
   * @description Updates trip fields. Editors may change content; only the owner
   * may change visibility.
   * @throws {ForbiddenError} When an editor tries to change visibility, or a viewer edits.
   */
  async update(tripId: string, userId: string, input: UpdateTripInput): Promise<TripView> {
    await authorizeTrip(
      this.prisma,
      tripId,
      userId,
      input.visibility !== undefined ? 'manage' : 'edit',
    );
    const { startDate, ...fields } = input;
    await this.prisma.trip.update({
      where: { id: tripId },
      data: {
        ...fields,
        ...(startDate !== undefined && { startDate: startDate ? new Date(startDate) : null }),
      },
    });
    await invalidateTrips(this.cache, tripId);
    return this.getView(tripId, userId);
  }

  /**
   * @description Deletes a trip and, through `ON DELETE CASCADE`, its days,
   * activities, likes, comments and memberships. Forks of it survive
   * (`forked_from_id` becomes NULL).
   * @throws {ForbiddenError} Unless the user is the owner.
   */
  async remove(tripId: string, userId: string): Promise<void> {
    await authorizeTrip(this.prisma, tripId, userId, 'manage');
    await this.prisma.trip.delete({ where: { id: tripId } });
    await invalidateTrips(this.cache, tripId);
  }

  /**
   * @description Trips the user owns or collaborates on, newest first.
   * @param userId - Authenticated user.
   * @param page - Cursor pagination parameters.
   * @returns A page of trips with the user's role in each.
   */
  async listMine(
    userId: string,
    page: { cursor?: string; limit: number },
  ): Promise<Page<MyTripDto>> {
    const rows = await this.prisma.trip.findMany({
      where: { collaborators: { some: { userId } }, ...cursorWhere(page.cursor) },
      include: {
        ...tripSummaryInclude,
        collaborators: { where: { userId }, select: { role: true } },
      },
      orderBy: newestFirst,
      take: page.limit + 1,
    });
    return toPage(rows, page.limit, (row) => ({
      ...toTripSummaryDto(row),
      role: row.ownerId === userId ? 'OWNER' : (row.collaborators[0]?.role ?? null),
    }));
  }
}
