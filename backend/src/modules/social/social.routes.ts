import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { paginationQuerySchema } from '../../shared/http/pagination';
import { requireUserId, tripParams, viewerId } from '../../shared/http/request-context';
import type { SocialService } from './social.service';
import { commentSchema } from './social.service';

const commentParams = tripParams.extend({ commentId: z.string().uuid() });

/**
 * @description Social endpoints on trips, mounted at `/api/trips`:
 * - `POST|DELETE /:tripId/like`
 * - `POST|DELETE /:tripId/favorite`
 * - `GET /:tripId/comments` (optional auth), `POST /:tripId/comments`,
 *   `DELETE /:tripId/comments/:commentId`
 * @param app - Fastify instance.
 * @param options - Injected {@link SocialService}.
 */
export async function socialRoutes(
  app: FastifyInstance,
  options: { socialService: SocialService },
): Promise<void> {
  const { socialService } = options;
  const auth = { preHandler: [app.authenticate] };

  for (const [method, liked] of [
    ['post', true],
    ['delete', false],
  ] as const) {
    app[method]('/:tripId/like', auth, async (request) => {
      const { tripId } = tripParams.parse(request.params);
      return socialService.setLike(tripId, requireUserId(request), liked);
    });
    app[method]('/:tripId/favorite', auth, async (request) => {
      const { tripId } = tripParams.parse(request.params);
      return socialService.setFavorite(tripId, requireUserId(request), liked);
    });
  }

  app.get('/:tripId/comments', { preHandler: [app.optionalAuthenticate] }, async (request) => {
    const { tripId } = tripParams.parse(request.params);
    return socialService.listComments(
      tripId,
      viewerId(request),
      paginationQuerySchema.parse(request.query),
    );
  });

  app.post('/:tripId/comments', auth, async (request, reply) => {
    const { tripId } = tripParams.parse(request.params);
    const { body } = commentSchema.parse(request.body);
    return reply
      .status(201)
      .send(await socialService.addComment(tripId, requireUserId(request), body));
  });

  app.delete('/:tripId/comments/:commentId', auth, async (request, reply) => {
    const { tripId, commentId } = commentParams.parse(request.params);
    await socialService.deleteComment(tripId, commentId, requireUserId(request));
    return reply.status(204).send();
  });
}
