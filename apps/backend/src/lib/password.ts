import * as argon2 from 'argon2';
import { env } from '../config/env';

// OWASP minimum for Argon2id: 19 MiB, 2 iterations, 1 lane.
// Tests use cheap parameters so the suite stays fast.
const COST =
  env.NODE_ENV === 'test'
    ? { memoryCost: 1024, timeCost: 1, parallelism: 1 }
    : { memoryCost: 19456, timeCost: 2, parallelism: 1 };

const HASH_OPTIONS = { type: argon2.argon2id, ...COST } as const;

// Verified when the email is unknown, so response time does not reveal valid emails.
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= argon2.hash('dummy-password-for-timing-only', HASH_OPTIONS);
  return dummyHash;
}

export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, HASH_OPTIONS);
}

/**
 * Pass `null` or `undefined` when the user does not exist: the password is then
 * checked against a dummy hash and the result is always false.
 */
export async function verifyPassword(
  hash: string | null | undefined,
  plain: string,
): Promise<boolean> {
  if (!hash) {
    await argon2.verify(await getDummyHash(), plain).catch(() => false);
    return false;
  }
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false; // malformed hash
  }
}
