import type { PrismaClient } from '@prisma/client';
import { NotFoundError } from '../../shared/errors/app-error';
import { authorizeTrip } from '../trips/trip-access';
import { money } from '../trips/trip.mapper';
import type { BudgetSummary } from './budget.calculator';
import { computeBudgetSummary } from './budget.calculator';

/**
 * @description Loads the data needed by the budget dashboard and delegates the
 * maths to the pure {@link computeBudgetSummary}.
 */
export class BudgetService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * @param tripId - Trip id.
   * @param userId - Current user or `null` (public trips are readable by anyone).
   * @returns Budget summary of the trip.
   * @throws {NotFoundError} When the trip is not visible to the user.
   */
  async getSummary(tripId: string, userId: string | null): Promise<BudgetSummary> {
    await authorizeTrip(this.prisma, tripId, userId, 'view');
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      select: {
        targetBudget: true,
        currency: true,
        days: {
          select: {
            id: true,
            dayNumber: true,
            title: true,
            activities: { select: { category: true, estimatedCost: true, actualCost: true } },
          },
        },
      },
    });
    if (!trip) throw new NotFoundError('Trip');

    return computeBudgetSummary({
      targetBudget: money(trip.targetBudget),
      currency: trip.currency,
      days: trip.days.map((day) => ({
        ...day,
        activities: day.activities.map((a) => ({
          category: a.category,
          estimatedCost: money(a.estimatedCost),
          actualCost: money(a.actualCost),
        })),
      })),
    });
  }
}
