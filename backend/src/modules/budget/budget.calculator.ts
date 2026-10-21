import type { ActivityCategory } from '@prisma/client';

export const BUDGET_CATEGORIES: readonly ActivityCategory[] = [
  'FLIGHTS',
  'ACCOMMODATION',
  'FOOD',
  'ACTIVITIES',
  'TRANSPORT',
];

/** Share of the target budget above which the status becomes `NEAR_LIMIT`. */
export const NEAR_LIMIT_RATIO = 0.9;
/** Relative overspend on a category (actual vs estimate) that triggers a warning. */
export const CATEGORY_OVERRUN_RATIO = 0.1;

/** Minimal input: the calculator does not care where the data came from. */
export interface BudgetInput {
  targetBudget: number;
  currency: string;
  days: {
    id: string;
    dayNumber: number;
    title: string;
    activities: { category: ActivityCategory; estimatedCost: number; actualCost: number | null }[];
  }[];
}

export interface BudgetLine {
  estimated: number;
  actual: number;
  /** What the trip will cost: actual when known, otherwise the estimate. */
  projected: number;
}

export type BudgetStatus = 'UNDER_BUDGET' | 'NEAR_LIMIT' | 'OVER_BUDGET';

export interface BudgetAlert {
  level: 'warning' | 'danger';
  code: 'OVER_BUDGET' | 'NEAR_LIMIT' | 'CATEGORY_OVERRUN';
  message: string;
  category?: ActivityCategory;
}

export interface BudgetSummary {
  currency: string;
  targetBudget: number;
  totals: BudgetLine & { remaining: number; usedRatio: number };
  status: BudgetStatus;
  byCategory: (BudgetLine & { category: ActivityCategory; share: number })[];
  byDay: (BudgetLine & { dayId: string; dayNumber: number; title: string })[];
  alerts: BudgetAlert[];
}

/** Money is summed in integer cents: 0.1 + 0.2 must be exactly 0.3. */
const toCents = (value: number): number => Math.round(value * 100);
const fromCents = (cents: number): number => cents / 100;

interface CentsLine {
  estimated: number;
  actual: number;
  projected: number;
}
const emptyLine = (): CentsLine => ({ estimated: 0, actual: 0, projected: 0 });
const toLine = (line: CentsLine): BudgetLine => ({
  estimated: fromCents(line.estimated),
  actual: fromCents(line.actual),
  projected: fromCents(line.projected),
});

/**
 * @description Computes the budget dashboard of a trip: totals, breakdown by
 * category and by day, status against `targetBudget` and alerts.
 *
 * Definitions:
 * - **estimated**: sum of `estimatedCost`.
 * - **actual**: sum of `actualCost` of the activities that have one.
 * - **projected**: per activity `actualCost ?? estimatedCost`, summed - the best
 *   current prediction of the final cost.
 * - **status**: compares *projected* with the target (`NEAR_LIMIT` from 90 %).
 *
 * Pure function: no I/O, deterministic, fully unit-tested.
 * @param input - Trip budget data.
 * @returns The budget summary.
 */
export function computeBudgetSummary(input: BudgetInput): BudgetSummary {
  const totals = emptyLine();
  const categories = new Map<ActivityCategory, CentsLine>(
    BUDGET_CATEGORIES.map((category) => [category, emptyLine()]),
  );

  const byDay = input.days
    .slice()
    .sort((a, b) => a.dayNumber - b.dayNumber)
    .map((day) => {
      const line = emptyLine();
      for (const activity of day.activities) {
        const estimated = toCents(activity.estimatedCost);
        const actual = activity.actualCost === null ? 0 : toCents(activity.actualCost);
        const projected = activity.actualCost === null ? estimated : actual;
        for (const target of [line, totals, categories.get(activity.category) ?? emptyLine()]) {
          target.estimated += estimated;
          target.actual += actual;
          target.projected += projected;
        }
      }
      return { dayId: day.id, dayNumber: day.dayNumber, title: day.title, ...toLine(line) };
    });

  const targetCents = toCents(input.targetBudget);
  const usedRatio =
    targetCents === 0 ? (totals.projected > 0 ? 1 : 0) : totals.projected / targetCents;
  const status: BudgetStatus =
    totals.projected > targetCents
      ? 'OVER_BUDGET'
      : usedRatio >= NEAR_LIMIT_RATIO
        ? 'NEAR_LIMIT'
        : 'UNDER_BUDGET';

  const byCategory = BUDGET_CATEGORIES.map((category) => {
    const line = categories.get(category) ?? emptyLine();
    return {
      category,
      ...toLine(line),
      share: totals.projected === 0 ? 0 : round4(line.projected / totals.projected),
    };
  });

  const alerts: BudgetAlert[] = [];
  if (status === 'OVER_BUDGET') {
    alerts.push({
      level: 'danger',
      code: 'OVER_BUDGET',
      message: `Projected spending exceeds the target by ${fromCents(totals.projected - targetCents).toFixed(2)} ${input.currency}`,
    });
  } else if (status === 'NEAR_LIMIT') {
    alerts.push({
      level: 'warning',
      code: 'NEAR_LIMIT',
      message: `Projected spending is at ${Math.round(usedRatio * 100)}% of the target budget`,
    });
  }
  for (const line of byCategory) {
    if (line.estimated > 0 && line.actual > line.estimated * (1 + CATEGORY_OVERRUN_RATIO)) {
      alerts.push({
        level: 'warning',
        code: 'CATEGORY_OVERRUN',
        category: line.category,
        message: `${line.category} actual spending is ${Math.round((line.actual / line.estimated - 1) * 100)}% above its estimate`,
      });
    }
  }

  return {
    currency: input.currency,
    targetBudget: fromCents(targetCents),
    totals: {
      ...toLine(totals),
      remaining: fromCents(targetCents - totals.projected),
      usedRatio: round4(usedRatio),
    },
    status,
    byCategory,
    byDay,
    alerts,
  };
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}
