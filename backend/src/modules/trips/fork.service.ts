import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import type { Cache } from '../../shared/cache/cache';
import { invalidateTrips } from '../../shared/cache/cache-keys';
import { AppError } from '../../shared/errors/app-error';
import { authorizeTrip } from './trip-access';
import type { TripService, TripView } from './trip.service';

/** Options for a deep copy. */
export interface DeepCopyOptions {
  title?: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
}

/**
 * @description Deep-copies a trip (trip → days → activities) for `newOwnerId`
 * using the **given transaction client**, so the caller controls atomicity.
 *
 * Rules of the copy:
 * - New owner, registered as `OWNER` collaborator; other collaborators are not copied.
 * - `forkedFromId` = source trip, `originalAuthorId` = first author of the chain.
 * - `actualCost` is reset to `null` (someone else's spending is not yours).
 * - Social counters (likes, comments, forks) start at 0.
 * - The source's `forksCount` is incremented atomically (`forks_count = forks_count + 1`).
 *
 * @param tx - Interactive transaction client.
 * @param sourceTripId - Trip to copy.
 * @param newOwnerId - Owner of the copy.
 * @param options - Optional title/visibility overrides.
 * @returns The id of the new trip.
 * @throws {Prisma.PrismaClientKnownRequestError} P2025 if the source disappears mid-transaction.
 */
export async function deepCopyTrip(
  tx: Prisma.TransactionClient,
  sourceTripId: string,
  newOwnerId: string,
  options: DeepCopyOptions = {},
): Promise<string> {
  const source = await tx.trip.findUniqueOrThrow({
    where: { id: sourceTripId },
    include: {
      days: {
        orderBy: { dayNumber: 'asc' },
        include: { activities: { orderBy: { position: 'asc' } } },
      },
    },
  });

  const copy = await tx.trip.create({
    data: {
      ownerId: newOwnerId,
      title: options.title ?? source.title,
      summary: source.summary,
      destination: source.destination,
      country: source.country,
      coverImageUrl: source.coverImageUrl,
      startDate: source.startDate,
      targetBudget: source.targetBudget,
      currency: source.currency,
      visibility: options.visibility ?? 'PRIVATE',
      tags: source.tags,
      durationDays: source.durationDays,
      estimatedTotal: source.estimatedTotal,
      forkedFromId: source.id,
      originalAuthorId: source.originalAuthorId ?? source.ownerId,
      collaborators: { create: { userId: newOwnerId, role: 'OWNER' } },
      days: {
        create: source.days.map((day) => ({
          dayNumber: day.dayNumber,
          title: day.title,
          notes: day.notes,
          activities: {
            create: day.activities.map((activity) => ({
              title: activity.title,
              category: activity.category,
              startTime: activity.startTime,
              endTime: activity.endTime,
              locationName: activity.locationName,
              latitude: activity.latitude,
              longitude: activity.longitude,
              notes: activity.notes,
              estimatedCost: activity.estimatedCost,
              actualCost: null,
              position: activity.position,
            })),
          },
        })),
      },
    },
    select: { id: true },
  });

  await tx.trip.update({ where: { id: source.id }, data: { forksCount: { increment: 1 } } });
  return copy.id;
}

/**
 * @description "Fork" use case: clone another user's itinerary into your account.
 */
export class ForkService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cache: Cache,
    private readonly trips: TripService,
  ) {}

  /**
   * @description Forks a trip inside a single **ACID transaction**: either the trip,
   * all its days, all its activities, the membership row and the counter update are
   * committed together, or nothing is. `REPEATABLE READ` isolation gives the copy a
   * consistent snapshot even if the author edits the source at the same moment.
   * @param sourceTripId - Trip to fork (must be visible to the user).
   * @param userId - User receiving the copy.
   * @param title - Optional title for the copy.
   * @returns The new trip as seen by its new owner (private by default).
   * @throws {NotFoundError} When the source is not visible to the user.
   * @throws {AppError} 400 `CANNOT_FORK_OWN_TRIP` when forking your own trip.
   */
  async forkTrip(sourceTripId: string, userId: string, title?: string): Promise<TripView> {
    const { trip } = await authorizeTrip(this.prisma, sourceTripId, userId, 'view');
    if (trip.ownerId === userId) {
      throw new AppError(400, 'CANNOT_FORK_OWN_TRIP', 'You cannot fork your own trip');
    }

    const newTripId = await this.prisma.$transaction(
      (tx) => deepCopyTrip(tx, sourceTripId, userId, { title }),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 15_000 },
    );

    await invalidateTrips(this.cache, sourceTripId, newTripId);
    return this.trips.getView(newTripId, userId);
  }
}
