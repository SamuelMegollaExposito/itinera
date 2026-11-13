import type { Activity, BudgetSummary, FeedItem } from '@/api/types';

/** Builds an activity with sensible defaults; override only what a test cares about. */
export function activity(id: string, dayId: string, overrides: Partial<Activity> = {}): Activity {
  return {
    id,
    dayId,
    title: `Activity ${id}`,
    category: 'ACTIVITIES',
    startTime: null,
    endTime: null,
    locationName: null,
    latitude: 38.7,
    longitude: -9.1,
    notes: null,
    estimatedCost: 10,
    actualCost: null,
    position: 0,
    ...overrides,
  };
}

const user = { id: 'u1', username: 'maya', displayName: 'Maya Fernandes', avatarUrl: null };

export function feedItem(overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    id: 't1',
    title: 'Three Days in Lisbon',
    summary: null,
    destination: 'Lisbon',
    country: 'Portugal',
    coverImageUrl: 'https://images.unsplash.com/photo-1',
    startDate: null,
    durationDays: 3,
    targetBudget: 900,
    estimatedTotal: 754,
    currency: 'EUR',
    visibility: 'PUBLIC',
    tags: ['city'],
    likesCount: 4,
    forksCount: 1,
    commentsCount: 2,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    owner: user,
    originalAuthor: null,
    forkedFrom: null,
    viewer: { liked: false, favorited: false },
    ...overrides,
  };
}

export function budget(overrides: Partial<BudgetSummary> = {}): BudgetSummary {
  return {
    currency: 'EUR',
    targetBudget: 1000,
    totals: { estimated: 950, actual: 400, projected: 960, remaining: 40, usedRatio: 0.96 },
    status: 'NEAR_LIMIT',
    byCategory: (['FLIGHTS', 'ACCOMMODATION', 'FOOD', 'ACTIVITIES', 'TRANSPORT'] as const).map(
      (category) => ({
        category,
        estimated: 190,
        actual: 80,
        projected: 192,
        share: 0.2,
      }),
    ),
    byDay: [
      { dayId: 'd1', dayNumber: 1, title: 'Arrival', estimated: 950, actual: 400, projected: 960 },
    ],
    alerts: [
      { level: 'warning', code: 'NEAR_LIMIT', message: 'You have used 96% of your budget.' },
    ],
    ...overrides,
  };
}
