import type { NextFunction, Request, RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { loginSchema } from '@tmp/shared';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError } from '../lib/errors';

const WINDOW_MS = 15 * 60 * 1000;
// High limits in tests so the suite is not throttled. Limiter tests pass their own.
const CREDENTIAL_LIMIT = env.NODE_ENV === 'test' ? 1_000 : 10;
const REFRESH_LIMIT = env.NODE_ENV === 'test' ? 1_000 : 30;

const emailBody = z.object({ email: loginSchema.shape.email });

function emailOf(req: Request): string | null {
  const parsed = emailBody.safeParse(req.body);
  return parsed.success ? parsed.data.email : null;
}

type LimiterConfig = { limit: number; byEmail?: boolean; skipSuccessful?: boolean };

function limiter({
  limit,
  byEmail = false,
  skipSuccessful = false,
}: LimiterConfig): RequestHandler {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: skipSuccessful,
    // Per-email limiters only count requests with a valid email in the body.
    ...(byEmail
      ? {
          keyGenerator: (req: Request) => emailOf(req) ?? '',
          skip: (req: Request) => emailOf(req) === null,
        }
      : {}),
    handler: (_req: Request, _res: unknown, next: NextFunction) => {
      next(new AppError('RATE_LIMITED', 429, 'Too many attempts. Try again later.'));
    },
  });
}

export type RateLimitOptions = { ipLimit?: number; emailLimit?: number };

/** In-memory stores: correct for a single instance only (documented limitation). */
export function createAuthRateLimits(options: RateLimitOptions = {}) {
  const ipLimit = options.ipLimit ?? CREDENTIAL_LIMIT;
  const emailLimit = options.emailLimit ?? CREDENTIAL_LIMIT;
  return {
    registerIp: limiter({ limit: ipLimit }),
    registerEmail: limiter({ limit: emailLimit, byEmail: true }),
    loginIp: limiter({ limit: ipLimit, skipSuccessful: true }),
    loginEmail: limiter({ limit: emailLimit, byEmail: true, skipSuccessful: true }),
    refreshIp: limiter({ limit: REFRESH_LIMIT }),
  };
}
