import { afterAll, beforeEach } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from './db';

// Integration tests start from an empty database. Unit tests are left alone
// so they do not need PostgreSQL.
beforeEach(async ({ task }) => {
  const file = task.file.filepath.replaceAll('\\', '/');
  if (file.includes('/tests/integration/')) {
    await resetDb();
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});
