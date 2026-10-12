import type { FastifyInstance } from 'fastify';

/** A named probe that resolves to `true` when a dependency is reachable. */
export type HealthProbe = () => Promise<boolean>;

/**
 * @description `GET /api/health` - liveness/readiness endpoint used by Docker and CI.
 * Runs every probe in parallel and answers 503 if any dependency is down.
 * @param app - Fastify instance.
 * @param options - Map of probe name → probe function.
 */
export async function healthRoutes(
  app: FastifyInstance,
  options: { probes: Record<string, HealthProbe> },
): Promise<void> {
  app.get('/health', async (_request, reply) => {
    const entries = await Promise.all(
      Object.entries(options.probes).map(async ([name, probe]) => {
        const up = await probe().catch(() => false);
        return [name, up ? 'up' : 'down'] as const;
      }),
    );
    const services = Object.fromEntries(entries);
    const healthy = entries.every(([, state]) => state === 'up');
    return reply
      .status(healthy ? 200 : 503)
      .send({ status: healthy ? 'ok' : 'degraded', services });
  });
}
