import { registerSchema } from '@tmp/shared';
import { z } from 'zod';
import { prisma } from '../src/lib/prisma';
import { seedAdmin } from './seed-admin';

// Same rules as registration: normalised email, password 10-128 characters.
const seedEnvSchema = z.object({
  ADMIN_EMAIL: registerSchema.shape.email,
  ADMIN_PASSWORD: registerSchema.shape.password,
});

async function main(): Promise<void> {
  // Empty values (for example "ADMIN_PASSWORD=") count as "not set".
  const cleaned = Object.fromEntries(
    Object.entries(process.env).filter(([, value]) => value !== undefined && value !== ''),
  );
  const parsed = seedEnvSchema.safeParse(cleaned);
  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(
      `Seed needs valid ADMIN_EMAIL and ADMIN_PASSWORD in .env:\n${lines.join('\n')}`,
    );
  }

  const outcome = await seedAdmin({
    email: parsed.data.ADMIN_EMAIL,
    password: parsed.data.ADMIN_PASSWORD,
  });
  console.warn(`Seed: system admin ${parsed.data.ADMIN_EMAIL} ${outcome}.`);
}

void main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
