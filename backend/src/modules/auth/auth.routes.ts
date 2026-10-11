import type { FastifyInstance } from 'fastify';
import { loginSchema, registerSchema } from './auth.schemas';
import type { AuthService } from './auth.service';

/**
 * @description HTTP adapter (controller) for authentication.
 * Each handler validates input with Zod, delegates to {@link AuthService}
 * and serialises the result. No business rules live here.
 *
 * Endpoints (prefixed with `/api/auth`):
 * - `POST /register` → 201 `{ token, user }`
 * - `POST /login`    → 200 `{ token, user }`
 * - `GET  /me`       → 200 `{ user }` (requires Bearer token)
 *
 * @param app - Fastify instance (scoped to the `/api/auth` prefix).
 * @param options - Holds the injected {@link AuthService}.
 */
export async function authRoutes(
  app: FastifyInstance,
  options: { authService: AuthService },
): Promise<void> {
  const { authService } = options;

  app.post('/register', async (request, reply) => {
    const input = registerSchema.parse(request.body);
    const result = await authService.register(input);
    return reply.status(201).send(result);
  });

  app.post('/login', async (request) => {
    const input = loginSchema.parse(request.body);
    return authService.login(input);
  });

  app.get('/me', { preHandler: [app.authenticate] }, async (request) => {
    const user = await authService.getAccount(request.user.sub);
    return { user };
  });
}
