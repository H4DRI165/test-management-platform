import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';

function body(req: { id: unknown }, code: string, message: string, details?: unknown) {
  return { error: { code, message, ...(details ? { details } : {}), requestId: String(req.id) } };
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json(body(req, 'NOT_FOUND', 'Route not found'));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    res.status(err.httpStatus).json(body(req, err.code, err.message, err.details));
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json(body(req, 'VALIDATION_ERROR', 'Invalid request', details));
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json(body(req, 'CONFLICT', 'Resource already exists'));
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json(body(req, 'NOT_FOUND', 'Resource not found'));
      return;
    }
  }

  // Errors raised by the JSON body parser
  const type = (err as { type?: string }).type;
  if (type === 'entity.parse.failed') {
    res.status(400).json(body(req, 'INVALID_JSON', 'Request body is not valid JSON'));
    return;
  }
  if (type === 'entity.too.large') {
    res.status(413).json(body(req, 'PAYLOAD_TOO_LARGE', 'Request body is too large'));
    return;
  }

  req.log.error({ err }, 'Unhandled error');
  res.status(500).json(body(req, 'INTERNAL_ERROR', 'Something went wrong'));
};
