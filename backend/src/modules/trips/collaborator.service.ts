import type { CollaboratorRole, PrismaClient } from '@prisma/client';
import type { Cache } from '../../shared/cache/cache';
import { invalidateTrips } from '../../shared/cache/cache-keys';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors/app-error';
import { authorizeTrip } from './trip-access';
import type { UserSummaryDto } from './trip.mapper';
import { userSummarySelect } from './trip.mapper';

export interface CollaboratorDto {
  user: UserSummaryDto;
  role: CollaboratorRole;
  addedAt: string;
}

type InvitableRole = Exclude<CollaboratorRole, 'OWNER'>;

/**
 * @description Membership management for (typically private) trips.
 * Only the OWNER can invite, change roles or remove people; any member can leave.
 */
export class CollaboratorService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cache: Cache,
  ) {}

  /** @returns Members of the trip, owner first. Requires `view`. */
  async list(tripId: string, userId: string | null): Promise<CollaboratorDto[]> {
    await authorizeTrip(this.prisma, tripId, userId, 'view');
    const rows = await this.prisma.tripCollaborator.findMany({
      where: { tripId },
      include: { user: { select: userSummarySelect } },
      orderBy: { createdAt: 'asc' },
    });
    const rank: Record<CollaboratorRole, number> = { OWNER: 0, EDITOR: 1, VIEWER: 2 };
    return rows
      .sort((a, b) => rank[a.role] - rank[b.role])
      .map((row) => ({ user: row.user, role: row.role, addedAt: row.createdAt.toISOString() }));
  }

  /**
   * @description Invites a user (by username) with the EDITOR or VIEWER role.
   * @throws {NotFoundError} When the username does not exist.
   * @throws {ConflictError} `ALREADY_MEMBER` when the user is already in the trip.
   */
  async invite(
    tripId: string,
    ownerId: string,
    input: { username: string; role: InvitableRole },
  ): Promise<CollaboratorDto> {
    await authorizeTrip(this.prisma, tripId, ownerId, 'manage');
    const user = await this.prisma.user.findUnique({
      where: { username: input.username.toLowerCase() },
      select: userSummarySelect,
    });
    if (!user) throw new NotFoundError('User');

    const existing = await this.prisma.tripCollaborator.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
    });
    if (existing)
      throw new ConflictError('ALREADY_MEMBER', 'This user is already a member of the trip');

    const row = await this.prisma.tripCollaborator.create({
      data: { tripId, userId: user.id, role: input.role },
    });
    await invalidateTrips(this.cache, tripId);
    return { user, role: row.role, addedAt: row.createdAt.toISOString() };
  }

  /**
   * @description Changes the role of a member. The owner's role is immutable.
   * @throws {BadRequestError} When targeting the owner.
   * @throws {NotFoundError} When the user is not a member.
   */
  async changeRole(
    tripId: string,
    ownerId: string,
    memberId: string,
    role: InvitableRole,
  ): Promise<CollaboratorDto> {
    const { trip } = await authorizeTrip(this.prisma, tripId, ownerId, 'manage');
    if (memberId === trip.ownerId) throw new BadRequestError("The owner's role cannot be changed");
    const row = await this.prisma.tripCollaborator.findUnique({
      where: { tripId_userId: { tripId, userId: memberId } },
    });
    if (!row) throw new NotFoundError('Collaborator');

    const updated = await this.prisma.tripCollaborator.update({
      where: { tripId_userId: { tripId, userId: memberId } },
      data: { role },
      include: { user: { select: userSummarySelect } },
    });
    await invalidateTrips(this.cache, tripId);
    return { user: updated.user, role: updated.role, addedAt: updated.createdAt.toISOString() };
  }

  /**
   * @description Removes a member. The owner can remove anyone except themself;
   * any member can remove themself ("leave trip").
   * @throws {ForbiddenError} When a non-owner removes someone else.
   */
  async remove(tripId: string, actorId: string, memberId: string): Promise<void> {
    const { trip, access } = await authorizeTrip(this.prisma, tripId, actorId, 'view');
    if (memberId === trip.ownerId) throw new BadRequestError('The owner cannot leave the trip');
    if (actorId !== memberId && !access.canManage) throw new ForbiddenError();

    const { count } = await this.prisma.tripCollaborator.deleteMany({
      where: { tripId, userId: memberId },
    });
    if (count === 0) throw new NotFoundError('Collaborator');
    await invalidateTrips(this.cache, tripId);
  }
}
