import type { Prisma, PrismaClient } from '@prisma/client';
import type { Cache } from '../../shared/cache/cache';
import { invalidateTrips } from '../../shared/cache/cache-keys';
import { BadRequestError, NotFoundError } from '../../shared/errors/app-error';
import { authorizeTrip } from './trip-access';
import { refreshTripAggregates } from './trip-aggregates';
import type { ActivityDto, TripDayDto } from './trip.mapper';
import { toActivityDto, toTripDayDto } from './trip.mapper';
import type {
  CreateActivityInput,
  DayInput,
  UpdateActivityInput,
  UpdateDayInput,
} from './trip.schemas';

type Tx = Prisma.TransactionClient;

/**
 * @description Use cases that edit the itinerary of a trip: days, activities,
 * drag & drop reordering and moving activities between days.
 *
 * Every write runs in a transaction that also refreshes the trip aggregates,
 * and requires `edit` permission (OWNER or EDITOR).
 */
export class ItineraryService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cache: Cache,
  ) {}

  // ---------------------------------------------------------------- days

  /**
   * @description Appends a new day at the end of the trip.
   * @returns The created day (without activities).
   */
  async addDay(tripId: string, userId: string, input: DayInput): Promise<TripDayDto> {
    await authorizeTrip(this.prisma, tripId, userId, 'edit');
    const day = await this.write(tripId, async (tx) => {
      const last = await tx.tripDay.findFirst({
        where: { tripId },
        orderBy: { dayNumber: 'desc' },
        select: { dayNumber: true },
      });
      return tx.tripDay.create({
        data: {
          tripId,
          dayNumber: (last?.dayNumber ?? 0) + 1,
          title: input.title,
          notes: input.notes,
        },
        include: { activities: true },
      });
    });
    return toTripDayDto(day);
  }

  /** @description Renames a day or edits its notes. */
  async updateDay(
    tripId: string,
    dayId: string,
    userId: string,
    input: UpdateDayInput,
  ): Promise<TripDayDto> {
    await authorizeTrip(this.prisma, tripId, userId, 'edit');
    const day = await this.write(tripId, async (tx) => {
      await this.findDayOrThrow(tx, tripId, dayId);
      return tx.tripDay.update({
        where: { id: dayId },
        data: input,
        include: { activities: { orderBy: { position: 'asc' } } },
      });
    });
    return toTripDayDto(day);
  }

  /**
   * @description Deletes a day (and its activities) and renumbers the following days
   * so `dayNumber` stays a gap-free 1..N sequence.
   */
  async deleteDay(tripId: string, dayId: string, userId: string): Promise<void> {
    await authorizeTrip(this.prisma, tripId, userId, 'edit');
    await this.write(tripId, async (tx) => {
      const day = await this.findDayOrThrow(tx, tripId, dayId);
      await tx.tripDay.delete({ where: { id: dayId } });
      const following = await tx.tripDay.findMany({
        where: { tripId, dayNumber: { gt: day.dayNumber } },
        orderBy: { dayNumber: 'asc' },
        select: { id: true, dayNumber: true },
      });
      // Ascending one-by-one updates never collide with the UNIQUE (trip_id, day_number):
      // each target number has just been freed by the previous step.
      for (const next of following) {
        await tx.tripDay.update({
          where: { id: next.id },
          data: { dayNumber: next.dayNumber - 1 },
        });
      }
    });
  }

  // ---------------------------------------------------------- activities

  /** @description Adds an activity at the end of a day. */
  async addActivity(
    tripId: string,
    dayId: string,
    userId: string,
    input: CreateActivityInput,
  ): Promise<ActivityDto> {
    await authorizeTrip(this.prisma, tripId, userId, 'edit');
    const activity = await this.write(tripId, async (tx) => {
      await this.findDayOrThrow(tx, tripId, dayId);
      const position = await tx.activity.count({ where: { dayId } });
      return tx.activity.create({ data: { ...input, dayId, position } });
    });
    return toActivityDto(activity);
  }

  /** @description Partially updates an activity (title, time, costs, coordinates...). */
  async updateActivity(
    tripId: string,
    activityId: string,
    userId: string,
    input: UpdateActivityInput,
  ): Promise<ActivityDto> {
    await authorizeTrip(this.prisma, tripId, userId, 'edit');
    const activity = await this.write(tripId, async (tx) => {
      const current = await this.findActivityOrThrow(tx, tripId, activityId);
      const startTime = input.startTime !== undefined ? input.startTime : current.startTime;
      const endTime = input.endTime !== undefined ? input.endTime : current.endTime;
      if (startTime && endTime && endTime < startTime) {
        throw new BadRequestError('endTime must be after startTime');
      }
      return tx.activity.update({ where: { id: activityId }, data: input });
    });
    return toActivityDto(activity);
  }

  /** @description Deletes an activity and compacts the positions of its day. */
  async deleteActivity(tripId: string, activityId: string, userId: string): Promise<void> {
    await authorizeTrip(this.prisma, tripId, userId, 'edit');
    await this.write(tripId, async (tx) => {
      const activity = await this.findActivityOrThrow(tx, tripId, activityId);
      await tx.activity.delete({ where: { id: activityId } });
      const remaining = await tx.activity.findMany({
        where: { dayId: activity.dayId },
        orderBy: { position: 'asc' },
        select: { id: true },
      });
      await this.persistOrder(
        tx,
        remaining.map((a) => a.id),
      );
    });
  }

  /**
   * @description Persists a drag & drop reordering inside one day.
   * The client sends the complete new order; it must contain exactly the
   * day's activity ids (no more, no less), which protects against stale clients.
   * @param activityIds - All activity ids of the day in their new order.
   * @returns The day's activities in the new order.
   * @throws {BadRequestError} When the list does not match the day's activities.
   */
  async reorderActivities(
    tripId: string,
    dayId: string,
    userId: string,
    activityIds: string[],
  ): Promise<ActivityDto[]> {
    await authorizeTrip(this.prisma, tripId, userId, 'edit');
    const activities = await this.write(tripId, async (tx) => {
      await this.findDayOrThrow(tx, tripId, dayId);
      const current = await tx.activity.findMany({ where: { dayId }, select: { id: true } });
      const expected = new Set(current.map((a) => a.id));
      const sameSet =
        activityIds.length === expected.size &&
        new Set(activityIds).size === activityIds.length &&
        activityIds.every((id) => expected.has(id));
      if (!sameSet) {
        throw new BadRequestError('activityIds must list every activity of the day exactly once');
      }
      await this.persistOrder(tx, activityIds);
      return tx.activity.findMany({ where: { dayId }, orderBy: { position: 'asc' } });
    });
    return activities.map(toActivityDto);
  }

  /**
   * @description Moves an activity to another day (or another slot of the same day)
   * and renumbers both affected days. Used when dropping a card on a different day column.
   * @param targetDayId - Destination day (must belong to the same trip).
   * @param position - Zero-based target index (clamped to the end of the list).
   * @returns The moved activity.
   */
  async moveActivity(
    tripId: string,
    activityId: string,
    userId: string,
    target: { targetDayId: string; position: number },
  ): Promise<ActivityDto> {
    await authorizeTrip(this.prisma, tripId, userId, 'edit');
    const moved = await this.write(tripId, async (tx) => {
      const activity = await this.findActivityOrThrow(tx, tripId, activityId);
      await this.findDayOrThrow(tx, tripId, target.targetDayId);

      const idsOf = async (dayId: string): Promise<string[]> =>
        (
          await tx.activity.findMany({
            where: { dayId, id: { not: activityId } },
            orderBy: { position: 'asc' },
            select: { id: true },
          })
        ).map((a) => a.id);

      const targetIds = await idsOf(target.targetDayId);
      const index = Math.min(target.position, targetIds.length);
      targetIds.splice(index, 0, activityId);

      await tx.activity.update({ where: { id: activityId }, data: { dayId: target.targetDayId } });
      await this.persistOrder(tx, targetIds);
      if (activity.dayId !== target.targetDayId) {
        await this.persistOrder(tx, await idsOf(activity.dayId));
      }
      return tx.activity.findUniqueOrThrow({ where: { id: activityId } });
    });
    return toActivityDto(moved);
  }

  // ------------------------------------------------------------- helpers

  /**
   * Runs `work` in a transaction, refreshes the trip aggregates in the same
   * transaction and invalidates caches after commit.
   */
  private async write<T>(tripId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
    const result = await this.prisma.$transaction(async (tx) => {
      const value = await work(tx);
      await refreshTripAggregates(tx, tripId);
      return value;
    });
    await invalidateTrips(this.cache, tripId);
    return result;
  }

  /** Writes `position = index` for each id, producing a gap-free 0..N-1 order. */
  private async persistOrder(tx: Tx, orderedIds: string[]): Promise<void> {
    await Promise.all(
      orderedIds.map((id, position) => tx.activity.update({ where: { id }, data: { position } })),
    );
  }

  private async findDayOrThrow(tx: Tx, tripId: string, dayId: string) {
    const day = await tx.tripDay.findFirst({ where: { id: dayId, tripId } });
    if (!day) throw new NotFoundError('Day');
    return day;
  }

  /** The `day: { tripId }` filter prevents editing an activity through another trip's URL. */
  private async findActivityOrThrow(tx: Tx, tripId: string, activityId: string) {
    const activity = await tx.activity.findFirst({ where: { id: activityId, day: { tripId } } });
    if (!activity) throw new NotFoundError('Activity');
    return activity;
  }
}
