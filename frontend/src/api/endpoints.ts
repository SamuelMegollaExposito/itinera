import { api } from './client';
import type {
  Account,
  Activity,
  ActivityInput,
  AuthResponse,
  BudgetSummary,
  Collaborator,
  CollaboratorRole,
  Comment,
  CreateTripInput,
  FeedFilters,
  FeedItem,
  MyTrip,
  Page,
  Profile,
  TripDay,
  TripView,
} from './types';

/**
 * One typed function per REST endpoint. Components never build URLs themselves.
 */
export const endpoints = {
  // ---- auth
  login: (body: { email: string; password: string }) =>
    api<AuthResponse>('/auth/login', { method: 'POST', body }),
  register: (body: { email: string; username: string; password: string; displayName: string }) =>
    api<AuthResponse>('/auth/register', { method: 'POST', body }),
  me: () => api<{ user: Account }>('/auth/me'),

  // ---- feeds
  explore: (filters: FeedFilters, cursor?: string) =>
    api<Page<FeedItem>>('/feed/explore', { query: { ...filters, cursor, limit: 12 } }),
  following: (filters: FeedFilters, cursor?: string) =>
    api<Page<FeedItem>>('/feed/following', { query: { ...filters, cursor, limit: 12 } }),
  popular: () => api<{ items: FeedItem[] }>('/feed/popular', { query: { limit: 6 } }),

  // ---- trips
  myTrips: (cursor?: string) => api<Page<MyTrip>>('/trips/mine', { query: { cursor, limit: 24 } }),
  trip: (tripId: string) => api<TripView>(`/trips/${tripId}`),
  createTrip: (body: CreateTripInput) => api<TripView>('/trips', { method: 'POST', body }),
  updateTrip: (tripId: string, body: Partial<CreateTripInput>) =>
    api<TripView>(`/trips/${tripId}`, { method: 'PATCH', body }),
  deleteTrip: (tripId: string) => api<void>(`/trips/${tripId}`, { method: 'DELETE' }),
  forkTrip: (tripId: string) =>
    api<TripView>(`/trips/${tripId}/fork`, { method: 'POST', body: {} }),
  budget: (tripId: string) => api<BudgetSummary>(`/trips/${tripId}/budget`),

  // ---- itinerary
  addDay: (tripId: string, title: string) =>
    api<TripDay>(`/trips/${tripId}/days`, { method: 'POST', body: { title } }),
  deleteDay: (tripId: string, dayId: string) =>
    api<void>(`/trips/${tripId}/days/${dayId}`, { method: 'DELETE' }),
  addActivity: (tripId: string, dayId: string, body: ActivityInput) =>
    api<Activity>(`/trips/${tripId}/days/${dayId}/activities`, { method: 'POST', body }),
  updateActivity: (tripId: string, activityId: string, body: Partial<ActivityInput>) =>
    api<Activity>(`/trips/${tripId}/activities/${activityId}`, { method: 'PATCH', body }),
  deleteActivity: (tripId: string, activityId: string) =>
    api<void>(`/trips/${tripId}/activities/${activityId}`, { method: 'DELETE' }),
  reorderActivities: (tripId: string, dayId: string, activityIds: string[]) =>
    api<Activity[]>(`/trips/${tripId}/days/${dayId}/activities/order`, {
      method: 'PUT',
      body: { activityIds },
    }),
  moveActivity: (tripId: string, activityId: string, targetDayId: string, position: number) =>
    api<Activity>(`/trips/${tripId}/activities/${activityId}/move`, {
      method: 'POST',
      body: { targetDayId, position },
    }),

  // ---- social
  setLike: (tripId: string, liked: boolean) =>
    api<{ liked: boolean; likesCount: number }>(`/trips/${tripId}/like`, {
      method: liked ? 'POST' : 'DELETE',
    }),
  setFavorite: (tripId: string, favorited: boolean) =>
    api<{ favorited: boolean }>(`/trips/${tripId}/favorite`, {
      method: favorited ? 'POST' : 'DELETE',
    }),
  comments: (tripId: string, cursor?: string) =>
    api<Page<Comment>>(`/trips/${tripId}/comments`, { query: { cursor, limit: 20 } }),
  addComment: (tripId: string, body: string) =>
    api<Comment>(`/trips/${tripId}/comments`, { method: 'POST', body: { body } }),
  deleteComment: (tripId: string, commentId: string) =>
    api<void>(`/trips/${tripId}/comments/${commentId}`, { method: 'DELETE' }),
  collaborators: (tripId: string) =>
    api<{ items: Collaborator[] }>(`/trips/${tripId}/collaborators`),
  inviteCollaborator: (
    tripId: string,
    username: string,
    role: Exclude<CollaboratorRole, 'OWNER'>,
  ) =>
    api<Collaborator>(`/trips/${tripId}/collaborators`, {
      method: 'POST',
      body: { username, role },
    }),
  removeCollaborator: (tripId: string, userId: string) =>
    api<void>(`/trips/${tripId}/collaborators/${userId}`, { method: 'DELETE' }),

  // ---- users
  profile: (username: string) => api<Profile>(`/users/${username}`),
  userTrips: (username: string, cursor?: string) =>
    api<Page<FeedItem>>(`/users/${username}/trips`, { query: { cursor, limit: 12 } }),
  setFollow: (username: string, follow: boolean) =>
    api<{ following: boolean; followersCount: number }>(`/users/${username}/follow`, {
      method: follow ? 'POST' : 'DELETE',
    }),
  favorites: (cursor?: string) =>
    api<Page<FeedItem>>('/users/me/favorites', { query: { cursor, limit: 12 } }),
};
