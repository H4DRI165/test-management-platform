// Single source for the test database URL, shared by vitest.config.ts and the global setup.
export const TEST_DATABASE_URL = 'postgresql://tmp:tmp@localhost:5433/tmp_test?schema=public';

/** Refuse to touch anything that is not the dedicated test database. */
export function assertTestDatabase(url: string): void {
  const database = new URL(url).pathname.replace(/^\//, '');
  if (database !== 'tmp_test') {
    throw new Error(
      `Refusing to run tests against "${database}". Expected the "tmp_test" database.`,
    );
  }
}
