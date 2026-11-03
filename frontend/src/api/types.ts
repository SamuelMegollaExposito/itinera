/**
 * TypeScript mirror of the DTOs returned by the Itinera REST API (v0.2.0).
 * Keeping them in one file makes contract changes easy to spot in code review.
 */

export type ActivityCategory = 'FLIGHTS' | 'ACCOMMODATION' | 'FOOD' | 'ACTIVITIES' | 'TRANSPORT';
export type Visibility = 'PUBLIC' | 'PRIVATE';
export type CollaboratorRole = 'OWNER' | 'EDITOR' | 'VIEWER';

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface UserSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface Account extends UserSummary {
  email: string;
  bio: string | null;
  homeCity: string | null;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: Account;
}

export interface ViewerState {
  liked: boolean;
  favorited: boolean;
}

export interface TripSummary {
  id: string;
  title: string;
  summary: string | null;
  destination: string;
  country: string;
  coverImageUrl: string;
  startDate: string | null;
  durationDays: number;
  targetBudget: number;
  estimatedTotal: number;
  currency: string;
  visibility: Visibility;
  tags: string[];
  likesCount: number;
  forksCount: number;
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
  owner: UserSummary;
  originalAuthor: UserSummary | null;
  forkedFrom: { id: string; title: string } | null;
}

export type FeedItem = TripSummary & { viewer: ViewerState };
export type MyTrip = TripSummary & { role: CollaboratorRole | null };

export interface Activity {
  id: string;
  dayId: string;
  title: string;
  category: ActivityCategory;
  startTime: string | null;
  endTime: string | null;
  locationName: string | null;
  latitude: number;
  longitude: number;
  notes: string | null;
  estimatedCost: number;
  actualCost: number | null;
  position: number;
}

export interface TripDay {
  id: string;
  dayNumber: number;
  title: string;
  notes: string | null;
  activities: Activity[];
}

export interface TripView extends TripSummary {
  days: TripDay[];
  viewer: ViewerState & { role: CollaboratorRole | null; canEdit: boolean; canManage: boolean };
}

export interface BudgetLine {
  estimated: number;
  actual: number;
  projected: number;
}

export interface BudgetSummary {
  currency: string;
  targetBudget: number;
  totals: BudgetLine & { remaining: number; usedRatio: number };
  status: 'UNDER_BUDGET' | 'NEAR_LIMIT' | 'OVER_BUDGET';
  byCategory: (BudgetLine & { category: ActivityCategory; share: number })[];
  byDay: (BudgetLine & { dayId: string; dayNumber: number; title: string })[];
  alerts: {
    level: 'warning' | 'danger';
    code: string;
    message: string;
    category?: ActivityCategory;
  }[];
}

export interface Comment {
  id: string;
  body: string;
  createdAt: string;
  author: UserSummary;
  canDelete: boolean;
}

export interface Collaborator {
  user: UserSummary;
  role: CollaboratorRole;
  addedAt: string;
}

export interface Profile extends UserSummary {
  bio: string | null;
  homeCity: string | null;
  joinedAt: string;
  stats: { followers: number; following: number; publishedTrips: number; likesReceived: number };
  viewer: { isSelf: boolean; isFollowing: boolean };
}

export interface FeedFilters {
  q?: string;
  tag?: string;
  minDays?: number;
  maxDays?: number;
  minBudget?: number;
  maxBudget?: number;
}

export interface ActivityInput {
  title: string;
  category: ActivityCategory;
  startTime?: string | null;
  endTime?: string | null;
  locationName?: string | null;
  latitude: number;
  longitude: number;
  notes?: string | null;
  estimatedCost: number;
  actualCost?: number | null;
}

export interface CreateTripInput {
  title: string;
  summary?: string;
  destination: string;
  country: string;
  coverImageUrl: string;
  startDate?: string | null;
  targetBudget: number;
  visibility: Visibility;
  tags: string[];
  dayCount: number;
}
