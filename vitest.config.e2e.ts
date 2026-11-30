import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { testDatabase } from './test/setup-database.js';

// Bun doesn't load .env when it runs Vitest through `bun --bun`.
const databaseEnv = loadEnv('test', import.meta.dirname, 'POSTGRES_');
Object.assign(process.env, databaseEnv);

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    globalSetup: './test/setup-database.ts',
    env: { ...databaseEnv, POSTGRES_DB: testDatabase },
    // The test files share one database.
    fileParallelism: false,
    include: ['**/*.e2e-spec.ts'],
  },
});
