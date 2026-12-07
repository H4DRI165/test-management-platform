import { prisma } from '../../src/lib/prisma';

/**
 * Empties every table (except Prisma's migration history) and resets sequences.
 * TRUNCATE does not fire row-level triggers, so it also works once the
 * append-only triggers exist (Milestone 3).
 * Table names come from the database catalog, never from user input.
 */
export async function resetDb(): Promise<void> {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (rows.length === 0) return;

  const tables = rows.map((row) => `"${row.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}
