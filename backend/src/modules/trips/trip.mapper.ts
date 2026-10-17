import type { Prisma } from '@prisma/client';

/**
 * Prisma "include/select" shapes and the DTOs built from them.
 * `satisfies` checks the object against Prisma's type while keeping its literal
 * type, so `Prisma.TripGetPayload<...>` can infer the exact result shape.
 */

export const userSummarySelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

export const tripSummaryInclude = {
  owner: { select: userSummarySelect },
  originalAuthor: { select: userSummarySelect },
  forkedFrom: { select: { id: true, title: true } },
} satisfies Prisma.TripInclude;

export const tripDetailInclude = {
  ...tripSummaryInclude,
  days: {
    orderBy: { dayNumber: 'asc' },
    include: { activities: { orderBy: { position: 'asc' } } },
  },
} satisfies Prisma.TripInclude;

export type TripSummaryRecord = Prisma.TripGetPayload<{ include: typeof tripSummaryInclude }>;
export type TripDetailRecord = Prisma.TripGetPayload<{ include: typeof tripDetailInclude }>;
type DayRecord = TripDetailRecord['days'][number];
type ActivityRecord = DayRecord['activities'][number];

export interface UserSummaryDto {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface TripSummaryDto {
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
  visibility: 'PUBLIC' | 'PRIVATE';
  tags: string[];
  likesCount: number;
  forksCount: number;
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
  owner: UserSummaryDto;
  originalAuthor: UserSummaryDto | null;
  forkedFrom: { id: string; title: string } | null;
}

export interface ActivityDto {
  id: string;
  dayId: string;
  title: string;
  category: ActivityRecord['category'];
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

export interface TripDayDto {
  id: string;
  dayNumber: number;
  title: string;
  notes: string | null;
  activities: ActivityDto[];
}

export interface TripDetailDto extends TripSummaryDto {
  days: TripDayDto[];
}

/** Per-request flags that depend on who is looking at the trip. */
export interface ViewerStateDto {
  liked: boolean;
  favorited: boolean;
}

/** Prisma returns DECIMAL columns as `Decimal` objects; JSON needs plain numbers. */
export function money(value: Prisma.Decimal): number;
export function money(value: Prisma.Decimal | null): number | null;
export function money(value: Prisma.Decimal | null): number | null {
  return value === null ? null : value.toNumber();
}

/** @returns `YYYY-MM-DD` for a DATE column. */
function dateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

/** @description Maps a trip row (with owner/fork relations) to its public summary DTO. */
export function toTripSummaryDto(trip: TripSummaryRecord): TripSummaryDto {
  return {
    id: trip.id,
    title: trip.title,
    summary: trip.summary,
    destination: trip.destination,
    country: trip.country,
    coverImageUrl: trip.coverImageUrl,
    startDate: dateOnly(trip.startDate),
    durationDays: trip.durationDays,
    targetBudget: money(trip.targetBudget),
    estimatedTotal: money(trip.estimatedTotal),
    currency: trip.currency,
    visibility: trip.visibility,
    tags: trip.tags,
    likesCount: trip.likesCount,
    forksCount: trip.forksCount,
    commentsCount: trip.commentsCount,
    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
    owner: trip.owner,
    originalAuthor: trip.originalAuthor,
    forkedFrom: trip.forkedFrom,
  };
}

export function toActivityDto(activity: ActivityRecord): ActivityDto {
  return {
    id: activity.id,
    dayId: activity.dayId,
    title: activity.title,
    category: activity.category,
    startTime: activity.startTime,
    endTime: activity.endTime,
    locationName: activity.locationName,
    latitude: activity.latitude,
    longitude: activity.longitude,
    notes: activity.notes,
    estimatedCost: money(activity.estimatedCost),
    actualCost: money(activity.actualCost),
    position: activity.position,
  };
}

export function toTripDayDto(day: DayRecord): TripDayDto {
  return {
    id: day.id,
    dayNumber: day.dayNumber,
    title: day.title,
    notes: day.notes,
    activities: day.activities.map(toActivityDto),
  };
}

/** @description Maps a fully loaded trip (days + activities) to its detail DTO. */
export function toTripDetailDto(trip: TripDetailRecord): TripDetailDto {
  return { ...toTripSummaryDto(trip), days: trip.days.map(toTripDayDto) };
}
