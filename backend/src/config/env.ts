import { z } from 'zod';

/**
 * @description Schema describing every environment variable the API needs.
 * Validating the environment at boot makes misconfiguration fail fast
 * instead of surfacing later as an obscure runtime error.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
});

/** Strongly typed view of the validated environment. */
export type Env = z.infer<typeof envSchema>;

/**
 * @description Parses `process.env` against {@link envSchema}.
 * @param source - Raw key/value map, defaults to `process.env` (injectable for tests).
 * @returns The validated and coerced environment.
 * @throws {Error} When one or more variables are missing or invalid.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return parsed.data;
}
