import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';
import { databaseName, testDatabase } from './test/setup-database.js';

// CI sets the variables directly, so the file is optional.
const envFile = resolve(import.meta.dirname, '.env-test');
const fileEnv = existsSync(envFile)
  ? parseEnv(readFileSync(envFile, 'utf8'))
  : {};
// Variables already set in the environment (e.g. by CI or Docker Compose) win.
const testEnv = {
  ...fileEnv,
  ...Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key === 'DATABASE_URL'),
  ),
};
// Check before any test connects, because synchronize changes tables.
if (databaseName(testEnv.DATABASE_URL) !== testDatabase) {
  throw new Error(`DATABASE_URL must point to the ${testDatabase} database`);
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
