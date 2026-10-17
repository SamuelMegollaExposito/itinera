import { z } from 'zod';
import { paginationQuerySchema } from '../../shared/http/pagination';

/** Money: non-negative, at most DECIMAL(10,2), rounded to cents. */
export const moneySchema = z
  .number()
  .nonnegative()
  .max(99_999_999)
  .transform((value) => Math.round(value * 100) / 100);

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use 24h HH:mm format');
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format');

export const activityCategorySchema = z.enum([
  'FLIGHTS',
  'ACCOMMODATION',
  'FOOD',
  'ACTIVITIES',
  'TRANSPORT',
]);

const tripFields = {
  title: z.string().trim().min(3).max(120),
  summary: z.string().trim().max(600).nullable().optional(),
  destination: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80),
  coverImageUrl: z.string().url(),
  startDate: dateSchema.nullable().optional(),
  targetBudget: moneySchema,
  currency: z
    .string()
    .length(3)
    .transform((value) => value.toUpperCase())
    .default('EUR'),
  visibility: z.enum(['PUBLIC', 'PRIVATE']).default('PRIVATE'),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(24)).max(8).default([]),
};

/** Body of `POST /api/trips`. `dayCount` pre-creates empty days. */
export const createTripSchema = z.object({
  ...tripFields,
  dayCount: z.number().int().min(0).max(30).default(1),
});

/** Body of `PATCH /api/trips/:tripId` - every field optional, no defaults applied. */
export const updateTripSchema = z
  .object({
    title: tripFields.title,
    summary: tripFields.summary,
    destination: tripFields.destination,
    country: tripFields.country,
    coverImageUrl: tripFields.coverImageUrl,
    startDate: tripFields.startDate,
    targetBudget: tripFields.targetBudget,
    currency: z
      .string()
      .length(3)
      .transform((value) => value.toUpperCase()),
    visibility: z.enum(['PUBLIC', 'PRIVATE']),
    tags: z.array(z.string().trim().toLowerCase().min(1).max(24)).max(8),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

export const dayInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(1000).nullable().optional(),
});
export const updateDaySchema = dayInputSchema.partial();

const activityFields = z.object({
  title: z.string().trim().min(1).max(120),
  category: activityCategorySchema,
  startTime: timeSchema.nullable().optional(),
  endTime: timeSchema.nullable().optional(),
  locationName: z.string().trim().max(160).nullable().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  notes: z.string().trim().max(1000).nullable().optional(),
  estimatedCost: moneySchema.default(0),
  actualCost: moneySchema.nullable().optional(),
});

/** "HH:mm" strings compare correctly as text, so no Date parsing is needed. */
const endAfterStart = (a: { startTime?: string | null; endTime?: string | null }): boolean =>
  !a.startTime || !a.endTime || a.endTime >= a.startTime;

export const createActivitySchema = activityFields.refine(endAfterStart, {
  message: 'endTime must be after startTime',
  path: ['endTime'],
});
export const updateActivitySchema = activityFields
  .partial()
  .refine(endAfterStart, { message: 'endTime must be after startTime', path: ['endTime'] });

/** Body of `PUT .../days/:dayId/activities/order`: the full, re-ordered list of ids. */
export const reorderActivitiesSchema = z.object({
  activityIds: z.array(z.string().uuid()).min(1).max(200),
});

/** Body of `POST .../activities/:activityId/move`: drag an activity to another day. */
export const moveActivitySchema = z.object({
  targetDayId: z.string().uuid(),
  position: z.number().int().min(0),
});

export const forkTripSchema = z.object({ title: tripFields.title.optional() }).default({});

export const listMyTripsQuerySchema = paginationQuerySchema;

export type CreateTripInput = z.infer<typeof createTripSchema>;
export type UpdateTripInput = z.infer<typeof updateTripSchema>;
export type DayInput = z.infer<typeof dayInputSchema>;
export type UpdateDayInput = z.infer<typeof updateDaySchema>;
export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
