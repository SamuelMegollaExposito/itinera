import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  activityParams,
  dayParams,
  requireUserId,
  tripParams,
  viewerId,
} from '../../shared/http/request-context';
import type { BudgetService } from '../budget/budget.service';
import type { CollaboratorService } from './collaborator.service';
import type { ForkService } from './fork.service';
import type { ItineraryService } from './itinerary.service';
import type { TripService } from './trip.service';
import {
  createActivitySchema,
  createTripSchema,
  dayInputSchema,
  forkTripSchema,
  listMyTripsQuerySchema,
  moveActivitySchema,
  reorderActivitiesSchema,
  updateActivitySchema,
  updateDaySchema,
  updateTripSchema,
} from './trip.schemas';

export interface TripRoutesOptions {
  tripService: TripService;
  itineraryService: ItineraryService;
  forkService: ForkService;
  collaboratorService: CollaboratorService;
  budgetService: BudgetService;
}

const memberParams = tripParams.extend({ userId: z.string().uuid() });
const inviteSchema = z.object({
  username: z.string().trim().min(1),
  role: z.enum(['EDITOR', 'VIEWER']),
});
const roleSchema = z.object({ role: z.enum(['EDITOR', 'VIEWER']) });

/**
 * @description Trip planner endpoints, mounted at `/api/trips`.
 *
 * | Method | Path | Auth | Permission |
 * |---|---|---|---|
 * | GET | `/mine` | yes | member |
 * | POST | `/` | yes | - |
 * | GET | `/:tripId` | optional | view |
 * | PATCH | `/:tripId` | yes | edit (manage for visibility) |
 * | DELETE | `/:tripId` | yes | manage |
 * | GET | `/:tripId/budget` | optional | view |
 * | POST | `/:tripId/fork` | yes | view |
 * | POST | `/:tripId/days` | yes | edit |
 * | PATCH/DELETE | `/:tripId/days/:dayId` | yes | edit |
 * | POST | `/:tripId/days/:dayId/activities` | yes | edit |
 * | PUT | `/:tripId/days/:dayId/activities/order` | yes | edit |
 * | PATCH/DELETE | `/:tripId/activities/:activityId` | yes | edit |
 * | POST | `/:tripId/activities/:activityId/move` | yes | edit |
 * | GET | `/:tripId/collaborators` | optional | view |
 * | POST | `/:tripId/collaborators` | yes | manage |
 * | PATCH | `/:tripId/collaborators/:userId` | yes | manage |
 * | DELETE | `/:tripId/collaborators/:userId` | yes | manage or self |
 *
 * @param app - Fastify instance.
 * @param options - Injected services.
 */
