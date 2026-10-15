import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { UnauthorizedError } from '../errors/app-error';

/** Reusable route param schemas. */
export const tripParams = z.object({ tripId: z.string().uuid() });
export const dayParams = tripParams.extend({ dayId: z.string().uuid() });
export const activityParams = tripParams.extend({ activityId: z.string().uuid() });
export const usernameParams = z.object({ username: z.string().min(1).max(40) });

/**
 * @returns The id of the authenticated user, or `null` for anonymous requests
 * (routes protected by `optionalAuthenticate`).
 */
export function viewerId(request: FastifyRequest): string | null {
  return request.user?.sub ?? null;
}

/**
 * @returns The id of the authenticated user.
 * @throws {UnauthorizedError} If the route forgot the `authenticate` hook.
 */
export function requireUserId(request: FastifyRequest): string {
  const id = viewerId(request);
  if (!id) throw new UnauthorizedError();
  return id;
}
