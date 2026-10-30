import { describe, expect, it } from 'vitest';
import { computeBudgetSummary } from '../../src/modules/budget/budget.calculator';
import type { BudgetInput } from '../../src/modules/budget/budget.calculator';

const trip = (targetBudget: number, days: BudgetInput['days']): BudgetInput => ({
  targetBudget,
  currency: 'EUR',
  days,
});

describe('computeBudgetSummary', () => {
  it('sums estimated, actual and projected costs per category and per day', () => {
    const summary = computeBudgetSummary(
      trip(1000, [
        {
          id: 'd2',
          dayNumber: 2,
          title: 'Two',
          activities: [{ category: 'FOOD', estimatedCost: 40, actualCost: null }],
        },
        {
          id: 'd1',
          dayNumber: 1,
          title: 'One',
          activities: [
            { category: 'FLIGHTS', estimatedCost: 300, actualCost: 280 },
            { category: 'FOOD', estimatedCost: 25.5, actualCost: 30 },
          ],
        },
      ]),
    );

    expect(summary.totals).toMatchObject({ estimated: 365.5, actual: 310, projected: 350 });
    expect(summary.byDay.map((d) => d.dayNumber)).toEqual([1, 2]);
    expect(summary.byDay[0]).toMatchObject({ estimated: 325.5, actual: 310, projected: 310 });
    const food = summary.byCategory.find((c) => c.category === 'FOOD');
    expect(food).toMatchObject({ estimated: 65.5, actual: 30, projected: 70, share: 0.2 });
    expect(summary.byCategory).toHaveLength(5);
    expect(summary.status).toBe('UNDER_BUDGET');
    expect(summary.totals.remaining).toBe(650);
  });

  it('avoids floating point drift by summing cents', () => {
    const summary = computeBudgetSummary(
      trip(1, [
        {
          id: 'd1',
          dayNumber: 1,
          title: 'One',
          activities: [
            { category: 'FOOD', estimatedCost: 0.1, actualCost: null },
            { category: 'FOOD', estimatedCost: 0.2, actualCost: null },
          ],
        },
      ]),
    );
    expect(summary.totals.estimated).toBe(0.3);
  });

  it('flags NEAR_LIMIT from 90% of the target', () => {
    const summary = computeBudgetSummary(
      trip(100, [
        {
          id: 'd1',
          dayNumber: 1,
          title: 'One',
          activities: [{ category: 'ACTIVITIES', estimatedCost: 95, actualCost: null }],
        },
      ]),
    );
    expect(summary.status).toBe('NEAR_LIMIT');
    expect(summary.alerts[0]).toMatchObject({ level: 'warning', code: 'NEAR_LIMIT' });
  });

  it('raises OVER_BUDGET and CATEGORY_OVERRUN alerts', () => {
    const summary = computeBudgetSummary(
      trip(500, [
        {
          id: 'd1',
          dayNumber: 1,
          title: 'One',
          activities: [
            { category: 'FLIGHTS', estimatedCost: 300, actualCost: 340 },
            { category: 'ACCOMMODATION', estimatedCost: 200, actualCost: null },
          ],
        },
      ]),
    );
    expect(summary.status).toBe('OVER_BUDGET');
    expect(summary.totals.remaining).toBe(-40);
    expect(summary.alerts.map((a) => a.code)).toEqual(['OVER_BUDGET', 'CATEGORY_OVERRUN']);
    expect(summary.alerts[1]?.category).toBe('FLIGHTS');
  });

  it('handles an empty trip', () => {
    const summary = computeBudgetSummary(trip(0, []));
    expect(summary.status).toBe('UNDER_BUDGET');
    expect(summary.totals.usedRatio).toBe(0);
    expect(summary.alerts).toEqual([]);
  });
});