export async function tripRoutes(app: FastifyInstance, options: TripRoutesOptions): Promise<void> {
  const { tripService, itineraryService, forkService, collaboratorService, budgetService } =
    options;
  const auth = { preHandler: [app.authenticate] };
  const optionalAuth = { preHandler: [app.optionalAuthenticate] };

  // ------------------------------------------------------------ trips
  app.get('/mine', auth, async (request) => {
    const query = listMyTripsQuerySchema.parse(request.query);
    return tripService.listMine(requireUserId(request), query);
  });

  app.post('/', auth, async (request, reply) => {
    const trip = await tripService.create(
      requireUserId(request),
      createTripSchema.parse(request.body),
    );
    return reply.status(201).send(trip);
  });

  app.get('/:tripId', optionalAuth, async (request) => {
    const { tripId } = tripParams.parse(request.params);
    return tripService.getView(tripId, viewerId(request));
  });

  app.patch('/:tripId', auth, async (request) => {
    const { tripId } = tripParams.parse(request.params);
    return tripService.update(tripId, requireUserId(request), updateTripSchema.parse(request.body));
  });

  app.delete('/:tripId', auth, async (request, reply) => {
    const { tripId } = tripParams.parse(request.params);
    await tripService.remove(tripId, requireUserId(request));
    return reply.status(204).send();
  });

  app.get('/:tripId/budget', optionalAuth, async (request) => {
    const { tripId } = tripParams.parse(request.params);
    return budgetService.getSummary(tripId, viewerId(request));
  });

  app.post('/:tripId/fork', auth, async (request, reply) => {
    const { tripId } = tripParams.parse(request.params);
    const { title } = forkTripSchema.parse(request.body ?? {});
    const fork = await forkService.forkTrip(tripId, requireUserId(request), title);
    return reply.status(201).send(fork);
  });

  // ------------------------------------------------------------- days
  app.post('/:tripId/days', auth, async (request, reply) => {
    const { tripId } = tripParams.parse(request.params);
    const day = await itineraryService.addDay(
      tripId,
      requireUserId(request),
      dayInputSchema.parse(request.body),
    );
    return reply.status(201).send(day);
  });

  app.patch('/:tripId/days/:dayId', auth, async (request) => {
    const { tripId, dayId } = dayParams.parse(request.params);
    return itineraryService.updateDay(
      tripId,
      dayId,
      requireUserId(request),
      updateDaySchema.parse(request.body),
    );
  });

  app.delete('/:tripId/days/:dayId', auth, async (request, reply) => {
    const { tripId, dayId } = dayParams.parse(request.params);
    await itineraryService.deleteDay(tripId, dayId, requireUserId(request));
    return reply.status(204).send();
  });

  // ------------------------------------------------------- activities
  app.post('/:tripId/days/:dayId/activities', auth, async (request, reply) => {
    const { tripId, dayId } = dayParams.parse(request.params);
    const activity = await itineraryService.addActivity(
      tripId,
      dayId,
      requireUserId(request),
      createActivitySchema.parse(request.body),
    );
    return reply.status(201).send(activity);
  });

  app.put('/:tripId/days/:dayId/activities/order', auth, async (request) => {
    const { tripId, dayId } = dayParams.parse(request.params);
    const { activityIds } = reorderActivitiesSchema.parse(request.body);
    return itineraryService.reorderActivities(tripId, dayId, requireUserId(request), activityIds);
  });

  app.patch('/:tripId/activities/:activityId', auth, async (request) => {
    const { tripId, activityId } = activityParams.parse(request.params);
    return itineraryService.updateActivity(
      tripId,
      activityId,
      requireUserId(request),
      updateActivitySchema.parse(request.body),
    );
  });

  app.delete('/:tripId/activities/:activityId', auth, async (request, reply) => {
    const { tripId, activityId } = activityParams.parse(request.params);
    await itineraryService.deleteActivity(tripId, activityId, requireUserId(request));
    return reply.status(204).send();
  });

  app.post('/:tripId/activities/:activityId/move', auth, async (request) => {
    const { tripId, activityId } = activityParams.parse(request.params);
    return itineraryService.moveActivity(
      tripId,
      activityId,
      requireUserId(request),
      moveActivitySchema.parse(request.body),
    );
  });

  // ---------------------------------------------------- collaborators
  app.get('/:tripId/collaborators', optionalAuth, async (request) => {
    const { tripId } = tripParams.parse(request.params);
    return { items: await collaboratorService.list(tripId, viewerId(request)) };
  });

  app.post('/:tripId/collaborators', auth, async (request, reply) => {
    const { tripId } = tripParams.parse(request.params);
    const member = await collaboratorService.invite(
      tripId,
      requireUserId(request),
      inviteSchema.parse(request.body),
    );
    return reply.status(201).send(member);
  });

  app.patch('/:tripId/collaborators/:userId', auth, async (request) => {
    const { tripId, userId } = memberParams.parse(request.params);
    const { role } = roleSchema.parse(request.body);
    return collaboratorService.changeRole(tripId, requireUserId(request), userId, role);
  });

  app.delete('/:tripId/collaborators/:userId', auth, async (request, reply) => {
    const { tripId, userId } = memberParams.parse(request.params);
    await collaboratorService.remove(tripId, requireUserId(request), userId);
    return reply.status(204).send();
  });
}
