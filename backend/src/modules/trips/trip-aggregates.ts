import type { Prisma } from '@prisma/client';

/**
 * @description Recomputes the denormalised `durationDays` and `estimatedTotal`
 * columns of a trip. Must run **inside the same transaction** as the change
 * that affected days or activities, so the counters can never drift.
 * Updating the trip also bumps its `updatedAt` timestamp.
 * @param tx - Transaction client.
 * @param tripId - Trip to refresh.
 */
export async function refreshTripAggregates(
  tx: Prisma.TransactionClient,
  tripId: string,
): Promise<void> {
  const [durationDays, sum] = await Promise.all([
    tx.tripDay.count({ where: { tripId } }),
    tx.activity.aggregate({ where: { day: { tripId } }, _sum: { estimatedCost: true } }),
  ]);
  await tx.trip.update({
    where: { id: tripId },
    data: { durationDays, estimatedTotal: sum._sum.estimatedCost ?? 0 },
  });
}
