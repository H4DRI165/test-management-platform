import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { logger } from './lib/logger';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { createAuthRateLimits, type RateLimitOptions } from './middleware/rate-limit';
import { apiRouter } from './routes';

export type AppOptions = { rateLimit?: RateLimitOptions };

export function createApp(options: AppOptions = {}) {
  const app = express();
  const limits = createAuthRateLimits(options.rateLimit);

  app.disable('x-powered-by');

  // Request ID (generated here, never trusted from the client) + structured request logs
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url?.startsWith('/api/v1/health') ?? false },
    }),
  );
  app.use(helmet());

  // Per-IP limiters run before the body parser.
  app.post('/api/v1/auth/register', limits.registerIp);
  app.post('/api/v1/auth/login', limits.loginIp);
  app.post('/api/v1/auth/refresh', limits.refreshIp);

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Per-email limiters need the parsed body.
  app.post('/api/v1/auth/register', limits.registerEmail);
  app.post('/api/v1/auth/login', limits.loginEmail);

  app.use('/api/v1', apiRouter);
  // The built SPA is served here in Milestone 8.

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
