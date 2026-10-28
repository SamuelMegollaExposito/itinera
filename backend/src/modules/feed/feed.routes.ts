import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUserId, viewerId } from '../../shared/http/request-context';
import type { FeedService } from './feed.service';
import { feedQuerySchema } from './feed.service';

const popularQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(24).default(6) });

/**
 * @description Feed endpoints, mounted at `/api/feed`:
 * - `GET /explore?q=&tag=&minDays=&maxDays=&minBudget=&maxBudget=&cursor=&limit=` (optional auth)
 * - `GET /following?...same filters` (auth)
 * - `GET /popular?limit=` (optional auth)
 */
export async function feedRoutes(
  app: FastifyInstance,
  options: { feedService: FeedService },
): Promise<void> {
  const { feedService } = options;

  app.get('/explore', { preHandler: [app.optionalAuthenticate] }, async (request) => {
    return feedService.explore(feedQuerySchema.parse(request.query), viewerId(request));
  });

  app.get('/following', { preHandler: [app.authenticate] }, async (request) => {
    return feedService.following(feedQuerySchema.parse(request.query), requireUserId(request));
  });

  app.get('/popular', { preHandler: [app.optionalAuthenticate] }, async (request) => {
    const { limit } = popularQuerySchema.parse(request.query);
    return { items: await feedService.popular(limit, viewerId(request)) };
  });
}
