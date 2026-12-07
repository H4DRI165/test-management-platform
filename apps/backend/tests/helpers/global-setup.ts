import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertTestDatabase, TEST_DATABASE_URL } from './test-env';

// Runs once before all test files: bring the test database to the latest migration.
export default function setup(): void {
  assertTestDatabase(TEST_DATABASE_URL);

  execSync('npx prisma migrate deploy', {
    cwd: fileURLToPath(new URL('../../', import.meta.url)), // apps/backend
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'inherit',
  });
}
