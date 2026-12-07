import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './tests/helpers/test-env';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Migrations are applied once, before any test file runs.
    globalSetup: ['tests/helpers/global-setup.ts'],
    // Runs before each test file: empties the database before every integration test.
    setupFiles: ['tests/helpers/setup.ts'],
    // Integration tests share one database, so run files one at a time.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-123456',
    },
  },
});
