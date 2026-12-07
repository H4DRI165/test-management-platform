import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Integration tests share one database, so run files one at a time.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgresql://tmp:tmp@localhost:5433/tmp_test?schema=public',
      JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-123456',
    },
  },
});
