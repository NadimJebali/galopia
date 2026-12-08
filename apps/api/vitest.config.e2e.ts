import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './test/support/test-database.js';

// API tests: the real app over HTTP against the Docker Postgres (galopia_test).
// Files run one at a time because they share the database; each file resets it.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/support/global-setup.ts'],
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      BETTER_AUTH_SECRET: 'test-secret-for-the-api-tests-only-0123456789',
    },
    fileParallelism: false,
  },
});
