import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';
import { testDatabase } from './test/setup-database.js';

const fileEnv = parseEnv(
  readFileSync(resolve(import.meta.dirname, '.env-test'), 'utf8'),
);
// Variables already set in the environment (e.g. by Docker Compose) win.
const testEnv = Object.fromEntries(
  Object.entries(fileEnv).map(([key, value]) => [
    key,
    process.env[key] ?? value,
  ]),
);
// Check before any test connects, because synchronize changes tables.
if (testEnv.POSTGRES_DB !== testDatabase) {
  throw new Error(`POSTGRES_DB in .env-test must be ${testDatabase}`);
}
// The global setup runs outside the test workers, so it needs these too.
Object.assign(process.env, testEnv);

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    globalSetup: './test/setup-database.ts',
    env: testEnv,
    // The test files share one database.
    fileParallelism: false,
    include: ['**/*.e2e-spec.ts'],
  },
});
