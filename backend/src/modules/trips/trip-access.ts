import type { CollaboratorRole, PrismaClient, TripVisibility } from '@prisma/client';
import { ForbiddenError, NotFoundError } from '../../shared/errors/app-error';

/** What the current user may do with a trip. */
export interface TripAccess {
  role: CollaboratorRole | null;
  canView: boolean;
  canEdit: boolean;
  canManage: boolean;
}

/** Permission level required by an operation. */
export type TripPermission = 'view' | 'edit' | 'manage';

/**
 * @description Pure permission policy (no I/O, trivially unit-testable).
 *
 * | Role        | view | edit itinerary | manage (delete, visibility, members) |
 * |-------------|------|----------------|--------------------------------------|
 * | OWNER       | yes  | yes            | yes                                  |
 * | EDITOR      | yes  | yes            | no                                   |
 * | VIEWER      | yes  | no             | no                                   |
 * | none/public | yes  | no             | no                                   |
 * | none/private| no   | no             | no                                   |
 *
 * @param trip - Owner and visibility of the trip.
 * @param userId - Current user (or `null` when anonymous).
 * @param memberRole - Role stored in `trip_collaborators` for that user, if any.
 * @returns The resolved access flags.
 */
export function resolveTripAccess(
  trip: { ownerId: string; visibility: TripVisibility },
  userId: string | null,
  memberRole: CollaboratorRole | null,
): TripAccess {
  // The owner column is the source of truth, even if the collaborator row is missing.
  const role: CollaboratorRole | null =
    userId !== null && trip.ownerId === userId ? 'OWNER' : memberRole;
  return {
    role,
    canView: trip.visibility === 'PUBLIC' || role !== null,
    canEdit: role === 'OWNER' || role === 'EDITOR',
    canManage: role === 'OWNER',
  };
}

/**
 * @description Throws unless `access` grants `permission`.
 * Private trips the user cannot see answer **404**, not 403, so their existence is not leaked.
 * @param access - Resolved access flags.
 * @param permission - Required permission.
 * @throws {NotFoundError} When the trip is not visible to the user.
 * @throws {ForbiddenError} When it is visible but the action is not allowed.
 */
export function assertTripPermission(access: TripAccess, permission: TripPermission): void {
  if (!access.canView) throw new NotFoundError('Trip');
  if (permission === 'edit' && !access.canEdit) throw new ForbiddenError();
  if (permission === 'manage' && !access.canManage) throw new ForbiddenError();
}

const NO_USER = '00000000-0000-0000-0000-000000000000';

/**
 * @description Loads the minimum data needed to authorise a request on a trip
 * (one indexed query) and enforces the required permission.
 * @param prisma - Prisma client (or transaction client).
 * @param tripId - Trip id from the URL.
 * @param userId - Current user or `null`.
 * @param permission - Required permission.
 * @returns The trip's owner/visibility plus the resolved access.
 * @throws {NotFoundError} When the trip does not exist or is not visible.
 * @throws {ForbiddenError} When the permission is not granted.
 */
export async function authorizeTrip(
  prisma: Pick<PrismaClient, 'trip'>,
  tripId: string,
  userId: string | null,
  permission: TripPermission,
): Promise<{
  trip: { id: string; ownerId: string; visibility: TripVisibility };
  access: TripAccess;
}> {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    select: {
      id: true,
      ownerId: true,
      visibility: true,
      collaborators: { where: { userId: userId ?? NO_USER }, select: { role: true } },
    },
  });
  if (!trip) throw new NotFoundError('Trip');

  const access = resolveTripAccess(trip, userId, trip.collaborators[0]?.role ?? null);
  assertTripPermission(access, permission);
  return { trip: { id: trip.id, ownerId: trip.ownerId, visibility: trip.visibility }, access };
}
