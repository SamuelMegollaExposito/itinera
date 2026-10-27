import type { FastifyInstance } from 'fastify';
import { paginationQuerySchema } from '../../shared/http/pagination';
import { requireUserId, usernameParams, viewerId } from '../../shared/http/request-context';
import type { SocialService } from '../social/social.service';
import type { ProfileService } from './profile.service';
import { updateProfileSchema } from './profile.service';

/**
 * @description User & social-graph endpoints, mounted at `/api/users`.
 * Static segments (`/me/...`) take precedence over `/:username` in Fastify's router,
 * and `me` can never be a username (minimum length is 3).
 *
 * - `PATCH /me` - update own profile
 * - `GET /me/favorites` - saved trips
 * - `GET /:username` - public profile (optional auth for `isFollowing`)
 * - `GET /:username/trips` - trips on a profile
 * - `GET /:username/followers`, `GET /:username/following`
 * - `POST|DELETE /:username/follow`
 */
export async function userRoutes(
  app: FastifyInstance,
  options: { profileService: ProfileService; socialService: SocialService },
): Promise<void> {
  const { profileService, socialService } = options;
  const auth = { preHandler: [app.authenticate] };
  const optionalAuth = { preHandler: [app.optionalAuthenticate] };

  app.patch('/me', auth, async (request) => {
    const user = await profileService.updateProfile(
      requireUserId(request),
      updateProfileSchema.parse(request.body),
    );
    return { user };
  });

  app.get('/me/favorites', auth, async (request) => {
    return socialService.listFavorites(
      requireUserId(request),
      paginationQuerySchema.parse(request.query),
    );
  });

  app.get('/:username', optionalAuth, async (request) => {
    const { username } = usernameParams.parse(request.params);
    return profileService.getProfile(username, viewerId(request));
  });

  app.get('/:username/trips', optionalAuth, async (request) => {
    const { username } = usernameParams.parse(request.params);
    return profileService.listUserTrips(
      username,
      viewerId(request),
      paginationQuerySchema.parse(request.query),
    );
  });

  app.get('/:username/followers', async (request) => {
    const { username } = usernameParams.parse(request.params);
    return { items: await profileService.listFollowers(username) };
  });

  app.get('/:username/following', async (request) => {
    const { username } = usernameParams.parse(request.params);
    return { items: await profileService.listFollowing(username) };
  });

  for (const [method, follow] of [
    ['post', true],
    ['delete', false],
  ] as const) {
    app[method]('/:username/follow', auth, async (request) => {
      const { username } = usernameParams.parse(request.params);
      return profileService.setFollow(requireUserId(request), username, follow);
    });
  }
}
