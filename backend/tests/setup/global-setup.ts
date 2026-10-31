import { execSync } from 'node:child_process';

/**
 * Vitest global setup: when `TEST_DATABASE_URL` is defined, recreate that database
 * from the migrations before the suite runs, so integration tests always start
 * from a known, empty schema. Without it, integration tests are skipped.
 */
export default function setup(): void {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    console.info('[tests] TEST_DATABASE_URL not set - integration tests will be skipped.');
    return;
  }
  execSync('npx prisma migrate reset --force --skip-seed --skip-generate', {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'ignore',
  });
}
