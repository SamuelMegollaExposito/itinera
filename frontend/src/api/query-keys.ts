import type { FeedFilters } from './types';

/**
 * Centralised React Query keys. Keys are arrays: invalidating `['trip', id]`
 * also invalidates `['trip', id, 'budget']` because React Query matches by prefix.
 */
export const queryKeys = {
  me: ['me'] as const,
  feed: (kind: 'explore' | 'following', filters: FeedFilters) => ['feed', kind, filters] as const,
  feeds: ['feed'] as const,
  popular: ['popular'] as const,
  myTrips: ['my-trips'] as const,
  trip: (tripId: string) => ['trip', tripId] as const,
  budget: (tripId: string) => ['trip', tripId, 'budget'] as const,
  comments: (tripId: string) => ['trip', tripId, 'comments'] as const,
  collaborators: (tripId: string) => ['trip', tripId, 'collaborators'] as const,
  profile: (username: string) => ['profile', username] as const,
  userTrips: (username: string) => ['profile', username, 'trips'] as const,
  favorites: ['favorites'] as const,
};
